import type {
    Entity,
    EntityType,
    Clarification,
    ParseResult,
    SearchIntent,
} from "./types";

// Common IATA airport codes for quick matching
const IATA_CODES = new Set([
    "JFK",
    "LAX",
    "SFO",
    "ORD",
    "ATL",
    "DFW",
    "DEN",
    "SEA",
    "MIA",
    "BOS",
    "LHR",
    "CDG",
    "FRA",
    "AMS",
    "DXB",
    "SIN",
    "HKG",
    "NRT",
    "ICN",
    "SYD",
    "BLR",
    "DEL",
    "BOM",
    "MAA",
    "HYD",
    "CCU",
    "PNQ",
    "GOI",
    "COK",
    "AMD",
    "YYZ",
    "YVR",
    "MEX",
    "GRU",
    "EZE",
    "SCL",
    "BOG",
    "LIM",
    "PTY",
    "MDE",
]);

// City to IATA mapping
const CITY_TO_IATA: Record<string, string> = {
    "new york": "JFK",
    nyc: "JFK",
    manhattan: "JFK",
    "los angeles": "LAX",
    la: "LAX",
    "san francisco": "SFO",
    sf: "SFO",
    chicago: "ORD",
    atlanta: "ATL",
    dallas: "DFW",
    denver: "DEN",
    seattle: "SEA",
    miami: "MIA",
    boston: "BOS",
    london: "LHR",
    paris: "CDG",
    frankfurt: "FRA",
    amsterdam: "AMS",
    dubai: "DXB",
    singapore: "SIN",
    "hong kong": "HKG",
    tokyo: "NRT",
    seoul: "ICN",
    sydney: "SYD",
    bangalore: "BLR",
    bengaluru: "BLR",
    delhi: "DEL",
    "new delhi": "DEL",
    mumbai: "BOM",
    bombay: "BOM",
    chennai: "MAA",
    madras: "MAA",
    hyderabad: "HYD",
    kolkata: "CCU",
    calcutta: "CCU",
    pune: "PNQ",
    goa: "GOI",
    kochi: "COK",
    cochin: "COK",
    ahmedabad: "AMD",
    toronto: "YYZ",
    vancouver: "YVR",
    "mexico city": "MEX",
    "sao paulo": "GRU",
};

// Relative date keywords
const DAY_NAMES = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
];

/**
 * Parse a natural language travel query into structured entities.
 */
export function parseQuery(query: string): ParseResult {
    const entities: Entity[] = [];
    const clarifications: Clarification[] = [];
    const normalizedQuery = query.toLowerCase().trim();

    let position = 0;

    // Extract origin
    const origin = extractOrigin(normalizedQuery);
    if (origin) {
        entities.push({ ...origin, position: position++ });
        if (origin.confidence < 0.7) {
            clarifications.push({
                entityType: "origin",
                message: `Did you mean "${origin.value}"?`,
                suggestions: getSimilarCities(origin.rawText),
            });
        }
    }

    // Extract destination
    const destination = extractDestination(normalizedQuery);
    if (destination) {
        entities.push({ ...destination, position: position++ });
        if (destination.confidence < 0.7) {
            clarifications.push({
                entityType: "destination",
                message: `Did you mean "${destination.value}"?`,
                suggestions: getSimilarCities(destination.rawText),
            });
        }
    }

    // Extract departure date
    const departDate = extractDepartureDate(normalizedQuery);
    if (departDate) {
        entities.push({ ...departDate, position: position++ });
        if (departDate.confidence < 0.7) {
            clarifications.push({
                entityType: "departDate",
                message: `"${departDate.rawText}" → ${departDate.value}`,
            });
        }
    }

    // Extract return date
    const returnDate = extractReturnDate(normalizedQuery, departDate?.value);
    if (returnDate) {
        entities.push({ ...returnDate, position: position++ });
        if (returnDate.confidence < 0.7) {
            clarifications.push({
                entityType: "returnDate",
                message: `"${returnDate.rawText}" → ${returnDate.value}`,
            });
        }
    }

    // Extract passengers
    const passengers = extractPassengers(normalizedQuery);
    if (passengers) {
        entities.push({ ...passengers, position: position++ });
    }

    // Extract cabin class
    const cabinClass = extractCabinClass(normalizedQuery);
    if (cabinClass) {
        entities.push({ ...cabinClass, position: position++ });
    }

    // Extract hotel style
    const hotelStyle = extractHotelStyle(normalizedQuery);
    if (hotelStyle) {
        entities.push({ ...hotelStyle, position: position++ });
    }

    // Extract car type
    const carType = extractCarType(normalizedQuery);
    if (carType) {
        entities.push({ ...carType, position: position++ });
    }

    return {
        entities,
        clarifications,
        rawQuery: query,
        isComplete: hasOriginAndDestination(entities),
    };
}

