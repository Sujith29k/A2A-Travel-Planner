import { describe, it, expect } from "vitest";
import {
    parseOrchestratorResponse,
    tripLengthDays,
} from "./parseResponse";

const envelope = {
    flights: {
        status: "success",
        results: [
            {
                id: "FL001",
                carrier: "United Airlines",
                origin: "BLR",
                destination: "SFO",
                departure_time: "08:00",
                arrival_time: "11:30",
                stops: 0,
                price: 1200,
                score: 9,
                recommended: true,
                assessment: "Best overnight connection for this route.",
            },
        ],
    },
    hotels: {
        status: "success",
        results: [
            {
                id: "HTL001",
                name: "Harbor Inn",
                city: "San Francisco",
                rating: 4,
                price_per_night: 200,
                amenities: ["WiFi", "Gym"],
                score: 8,
                recommended: false,
                assessment: "Solid mid-range pick near the waterfront.",
            },
        ],
    },
    cars: {
        status: "success",
        results: [
            {
                id: "CAR001",
                company: "Hertz",
                model: "Honda Civic",
                vehicle_type: "compact",
                location: "SFO",
                price_per_day: 45,
                features: ["automatic"],
                score: 7,
                recommended: true,
                assessment: "Compact car with good airport pickup.",
            },
        ],
    },
};

describe("tripLengthDays", () => {
    it("uses returnDate minus departureDate", () => {
        expect(tripLengthDays("2026-08-21", "2026-09-04")).toBe(14);
    });

    it("returns at least 1 when dates are missing", () => {
        expect(tripLengthDays(undefined, "2026-09-04")).toBe(1);
        expect(tripLengthDays("2026-08-21")).toBe(1);
        expect(tripLengthDays()).toBe(1);
    });

    it("returns at least 1 for same-day trips", () => {
        expect(tripLengthDays("2026-08-21", "2026-08-21")).toBe(1);
    });
});

describe("parseOrchestratorResponse", () => {
    it("parses the JSON envelope and maps ranking fields", () => {
        const parsed = parseOrchestratorResponse(JSON.stringify(envelope), {
            departureDate: "2026-08-21",
            returnDate: "2026-09-04",
        });

        expect(parsed.flights).toHaveLength(1);
        expect(parsed.flights[0]).toMatchObject({
            id: "FL001",
            airline: "United Airlines",
            origin: "BLR",
            destination: "SFO",
            price: 1200,
            score: 9,
            recommended: true,
            assessment: "Best overnight connection for this route.",
        });

        expect(parsed.hotels[0]).toMatchObject({
            id: "HTL001",
            name: "Harbor Inn",
            location: "San Francisco",
            pricePerNight: 200,
            nights: 14,
            totalPrice: 2800,
            score: 8,
            recommended: false,
        });

        expect(parsed.cars[0]).toMatchObject({
            id: "CAR001",
            category: "compact",
            pricePerDay: 45,
            days: 14,
            totalPrice: 630,
            recommended: true,
        });
    });

    it("defaults nights and days to 1 without dates", () => {
        const parsed = parseOrchestratorResponse(JSON.stringify(envelope));
        expect(parsed.hotels[0].nights).toBe(1);
        expect(parsed.hotels[0].totalPrice).toBe(200);
        expect(parsed.cars[0].days).toBe(1);
        expect(parsed.cars[0].totalPrice).toBe(45);
    });

    it("does not crash on leftover markdown and still extracts JSON", () => {
        const markdown = [
            "Here are your options:",
            "--- Raw JSON ---",
            JSON.stringify({
                status: "success",
                results: envelope.flights.results,
            }),
            "Hotels:",
            JSON.stringify({
                status: "success",
                results: envelope.hotels.results,
            }),
        ].join("\n");

        const parsed = parseOrchestratorResponse(markdown, {
            departureDate: "2026-08-21",
            returnDate: "2026-08-23",
        });

        expect(parsed.flights[0].airline).toBe("United Airlines");
        expect(parsed.hotels[0].nights).toBe(2);
        expect(parsed.hotels[0].totalPrice).toBe(400);
        expect(parsed.rawResponse).toBe(markdown);
    });

    it("returns empty collections for unparseable text", () => {
        const parsed = parseOrchestratorResponse("not json at all {{{");
        expect(parsed.flights).toEqual([]);
        expect(parsed.hotels).toEqual([]);
        expect(parsed.cars).toEqual([]);
    });

    it("accepts singular skill-tag keys on the envelope", () => {
        const parsed = parseOrchestratorResponse(
            JSON.stringify({
                flight: envelope.flights,
                hotel: envelope.hotels,
                car: envelope.cars,
            }),
        );
        expect(parsed.flights).toHaveLength(1);
        expect(parsed.hotels).toHaveLength(1);
        expect(parsed.cars).toHaveLength(1);
    });
});
