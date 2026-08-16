import type { Flight, Hotel, Car, TravelSearchResults } from "./types";

export interface TripDates {
    departureDate?: string;
    returnDate?: string;
}

interface ServiceBucket {
    status?: string;
    results?: Record<string, unknown>[];
}

interface ResultsEnvelope {
    flights?: ServiceBucket;
    hotels?: ServiceBucket;
    cars?: ServiceBucket;
    flight?: ServiceBucket;
    hotel?: ServiceBucket;
    car?: ServiceBucket;
}

const MS_PER_DAY = 86_400_000;

/**
 * Nights/days from returnDate − departureDate. Minimum 1 when a date is
 * missing or the span is zero/invalid.
 */
export function tripLengthDays(
    departureDate?: string,
    returnDate?: string,
): number {
    if (!departureDate || !returnDate) return 1;
    const start = parseIsoDateUtc(departureDate);
    const end = parseIsoDateUtc(returnDate);
    if (start === null || end === null) return 1;
    const diffDays = Math.round((end - start) / MS_PER_DAY);
    return Math.max(1, diffDays);
}

function parseIsoDateUtc(iso: string): number | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
    if (match) {
        return Date.UTC(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3]),
        );
    }
    const parsed = Date.parse(iso);
    return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Parse the orchestrator JSON envelope. Falls back to scraping leftover
 * markdown so old sessionStorage payloads do not hard-crash.
 */
export function parseOrchestratorResponse(
    rawResponse: string,
    trip?: TripDates,
): TravelSearchResults {
    const nights = tripLengthDays(trip?.departureDate, trip?.returnDate);
    const buckets = parseToBuckets(rawResponse ?? "");

    return {
        flights: buckets.flights.map((row, index) => mapFlight(row, index)),
        hotels: buckets.hotels.map((row, index) => mapHotel(row, index, nights)),
        cars: buckets.cars.map((row, index) => mapCar(row, index, nights)),
        rawResponse,
    };
}

function parseToBuckets(raw: string): {
    flights: Record<string, unknown>[];
    hotels: Record<string, unknown>[];
    cars: Record<string, unknown>[];
} {
    const trimmed = raw.trim();
    const direct = tryJson(trimmed);
    if (isEnvelope(direct)) {
        return bucketsFromEnvelope(direct);
    }

    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenced) {
        const inner = tryJson(fenced[1].trim());
        if (isEnvelope(inner)) {
            return bucketsFromEnvelope(inner);
        }
    }

    const blocks = extractAllJsonBlocks(raw);
    for (const block of blocks) {
        if (isEnvelope(block)) {
            return bucketsFromEnvelope(block);
        }
    }

    return bucketsFromLegacyBlocks(blocks);
}

function tryJson(text: string): unknown {
    if (!text) return null;
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function isEnvelope(value: unknown): value is ResultsEnvelope {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return false;
    }
    const record = value as Record<string, unknown>;
    return (
        isBucket(record.flights) ||
        isBucket(record.hotels) ||
        isBucket(record.cars) ||
        isBucket(record.flight) ||
        isBucket(record.hotel) ||
        isBucket(record.car)
    );
}

