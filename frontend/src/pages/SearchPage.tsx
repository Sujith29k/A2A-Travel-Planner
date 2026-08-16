import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HeroNLPInput } from "@/components/HeroNLPInput";
import { useSearch } from "@/features/search/useSearch";
import {
    saveSearchSession,
    resultsPath,
} from "@/features/search/searchSession";
import { type Entity, entitiesToIntent } from "@/lib/nlp";
import type { SearchParams } from "@/lib/api";

const WAIT_LABELS = [
    "Contacting the planner…",
    "Searching flights, hotels, and cars…",
];

export default function SearchPage() {
    const navigate = useNavigate();
    const { search, isLoading } = useSearch();

    const handleSearch = useCallback(
        async (entities: Entity[], rawQuery: string) => {
            const intent = entitiesToIntent(entities);
            if (!intent.origin || !intent.destination) {
                return;
            }

            const searchParams: SearchParams = {
                origin: intent.origin,
                destination: intent.destination,
                passengers: intent.passengers || 1,
                cabinClass: intent.cabinClass,
                hotelStyle: intent.hotelStyle,
                carType: intent.carType,
                rawQuery,
            };
            if (intent.departureDate) {
                searchParams.departureDate = intent.departureDate;
            }
            if (intent.returnDate) {
                searchParams.returnDate = intent.returnDate;
            }

            try {
                const results = await search(searchParams);
                saveSearchSession(results, searchParams, rawQuery);
                navigate(resultsPath(searchParams));
            } catch {
                // Error is handled in useSearch hook
            }
        },
        [search, navigate],
    );

    return (
        <div className="min-h-[calc(100vh-4rem)] flex flex-col">
            <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
                <div className="text-center mb-8 animate-fadeUp">
                    <h1 className="font-serif text-4xl md:text-5xl font-semibold text-ink mb-4">
                        Where to next?
                    </h1>
                    <p className="text-lg text-muted max-w-lg mx-auto">
                        Describe your trip in natural language. We'll find
                        flights, hotels, and cars for you.
                    </p>
                </div>

                <HeroNLPInput onSearch={handleSearch} isLoading={isLoading} />

                <p className="mt-4 max-w-xl text-center text-xs text-muted">
                    Mock inventory: flights JFK→LAX / MIA / SFO, ORD→LAX,
                    BLR→SFO. Hotels and cars in NYC, LA, Chicago, Miami, SF,
                    Denver.
                </p>

                {isLoading && <SearchWaitCopy />}
            </div>

            <div className="pb-8 text-center">
                <p className="text-sm text-muted">
                    Powered by{" "}
                    <span className="font-semibold">A2A Agent Protocol</span>
                </p>
            </div>
        </div>
    );
}

function SearchWaitCopy() {
    const [phase, setPhase] = useState(0);

    useEffect(() => {
        const timer = window.setTimeout(() => setPhase(1), 2500);
        return () => window.clearTimeout(timer);
    }, []);

    return (
        <div className="mt-6 text-center animate-fadeUp">
            <p className="text-sm text-muted">{WAIT_LABELS[phase]}</p>
        </div>
    );
}
