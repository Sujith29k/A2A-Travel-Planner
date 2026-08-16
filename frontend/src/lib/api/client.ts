import type {
    JSONRPCRequest,
    JSONRPCResponse,
    A2AMessage,
    SendMessageResult,
    SearchParams,
    TravelSearchResults,
} from "./types";
import { parseOrchestratorResponse } from "./parseResponse";

const API_BASE = "/api";
const REQUEST_TIMEOUT = 90_000;
const MAX_RETRIES = 2;

function generateId(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function generateCorrelationId(): string {
    return `corr-${generateId()}`;
}

class A2AClient {
    private baseUrl: string;
    private timeout: number;

    constructor(baseUrl: string = API_BASE, timeout: number = REQUEST_TIMEOUT) {
        this.baseUrl = baseUrl;
        this.timeout = timeout;
    }

    private async rpc<T>(
        method: string,
        params: Record<string, unknown>,
        retries = MAX_RETRIES,
    ): Promise<T> {
        const correlationId = generateCorrelationId();
        const requestId = generateId();

        const request: JSONRPCRequest = {
            jsonrpc: "2.0",
            id: requestId,
            method,
            params,
        };

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        try {
            const response = await fetch(this.baseUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-Correlation-ID": correlationId,
                },
                body: JSON.stringify(request),
                signal: controller.signal,
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new A2AError(
                    `HTTP ${response.status}: ${response.statusText}`,
                    response.status,
                    correlationId,
                );
            }

            const json: JSONRPCResponse<T> = await response.json();

            if (json.error) {
                throw new A2AError(
                    json.error.message,
                    json.error.code,
                    correlationId,
                    json.error.details,
                );
            }

            return json.result as T;
        } catch (error) {
            clearTimeout(timeoutId);

            console.error("[A2A] Request failed:", error);

            if (error instanceof A2AError) {
                throw error;
            }

            if (error instanceof Error) {
                if (error.name === "AbortError") {
                    throw new A2AError(
                        "Request timed out. The search may take longer during peak times.",
                        408,
                        correlationId,
                    );
                }

                if (
                    retries > 0 &&
                    (error.message.includes("fetch") ||
                        error.message.includes("network"))
                ) {
                    await new Promise((resolve) => setTimeout(resolve, 1000));
                    return this.rpc<T>(method, params, retries - 1);
                }

                throw new A2AError(error.message, 500, correlationId);
            }

            throw new A2AError("Unknown error occurred", 500, correlationId);
        }
    }

    async sendMessage(message: A2AMessage): Promise<SendMessageResult> {
        return this.rpc<SendMessageResult>("message/send", { message });
    }

    async search(params: SearchParams): Promise<TravelSearchResults> {
        const message: A2AMessage = {
            role: "user",
            messageId: generateId(),
            parts: [
                {
                    kind: "text",
                    text: JSON.stringify(buildSearchPayload(params)),
                },
            ],
        };

        const result = await this.sendMessage(message);
        const textPart = result.parts?.find((p) => p.kind === "text");
        const rawResponse = textPart && "text" in textPart ? textPart.text : "";

        return parseOrchestratorResponse(rawResponse, {
            departureDate: params.departureDate,
            returnDate: params.returnDate,
        });
    }

    async healthCheck(): Promise<boolean> {
        try {
            const response = await fetch("/.well-known/agent-card.json", {
                signal: AbortSignal.timeout(3000),
            });
            return response.ok;
        } catch {
            return false;
        }
    }
}

export class A2AError extends Error {
    code: number;
    correlationId: string;
    details?: unknown;

    constructor(
        message: string,
        code: number,
        correlationId: string,
        details?: unknown,
    ) {
        super(message);
        this.name = "A2AError";
        this.code = code;
        this.correlationId = correlationId;
        this.details = details;
    }

    get isTimeout(): boolean {
        return this.code === 408;
    }

    get isNetworkError(): boolean {
        return this.code >= 500 && this.code < 600;
    }

    get isClientError(): boolean {
        return this.code >= 400 && this.code < 500;
    }
}

/** Frozen JSON envelope sent as A2A message text. Dates omitted if unknown. */
export function buildSearchPayload(
    params: SearchParams,
): Record<string, unknown> {
    const payload: Record<string, unknown> = {
        origin: params.origin,
        destination: params.destination,
        passengers: params.passengers,
        cabinClass: params.cabinClass ?? "economy",
        rawQuery: params.rawQuery ?? "",
    };

    if (params.departureDate) {
        payload.departureDate = params.departureDate;
    }
    if (params.returnDate) {
        payload.returnDate = params.returnDate;
    }
    if (params.hotelStyle) {
        payload.hotelStyle = params.hotelStyle;
    }
    if (params.carType) {
        payload.carType = params.carType;
    }

    return payload;
}

export const a2aClient = new A2AClient();

export default a2aClient;