function isBucket(value: unknown): value is ServiceBucket {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function bucketResults(bucket: ServiceBucket | undefined): Record<string, unknown>[] {
    if (!bucket || !Array.isArray(bucket.results)) return [];
    return bucket.results.filter(
        (row): row is Record<string, unknown> =>
            Boolean(row) && typeof row === "object" && !Array.isArray(row),
    );
}

function bucketsFromEnvelope(envelope: ResultsEnvelope): {
    flights: Record<string, unknown>[];
    hotels: Record<string, unknown>[];
    cars: Record<string, unknown>[];
} {
    return {
        flights: bucketResults(envelope.flights ?? envelope.flight),
        hotels: bucketResults(envelope.hotels ?? envelope.hotel),
        cars: bucketResults(envelope.cars ?? envelope.car),
    };
}

function bucketsFromLegacyBlocks(blocks: Record<string, unknown>[]): {
    flights: Record<string, unknown>[];
    hotels: Record<string, unknown>[];
    cars: Record<string, unknown>[];
} {
    let flights: Record<string, unknown>[] = [];
    let hotels: Record<string, unknown>[] = [];
    let cars: Record<string, unknown>[] = [];

    for (const json of blocks) {
        const results = json.results;
        if (!Array.isArray(results) || results.length === 0) continue;
        const first = results[0];
        if (!first || typeof first !== "object") continue;
        const row = first as Record<string, unknown>;
        if ("carrier" in row || "departure_time" in row) {
            flights = results as Record<string, unknown>[];
        } else if (
            "price_per_night" in row ||
            ("amenities" in row && !("vehicle_type" in row))
        ) {
            hotels = results as Record<string, unknown>[];
        } else if ("vehicle_type" in row || "price_per_day" in row) {
            cars = results as Record<string, unknown>[];
        }
    }

    return { flights, hotels, cars };
}

/**
 * Find and parse all JSON objects in the text using bracket matching.
 */
function extractAllJsonBlocks(text: string): Record<string, unknown>[] {
    const blocks: Record<string, unknown>[] = [];
    let depth = 0;
    let start = -1;

    for (let i = 0; i < text.length; i++) {
        if (text[i] === "{") {
            if (depth === 0) start = i;
            depth++;
        } else if (text[i] === "}") {
            depth--;
            if (depth === 0 && start >= 0) {
                const parsed = tryJson(text.slice(start, i + 1));
                if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                    blocks.push(parsed as Record<string, unknown>);
                }
                start = -1;
            }
        }
    }

    return blocks;
}

function asString(value: unknown, fallback = ""): string {
    if (typeof value === "string") return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    return fallback;
}

function asNumber(value: unknown, fallback = 0): number {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

function asStringArray(value: unknown, fallback: string[]): string[] {
    if (!Array.isArray(value)) return fallback;
    return value.map((item) => asString(item)).filter(Boolean);
}

function asBoolean(value: unknown): boolean | undefined {
    if (typeof value === "boolean") return value;
    if (value === "true") return true;
    if (value === "false") return false;
    return undefined;
}

function rankingFields(row: Record<string, unknown>): {
    score?: number;
    recommended?: boolean;
    assessment?: string;
} {
    const score = row.score == null ? undefined : asNumber(row.score, NaN);
    const recommended = asBoolean(row.recommended);
    const assessment = asString(row.assessment) || undefined;
    return {
        score: score != null && Number.isFinite(score) ? score : undefined,
        recommended,
        assessment,
    };
}

function mapFlight(row: Record<string, unknown>, index: number): Flight {
    const id = asString(row.id, `flight-${index}`);
    const departureTime = asString(row.departure_time);
    const arrivalTime = asString(row.arrival_time);
    return {
        id,
        airline: asString(row.carrier, "Unknown Airline"),
        flightNumber: id || `FL${index}`,
        origin: asString(row.origin, "DEP"),
        destination: asString(row.destination, "ARR"),
        departureTime,
        arrivalTime,
        duration:
            departureTime || arrivalTime
                ? `${departureTime} - ${arrivalTime}`.trim()
                : "",
        price: asNumber(row.price),
        stops: asNumber(row.stops),
        ...rankingFields(row),
    };
}

function mapHotel(
    row: Record<string, unknown>,
    index: number,
    nights: number,
): Hotel {
    const pricePerNight = asNumber(row.price_per_night);
    return {
        id: asString(row.id, `hotel-${index}`),
        name: asString(row.name, "Hotel"),
        location: asString(row.city) || asString(row.location) || asString(row.address, "City Center"),
        rating: asNumber(row.rating, asNumber(row.star_rating, 4)),
        amenities: asStringArray(row.amenities, ["WiFi"]),
        pricePerNight,
        nights,
        totalPrice: pricePerNight * nights,
        ...rankingFields(row),
    };
}

function mapCar(
    row: Record<string, unknown>,
    index: number,
    days: number,
): Car {
    const pricePerDay = asNumber(row.price_per_day);
    const place = asString(row.location) || asString(row.airport_code);
    return {
        id: asString(row.id, `car-${index}`),
        company: asString(row.company, "Rental Company"),
        model: asString(row.model, "Vehicle"),
        category: asString(row.vehicle_type, "Standard"),
        pickup: place,
        dropoff: place,
        features: asStringArray(row.features, ["AC"]),
        pricePerDay,
        days,
        totalPrice: pricePerDay * days,
        ...rankingFields(row),
    };
}
