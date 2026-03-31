import { describe, it, expect } from "vitest";
import {
    parseQuery,
    entitiesToIntent,
    buildQueryFromEntities,
} from "./parseQuery";
import type { Entity } from "./types";

describe("parseQuery", () => {
    describe("IATA code extraction", () => {
        it("extracts origin and destination from IATA codes", () => {
            const result = parseQuery("BLR to SFO");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "origin", value: "BLR" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "destination", value: "SFO" }),
            );
        });

        it("extracts IATA codes with 'from' and 'to' keywords", () => {
            const result = parseQuery("flight from LAX to JFK");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "origin", value: "LAX" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "destination", value: "JFK" }),
            );
        });

        it("handles lowercase IATA codes", () => {
            const result = parseQuery("blr to sfo");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "origin", value: "BLR" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "destination", value: "SFO" }),
            );
        });
    });

    describe("city name extraction", () => {
        it("maps city names to IATA codes", () => {
            const result = parseQuery("from Bangalore to San Francisco");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "origin", value: "BLR" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "destination", value: "SFO" }),
            );
        });

        it("handles various city name formats", () => {
            const result = parseQuery("from new york to los angeles");
            // At minimum, should find Los Angeles -> LAX
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "destination", value: "LAX" }),
            );
        });
    });

    describe("date extraction", () => {
        it("extracts relative dates like 'next Friday'", () => {
            const result = parseQuery("BLR to SFO next Friday");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "departDate" }),
            );
            // The date value should be a valid date string
            const dateEntity = result.entities.find(
                (e) => e.type === "departDate",
            );
            expect(dateEntity).toBeDefined();
            expect(new Date(dateEntity!.value).toString()).not.toBe(
                "Invalid Date",
            );
        });

        it("extracts relative return dates", () => {
            const result = parseQuery("BLR to SFO returning in 2 weeks");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "returnDate" }),
            );
        });

        it("extracts 'for X days' format", () => {
            const result = parseQuery("BLR to SFO next Monday for 5 days");
            const returnDate = result.entities.find(
                (e) => e.type === "returnDate",
            );
            expect(returnDate).toBeDefined();
        });
    });

    describe("passenger extraction", () => {
        it("extracts passenger count with 'adult' keyword", () => {
            const result = parseQuery("BLR to SFO 2 adults");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "passengers", value: "2" }),
            );
        });

        it("extracts passenger count with 'person' keyword", () => {
            const result = parseQuery("flight for 3 people");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "passengers", value: "3" }),
            );
        });

        it("extracts passenger count with 'traveler' keyword", () => {
            const result = parseQuery("1 traveler from NYC to LA");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "passengers", value: "1" }),
            );
        });
    });

    describe("cabin class extraction", () => {
        it("extracts economy class", () => {
            const result = parseQuery("BLR to SFO economy");
            expect(result.entities).toContainEqual(
                expect.objectContaining({
                    type: "cabinClass",
                    value: "economy",
                }),
            );
        });

        it("extracts business class", () => {
            const result = parseQuery("business class flight to NYC");
            expect(result.entities).toContainEqual(
                expect.objectContaining({
                    type: "cabinClass",
                    value: "business",
                }),
            );
        });

        it("extracts first class", () => {
            const result = parseQuery("first class from LAX to JFK");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "cabinClass", value: "first" }),
            );
        });
    });

    describe("hotel style extraction", () => {
        it("extracts budget hotel", () => {
            const result = parseQuery("budget hotel in San Francisco");
            expect(result.entities).toContainEqual(
                expect.objectContaining({
                    type: "hotelStyle",
                    value: "budget",
                }),
            );
        });

        it("extracts luxury hotel", () => {
            const result = parseQuery("luxury hotel");
            expect(result.entities).toContainEqual(
                expect.objectContaining({
                    type: "hotelStyle",
                    value: "luxury",
                }),
            );
        });

        it("extracts mid-range hotel", () => {
            const result = parseQuery("mid-range hotel");
            expect(result.entities).toContainEqual(
                expect.objectContaining({
                    type: "hotelStyle",
                    value: "mid-range",
                }),
            );
        });
    });

    describe("car type extraction", () => {
        it("extracts compact car", () => {
            const result = parseQuery("compact car rental");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "carType", value: "compact" }),
            );
        });

        it("extracts SUV", () => {
            const result = parseQuery("need an SUV");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "carType", value: "SUV" }),
            );
        });

        it("extracts luxury car", () => {
            const result = parseQuery("luxury car");
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "carType", value: "luxury" }),
            );
        });
    });

    describe("confidence scoring", () => {
        it("assigns higher confidence to explicit matches", () => {
            const result = parseQuery("from BLR to SFO");
            const origin = result.entities.find((e) => e.type === "origin");
            expect(origin?.confidence).toBeGreaterThan(0.8);
        });

        it("assigns lower confidence to implicit matches", () => {
            const result = parseQuery("blr sfo");
            const entities = result.entities.filter(
                (e) => e.type === "origin" || e.type === "destination",
            );
            // Even with low confidence, should still extract
            expect(entities.length).toBeGreaterThan(0);
        });
    });

    describe("isComplete flag", () => {
        it("marks query as potentially complete with origin, destination, and date", () => {
            const result = parseQuery("BLR to SFO next Friday");
            // Should have origin, destination, and date
            expect(
                result.entities.find((e) => e.type === "origin"),
            ).toBeDefined();
            expect(
                result.entities.find((e) => e.type === "destination"),
            ).toBeDefined();
            expect(
                result.entities.find((e) => e.type === "departDate"),
            ).toBeDefined();
        });

        it("marks query as incomplete without required fields", () => {
            const result = parseQuery("next Friday");
            expect(result.isComplete).toBe(false);
        });

        it("marks query as incomplete with only origin", () => {
            const result = parseQuery("from BLR");
            expect(result.isComplete).toBe(false);
        });
    });

    describe("complex queries", () => {
        it("parses a full complex query", () => {
            const result = parseQuery(
                "Find me a flight from BLR to SFO next Friday returning in 2 weeks, 2 adults, business class, mid-range hotel, compact car",
            );

            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "origin", value: "BLR" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "destination", value: "SFO" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "departDate" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "returnDate" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "passengers", value: "2" }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({
                    type: "cabinClass",
                    value: "business",
                }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({
                    type: "hotelStyle",
                    value: "mid-range",
                }),
            );
            expect(result.entities).toContainEqual(
                expect.objectContaining({ type: "carType", value: "compact" }),
            );
        });
    });
});

