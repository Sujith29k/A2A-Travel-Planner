import type { Flight, Hotel, Car, TravelSearchResults } from "./types";

/**
 * Parse the orchestrator's markdown response into structured data.
 * Extracts JSON blocks from the response and categorizes them.
 */
export function parseOrchestratorResponse(
    rawResponse: string,
): TravelSearchResults {
    // Extract all JSON blocks from the response
    const jsonBlocks = extractAllJsonBlocks(rawResponse);

    let flights: Flight[] = [];
    let hotels: Hotel[] = [];
    let cars: Car[] = [];

    for (const json of jsonBlocks) {
        if (json.results && Array.isArray(json.results)) {
            // Categorize by content
            if (json.results.length > 0) {
                const firstResult = json.results[0];
                if (
                    "carrier" in firstResult ||
                    "departure_time" in firstResult
                ) {
                    flights = parseFlightsFromJson(json.results);
                } else if (
                    "price_per_night" in firstResult ||
                    ("amenities" in firstResult &&
                        !("vehicle_type" in firstResult))
                ) {
                    hotels = parseHotelsFromJson(json.results);
                } else if (
                    "vehicle_type" in firstResult ||
                    "price_per_day" in firstResult
                ) {
                    cars = parseCarsFromJson(json.results);
                }
            }
        }
    }

    return {
        flights,
        hotels,
        cars,
        rawResponse,
    };
}

interface JsonBlock {
    status?: string;
    results?: Record<string, unknown>[];
    [key: string]: unknown;
}

/**
 * Find and parse all JSON objects in the text using bracket matching
 */
function extractAllJsonBlocks(text: string): JsonBlock[] {
    const blocks: JsonBlock[] = [];
    let depth = 0;
    let start = -1;

    for (let i = 0; i < text.length; i++) {
        if (text[i] === "{") {
            if (depth === 0) start = i;
            depth++;
        } else if (text[i] === "}") {
            depth--;
            if (depth === 0 && start >= 0) {
                const jsonStr = text.slice(start, i + 1);
                try {
                    const parsed = JSON.parse(jsonStr);
                    if (typeof parsed === "object" && parsed !== null) {
                        blocks.push(parsed);
                    }
                } catch {
                    // Not valid JSON, skip
                }
                start = -1;
            }
        }
    }

    return blocks;
}

interface FlightJson {
    carrier?: string;
    id?: string;
    origin?: string;
    destination?: string;
    price?: number;
    departure_time?: string;
    arrival_time?: string;
    stops?: number;
    travel_class?: string;
}

function parseFlightsFromJson(results: Record<string, unknown>[]): Flight[] {
    return results.map((f, index) => {
        const flight = f as FlightJson;
        return {
            id: flight.id || `flight-${Date.now()}-${index}`,
            airline: flight.carrier || "Unknown Airline",
            flightNumber: flight.id || `FL${index}`,
            origin: flight.origin || "DEP",
            destination: flight.destination || "ARR",
            departureTime: flight.departure_time || "",
            arrivalTime: flight.arrival_time || "",
            duration: `${flight.departure_time || ""} - ${flight.arrival_time || ""}`,
            price: flight.price || 0,
            stops: flight.stops || 0,
        };
    });
}

interface HotelJson {
    id?: string;
    name?: string;
    city?: string;
    address?: string;
    rating?: number;
    price_per_night?: number;
    amenities?: string[];
}

function parseHotelsFromJson(results: Record<string, unknown>[]): Hotel[] {
    return results.map((h, index) => {
        const hotel = h as HotelJson;
        return {
            id: hotel.id || `hotel-${Date.now()}-${index}`,
            name: hotel.name || "Hotel",
            location: hotel.city || hotel.address || "City Center",
            rating: hotel.rating || 4,
            amenities: hotel.amenities || ["WiFi"],
            pricePerNight: hotel.price_per_night || 0,
            totalPrice: hotel.price_per_night || 0,
            nights: 1,
        };
    });
}

interface CarJson {
    id?: string;
    company?: string;
    model?: string;
    vehicle_type?: string;
    location?: string;
    airport_code?: string;
    price_per_day?: number;
    features?: string[];
}

function parseCarsFromJson(results: Record<string, unknown>[]): Car[] {
    return results.map((c, index) => {
        const car = c as CarJson;
        return {
            id: car.id || `car-${Date.now()}-${index}`,
            company: car.company || "Rental Company",
            model: car.model || "Vehicle",
            category: car.vehicle_type || "Standard",
            pickup: car.location || car.airport_code || "",
            dropoff: car.location || car.airport_code || "",
            features: car.features || ["AC"],
            pricePerDay: car.price_per_day || 0,
            totalPrice: car.price_per_day || 0,
            days: 1,
        };
    });
}