/** Search is allowed with origin + destination; dates are optional. */
export function hasOriginAndDestination(entities: Entity[]): boolean {
    const hasOrigin = entities.some(
        (entity) => entity.type === "origin" && entity.value.trim(),
    );
    const hasDestination = entities.some(
        (entity) => entity.type === "destination" && entity.value.trim(),
    );
    return hasOrigin && hasDestination;
}

function extractOrigin(query: string): Entity | null {
    // Pattern: "from [location]" or "[location] to"
    const fromPattern =
        /(?:from|leaving|departing)\s+([a-z\s]+?)(?:\s+to|\s+on|\s*,|$)/i;
    const toPattern = /^([a-z]{3})\s+(?:to|->|→)/i;

    let match = query.match(fromPattern);
    if (match) {
        return locationToEntity(match[1].trim(), "origin", match[1]);
    }

    match = query.match(toPattern);
    if (match) {
        return locationToEntity(match[1].trim(), "origin", match[1]);
    }

    // Try to find any IATA code at the start
    const iataMatch = query.match(/^([a-z]{3})\b/i);
    if (iataMatch && IATA_CODES.has(iataMatch[1].toUpperCase())) {
        return {
            type: "origin",
            value: iataMatch[1].toUpperCase(),
            rawText: iataMatch[1],
            confidence: 0.9,
        } as Entity;
    }

    return null;
}

function extractDestination(query: string): Entity | null {
    // Pattern: "to [location]"
    const toPattern =
        /(?:to|->|→)\s+([a-z\s]+?)(?:\s+on|\s+next|\s+this|\s+in|\s+for|\s*,|\s*$)/i;

    const match = query.match(toPattern);
    if (match) {
        return locationToEntity(match[1].trim(), "destination", match[1]);
    }

    // Try second IATA code
    const iataMatches = query.match(/\b([a-z]{3})\b/gi);
    if (iataMatches && iataMatches.length >= 2) {
        const code = iataMatches[1].toUpperCase();
        if (IATA_CODES.has(code)) {
            return {
                type: "destination",
                value: code,
                rawText: iataMatches[1],
                confidence: 0.9,
            } as Entity;
        }
    }

    return null;
}

function locationToEntity(
    text: string,
    type: EntityType,
    rawText: string,
): Entity {
    const normalized = text.toLowerCase().trim();

    // Check for exact IATA code
    if (normalized.length === 3 && IATA_CODES.has(normalized.toUpperCase())) {
        return {
            type,
            value: normalized.toUpperCase(),
            rawText,
            confidence: 1.0,
        };
    }

    // Check city mapping
    if (CITY_TO_IATA[normalized]) {
        return {
            type,
            value: CITY_TO_IATA[normalized],
            rawText,
            confidence: 0.95,
        };
    }

    // Partial match
    for (const [city, code] of Object.entries(CITY_TO_IATA)) {
        if (city.includes(normalized) || normalized.includes(city)) {
            return {
                type,
                value: code,
                rawText,
                confidence: 0.6,
            };
        }
    }

    // Unknown location - return as-is with low confidence
    return {
        type,
        value: text.toUpperCase().slice(0, 3),
        rawText,
        confidence: 0.3,
    };
}

function extractDepartureDate(query: string): Entity | null {
    // Pattern: "next [day]", "this [day]", specific date, "on [date]"
    const nextDayPattern =
        /(?:next|this)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i;
    const inPattern = /in\s+(\d+)\s+(day|week|month)s?/i;
    const datePattern = /\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/;
    const monthDayPattern =
        /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i;

    let match = query.match(nextDayPattern);
    if (match) {
        const dayName = match[1].toLowerCase();
        const date = getNextDayOfWeek(dayName);
        return {
            type: "departDate",
            value: formatDate(date),
            rawText: match[0],
            confidence: 0.65, // relative dates have lower confidence
        };
    }

    match = query.match(inPattern);
    if (match) {
        const amount = parseInt(match[1], 10);
        const unit = match[2].toLowerCase();
        const date = new Date();
        if (unit.startsWith("day")) date.setDate(date.getDate() + amount);
        else if (unit.startsWith("week"))
            date.setDate(date.getDate() + amount * 7);
        else if (unit.startsWith("month"))
            date.setMonth(date.getMonth() + amount);
        return {
            type: "departDate",
            value: formatDate(date),
            rawText: match[0],
            confidence: 0.7,
        };
    }

    match = query.match(monthDayPattern);
    if (match) {
        const monthStr = match[1].toLowerCase().slice(0, 3);
        const day = parseInt(match[2], 10);
        const monthIndex = [
            "jan",
            "feb",
            "mar",
            "apr",
            "may",
            "jun",
            "jul",
            "aug",
            "sep",
            "oct",
            "nov",
            "dec",
        ].indexOf(monthStr);
        if (monthIndex >= 0) {
            const date = new Date();
            date.setMonth(monthIndex, day);
            // If the date is in the past, assume next year
            if (date < new Date()) {
                date.setFullYear(date.getFullYear() + 1);
            }
            return {
                type: "departDate",
                value: formatDate(date),
                rawText: match[0],
                confidence: 0.9,
            };
        }
    }

    match = query.match(datePattern);
    if (match) {
        const parsed = parseDate(match[1]);
        if (parsed) {
            return {
                type: "departDate",
                value: formatDate(parsed),
                rawText: match[1],
                confidence: 0.95,
            };
        }
    }

    return null;
}

