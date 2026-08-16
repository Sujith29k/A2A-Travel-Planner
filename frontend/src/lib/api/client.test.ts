import { describe, it, expect } from "vitest";
import { buildSearchPayload } from "./client";
import type { SearchParams } from "./types";

describe("buildSearchPayload", () => {
    const base: SearchParams = {
        origin: "BLR",
        destination: "SFO",
        passengers: 1,
        cabinClass: "economy",
        hotelStyle: "mid-range",
        carType: "compact",
        rawQuery: "BLR to SFO",
    };

    it("omits dates when unknown", () => {
        const payload = buildSearchPayload(base);
        expect(payload).toEqual({
            origin: "BLR",
            destination: "SFO",
            passengers: 1,
            cabinClass: "economy",
            hotelStyle: "mid-range",
            carType: "compact",
            rawQuery: "BLR to SFO",
        });
        expect(payload).not.toHaveProperty("departureDate");
        expect(payload).not.toHaveProperty("returnDate");
    });

    it("includes dates when present", () => {
        const payload = buildSearchPayload({
            ...base,
            departureDate: "2026-08-21",
            returnDate: "2026-09-04",
        });
        expect(payload.departureDate).toBe("2026-08-21");
        expect(payload.returnDate).toBe("2026-09-04");
    });
});