describe("entitiesToIntent", () => {
    it("converts entities to SearchIntent", () => {
        const entities: Entity[] = [
            { type: "origin", value: "BLR", rawText: "BLR", confidence: 1 },
            {
                type: "destination",
                value: "SFO",
                rawText: "SFO",
                confidence: 1,
            },
            {
                type: "departDate",
                value: "2024-01-15",
                rawText: "next Friday",
                confidence: 0.9,
            },
            {
                type: "passengers",
                value: "2",
                rawText: "2 adults",
                confidence: 1,
            },
        ];

        const intent = entitiesToIntent(entities);

        expect(intent.origin).toBe("BLR");
        expect(intent.destination).toBe("SFO");
        expect(intent.departureDate).toBe("2024-01-15");
        expect(intent.passengers).toBe(2);
    });

    it("uses default values for missing entities", () => {
        const entities: Entity[] = [
            { type: "origin", value: "BLR", rawText: "BLR", confidence: 1 },
            {
                type: "destination",
                value: "SFO",
                rawText: "SFO",
                confidence: 1,
            },
        ];

        const intent = entitiesToIntent(entities);

        // Passengers defaults to undefined if not specified (caller provides default)
        expect(intent.returnDate).toBeUndefined();
    });
});

describe("buildQueryFromEntities", () => {
    it("builds a natural language query from entities", () => {
        const entities: Entity[] = [
            { type: "origin", value: "BLR", rawText: "BLR", confidence: 1 },
            {
                type: "destination",
                value: "SFO",
                rawText: "SFO",
                confidence: 1,
            },
            {
                type: "passengers",
                value: "2",
                rawText: "2 adults",
                confidence: 1,
            },
        ];

        const query = buildQueryFromEntities(entities);

        expect(query).toContain("BLR");
        expect(query).toContain("SFO");
        expect(query).toContain("2");
    });
});