function extractReturnDate(query: string, departDate?: string): Entity | null {
    // Pattern: "returning [date]", "return in X weeks", "for X days/weeks"
    const returnPattern =
        /(?:return(?:ing)?|back)\s+(?:on\s+)?(?:in\s+)?(\d+)\s*(day|week|month)s?/i;
    const forPattern = /for\s+(\d+)\s*(day|week|night)s?/i;

    let match = query.match(returnPattern);
    if (match && departDate) {
        const amount = parseInt(match[1], 10);
        const unit = match[2].toLowerCase();
        const date = new Date(departDate);
        if (unit.startsWith("day")) date.setDate(date.getDate() + amount);
        else if (unit.startsWith("week"))
            date.setDate(date.getDate() + amount * 7);
        else if (unit.startsWith("month"))
            date.setMonth(date.getMonth() + amount);
        return {
            type: "returnDate",
            value: formatDate(date),
            rawText: match[0],
            confidence: 0.7,
        };
    }

    match = query.match(forPattern);
    if (match && departDate) {
        const amount = parseInt(match[1], 10);
        const unit = match[2].toLowerCase();
        const date = new Date(departDate);
        if (unit.startsWith("day") || unit.startsWith("night"))
            date.setDate(date.getDate() + amount);
        else if (unit.startsWith("week"))
            date.setDate(date.getDate() + amount * 7);
        return {
            type: "returnDate",
            value: formatDate(date),
            rawText: match[0],
            confidence: 0.7,
        };
    }

    return null;
}

function extractPassengers(query: string): Entity | null {
    // Pattern: "X adult(s)", "X passenger(s)", "X people", "X traveler(s)"
    const pattern = /(\d+)\s*(?:adult|passenger|people|traveler|person|pax)s?/i;
    const match = query.match(pattern);

    if (match) {
        return {
            type: "passengers",
            value: match[1],
            rawText: match[0],
            confidence: 0.95,
        };
    }

    // Default to 1 adult if travel intent detected
    if (
        query.includes("flight") ||
        query.includes("travel") ||
        query.includes("trip")
    ) {
        return {
            type: "passengers",
            value: "1",
            rawText: "1 adult",
            confidence: 0.5,
        };
    }

    return null;
}

function extractCabinClass(query: string): Entity | null {
    const businessPattern = /\b(business|biz)\s*(?:class)?\b/i;
    const firstPattern = /\b(first)\s*(?:class)?\b/i;
    const economyPattern = /\b(economy|coach)\s*(?:class)?\b/i;

    if (businessPattern.test(query)) {
        return {
            type: "cabinClass",
            value: "business",
            rawText: "business class",
            confidence: 0.9,
        };
    }
    if (firstPattern.test(query)) {
        return {
            type: "cabinClass",
            value: "first",
            rawText: "first class",
            confidence: 0.9,
        };
    }
    if (economyPattern.test(query)) {
        return {
            type: "cabinClass",
            value: "economy",
            rawText: "economy",
            confidence: 0.9,
        };
    }

    return null;
}

function extractHotelStyle(query: string): Entity | null {
    const patterns: Array<{ pattern: RegExp; value: string }> = [
        { pattern: /\b(luxury|luxurious|5[- ]star)\b/i, value: "luxury" },
        {
            pattern: /\b(mid[- ]?range|3[- ]star|moderate)\b/i,
            value: "mid-range",
        },
        {
            pattern: /\b(budget|cheap|affordable|2[- ]star)\b/i,
            value: "budget",
        },
        { pattern: /\b(boutique)\b/i, value: "boutique" },
        {
            pattern: /\b(downtown|central|city[- ]?center)\b/i,
            value: "downtown",
        },
    ];

    for (const { pattern, value } of patterns) {
        const match = query.match(pattern);
        if (match) {
            return {
                type: "hotelStyle",
                value,
                rawText: match[0],
                confidence: 0.85,
            };
        }
    }

    return null;
}

