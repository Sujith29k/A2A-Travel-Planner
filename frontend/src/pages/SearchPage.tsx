import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { HeroNLPInput } from "@/components/HeroNLPInput";
import { useSearch } from "@/features/search/useSearch";
import { type Entity, entitiesToIntent } from "@/lib/nlp";
import type { SearchParams } from "@/lib/api";

export default function SearchPage() {
    const navigate = useNavigate();
    const { search, isLoading } = useSearch();

    const handleSearch = useCallback(
        async (entities: Entity[], rawQuery: string) => {
            console.log("[SearchPage] handleSearch called", {
                entities,
                rawQuery,
            });
            const intent = entitiesToIntent(entities);
            console.log("[SearchPage] Parsed intent:", intent);

            // Build search params from parsed entities
            const searchParams: SearchParams = {
                origin: intent.origin || "",
                destination: intent.destination || "",
                departureDate:
                    intent.departureDate ||
                    new Date().toISOString().split("T")[0],
                returnDate: intent.returnDate,
                passengers: intent.passengers || 1,
                cabinClass: intent.cabinClass,
                hotelRooms: 1,
                carType: intent.carType,
            };
            console.log("[SearchPage] Search params:", searchParams);

            try {
                const results = await search(searchParams);
                // Store results in sessionStorage for the results page
                sessionStorage.setItem(
                    "searchResults",
                    JSON.stringify(results),
                );
                sessionStorage.setItem(
                    "searchParams",
                    JSON.stringify(searchParams),
                );
                sessionStorage.setItem("rawQuery", rawQuery);
                navigate("/results");
            } catch {
                // Error is handled in useSearch hook
            }
        },
        [search, navigate],
    );

    return (
        <div className="min-h-[calc(100vh-4rem)] flex flex-col">
            {/* Hero Section */}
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

                {/* NLP Input */}
                <HeroNLPInput onSearch={handleSearch} isLoading={isLoading} />

                {/* Loading overlay message */}
                {isLoading && (
                    <div className="mt-6 text-center animate-fadeUp">
                        <p className="text-sm text-muted">
                            Searching across providers... this may take up to a
                            minute.
                        </p>
                    </div>
                )}
            </div>

            {/* Footer hint */}
            <div className="pb-8 text-center">
                <p className="text-sm text-muted">
                    Powered by{" "}
                    <span className="font-semibold">A2A Agent Protocol</span>
                </p>
            </div>
        </div>
    );
}
