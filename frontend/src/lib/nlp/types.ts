export type EntityType =
    | "origin"
    | "destination"
    | "departDate"
    | "returnDate"
    | "passengers"
    | "cabinClass"
    | "hotelStyle"
    | "carType";

export interface Entity {
    type: EntityType;
    value: string;
    rawText: string;
    confidence: number; // 0-1
    position?: number; // order in query, set during parseQuery
}

export interface Clarification {
    entityType: EntityType;
    message: string;
    suggestions?: string[];
}

export interface ParseResult {
    entities: Entity[];
    clarifications: Clarification[];
    rawQuery: string;
    isComplete: boolean; // true if has origin + destination + date + passengers
}

export interface SearchIntent {
    origin: string;
    destination: string;
    departureDate: string;
    returnDate?: string;
    passengers: number;
    cabinClass?: "economy" | "business" | "first";
    hotelStyle?: string;
    carType?: string;
}