function extractCarType(query: string): Entity | null {
    const patterns: Array<{ pattern: RegExp; value: string }> = [
        { pattern: /\b(compact|small)\s*(?:car)?\b/i, value: "compact" },
        { pattern: /\b(economy)\s*(?:car)?\b/i, value: "economy" },
        {
            pattern: /\b(midsize|mid[- ]?size|medium)\s*(?:car)?\b/i,
            value: "midsize",
        },
        { pattern: /\b(suv|sport utility)\b/i, value: "SUV" },
        { pattern: /\b(luxury|premium)\s*(?:car)?\b/i, value: "luxury" },
        { pattern: /\b(minivan|van)\b/i, value: "minivan" },
    ];

    for (const { pattern, value } of patterns) {
        const match = query.match(pattern);
        if (match) {
            return {
                type: "carType",
                value,
                rawText: match[0],
                confidence: 0.85,
            };
        }
    }

    return null;
}

// Helper functions
function getNextDayOfWeek(dayName: string): Date {
    const dayIndex = DAY_NAMES.indexOf(dayName.toLowerCase());
    if (dayIndex === -1) return new Date();

    const today = new Date();
    const todayIndex = today.getDay();
    let daysUntil = dayIndex - todayIndex;
    if (daysUntil <= 0) daysUntil += 7;

    const result = new Date();
    result.setDate(today.getDate() + daysUntil);
    return result;
}

function formatDate(date: Date): string {
    return date.toISOString().split("T")[0];
}

function parseDate(dateStr: string): Date | null {
    const parts = dateStr.split(/[/-]/);
    if (parts.length < 2) return null;

    const month = parseInt(parts[0], 10) - 1;
    const day = parseInt(parts[1], 10);
    let year = parts[2] ? parseInt(parts[2], 10) : new Date().getFullYear();

    if (year < 100) year += 2000;

    const date = new Date(year, month, day);
    return isNaN(date.getTime()) ? null : date;
}

function getSimilarCities(input: string): string[] {
    const normalized = input.toLowerCase();
    return Object.keys(CITY_TO_IATA)
        .filter(
            (city) =>
                city.includes(normalized) ||
                normalized.includes(city.slice(0, 3)),
        )
        .slice(0, 3)
        .map((city) => city.charAt(0).toUpperCase() + city.slice(1));
}

/**
 * Convert parsed entities to SearchIntent for API
 */
export function entitiesToIntent(entities: Entity[]): Partial<SearchIntent> {
    const intent: Partial<SearchIntent> = {};

    for (const entity of entities) {
        switch (entity.type) {
            case "origin":
                intent.origin = entity.value;
                break;
            case "destination":
                intent.destination = entity.value;
                break;
            case "departDate":
                intent.departureDate = entity.value;
                break;
            case "returnDate":
                intent.returnDate = entity.value;
                break;
            case "passengers":
                intent.passengers = parseInt(entity.value, 10);
                break;
            case "cabinClass":
                intent.cabinClass = entity.value as
                    | "economy"
                    | "business"
                    | "first";
                break;
            case "hotelStyle":
                intent.hotelStyle = entity.value;
                break;
            case "carType":
                intent.carType = entity.value;
                break;
        }
    }

    return intent;
}

/**
 * Build a natural language query from entities (for orchestrator)
 */
export function buildQueryFromEntities(entities: Entity[]): string {
    const intent = entitiesToIntent(entities);
    const parts: string[] = [];

    if (intent.origin && intent.destination) {
        parts.push(
            `I want to travel from ${intent.origin} to ${intent.destination}.`,
        );
    }
    if (intent.departureDate) {
        parts.push(`Departure date: ${intent.departureDate}.`);
    }
    if (intent.returnDate) {
        parts.push(`Return date: ${intent.returnDate}.`);
    }
    if (intent.passengers) {
        parts.push(`Number of travelers: ${intent.passengers}.`);
    }
    if (intent.cabinClass && intent.cabinClass !== "economy") {
        parts.push(`Preferred cabin class: ${intent.cabinClass}.`);
    }
    if (intent.hotelStyle) {
        parts.push(`Hotel preference: ${intent.hotelStyle}.`);
    }
    if (intent.carType) {
        parts.push(`Car preference: ${intent.carType}.`);
    }

    parts.push("Please find me flights, hotels, and car rentals.");

    return parts.join(" ");
}
