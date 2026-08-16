export interface A2AMessage {
    role: "user" | "agent";
    messageId: string;
    parts: MessagePart[];
}

export interface TextPart {
    kind: "text";
    text: string;
}

export interface DataPart {
    kind: "data";
    data: Record<string, unknown>;
}

export type MessagePart = TextPart | DataPart;

export interface JSONRPCRequest {
    jsonrpc: "2.0";
    id: string;
    method: string;
    params: Record<string, unknown>;
}

export interface JSONRPCResponse<T = unknown> {
    jsonrpc: "2.0";
    id: string;
    result?: T;
    error?: JSONRPCError;
}

export interface JSONRPCError {
    code: number;
    message: string;
    details?: unknown;
}

export interface SendMessageParams {
    message: A2AMessage;
}

// A2A SDK returns the message directly, not wrapped in an array
export interface SendMessageResult extends A2AMessage {
    kind: "message";
}

export interface RankedOption {
    score?: number;
    recommended?: boolean;
    assessment?: string;
}

export interface Flight extends RankedOption {
    id: string;
    airline: string;
    flightNumber: string;
    origin: string;
    destination: string;
    departureTime: string;
    arrivalTime: string;
    duration: string;
    price: number;
    stops: number;
}

export interface Hotel extends RankedOption {
    id: string;
    name: string;
    location: string;
    rating: number;
    amenities: string[];
    pricePerNight: number;
    totalPrice: number;
    nights: number;
}

export interface Car extends RankedOption {
    id: string;
    company: string;
    model: string;
    category: string;
    pickup: string;
    dropoff: string;
    features: string[];
    pricePerDay: number;
    totalPrice: number;
    days: number;
}

export interface TravelSearchResults {
    flights: Flight[];
    hotels: Hotel[];
    cars: Car[];
    rawResponse: string;
}

export interface SearchParams {
    origin: string;
    destination: string;
    departureDate?: string;
    returnDate?: string;
    passengers: number;
    cabinClass?: "economy" | "business" | "first";
    hotelStyle?: string;
    hotelRooms?: number;
    carType?: string;
    rawQuery?: string;
}
