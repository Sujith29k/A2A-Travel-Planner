import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { NoResultsState, SearchPromptState } from "@/components/EmptyState";
import { ResultCard } from "@/components/ResultCard";
import { cn } from "@/lib/utils/cn";
import type { TravelSearchResults, SearchParams } from "@/lib/api";

export default function ResultsPage() {
    const navigate = useNavigate();
    const [results, setResults] = useState<TravelSearchResults | null>(null);
    const [searchParams, setSearchParams] = useState<SearchParams | null>(null);

    useEffect(() => {
        const storedResults = sessionStorage.getItem("searchResults");
        const storedParams = sessionStorage.getItem("searchParams");

        if (storedResults) {
            setResults(JSON.parse(storedResults));
        }
        if (storedParams) {
            setSearchParams(JSON.parse(storedParams));
        }
    }, []);

    if (!results) {
        return (
            <div className="container py-12 flex flex-col items-center justify-center min-h-[60vh]">
                <SearchPromptState />
            </div>
        );
    }

    const hasResults =
        results.flights.length > 0 ||
        results.hotels.length > 0 ||
        results.cars.length > 0;

    return (
        <div className="container py-8 max-w-4xl mx-auto">
            {/* Header */}
            <header className="mb-8 animate-fadeUp">
                <Link
                    to="/"
                    className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-primary transition-colors mb-4"
                >
                    <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 19l-7-7 7-7"
                        />
                    </svg>
                    New Search
                </Link>

                {searchParams && (
                    <>
                        <h1 className="font-display text-3xl md:text-4xl font-semibold text-ink">
                            {searchParams.origin}
                            <span className="mx-3 text-primary">→</span>
                            {searchParams.destination}
                        </h1>
                        <p className="text-ink/60 mt-2 text-lg">
                            {searchParams.departureDate}
                            {searchParams.returnDate && (
                                <span className="mx-2">—</span>
                            )}
                            {searchParams.returnDate}
                            <span className="mx-2">·</span>
                            {searchParams.passengers} traveler
                            {searchParams.passengers > 1 ? "s" : ""}
                        </p>
                    </>
                )}
            </header>

            {/* Results Tabs */}
            {hasResults ? (
                <Tabs defaultValue="flights" className="animate-fadeUp">
                    <TabsList className="mb-6">
                        <TabsTrigger value="flights" className="gap-2">
                            <span aria-hidden="true">✈️</span>
                            Flights
                            <TabCount count={results.flights.length} />
                        </TabsTrigger>
                        <TabsTrigger value="hotels" className="gap-2">
                            <span aria-hidden="true">🏨</span>
                            Hotels
                            <TabCount count={results.hotels.length} />
                        </TabsTrigger>
                        <TabsTrigger value="cars" className="gap-2">
                            <span aria-hidden="true">🚗</span>
                            Cars
                            <TabCount count={results.cars.length} />
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="flights">
                        {results.flights.length > 0 ? (
                            <div className="space-y-3">
                                {results.flights.map((flight, i) => (
                                    <div
                                        key={flight.id}
                                        className="animate-fadeUp"
                                        style={{
                                            animationDelay: `${i * 50}ms`,
                                        }}
                                    >
                                        <ResultCard
                                            type="flight"
                                            data={flight}
                                        />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <NoResultsState />
                        )}
                    </TabsContent>

                    <TabsContent value="hotels">
                        {results.hotels.length > 0 ? (
                            <div className="space-y-3">
                                {results.hotels.map((hotel, i) => (
                                    <div
                                        key={hotel.id}
                                        className="animate-fadeUp"
                                        style={{
                                            animationDelay: `${i * 50}ms`,
                                        }}
                                    >
                                        <ResultCard type="hotel" data={hotel} />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <NoResultsState />
                        )}
                    </TabsContent>

                    <TabsContent value="cars">
                        {results.cars.length > 0 ? (
                            <div className="space-y-3">
                                {results.cars.map((car, i) => (
                                    <div
                                        key={car.id}
                                        className="animate-fadeUp"
                                        style={{
                                            animationDelay: `${i * 50}ms`,
                                        }}
                                    >
                                        <ResultCard type="car" data={car} />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <NoResultsState />
                        )}
                    </TabsContent>
                </Tabs>
            ) : (
                <div className="flex flex-col items-center justify-center py-16">
                    <NoResultsState />
                    <Button
                        variant="secondary"
                        onClick={() => navigate("/")}
                        className="mt-6"
                    >
                        Try a New Search
                    </Button>
                </div>
            )}
        </div>
    );
}

/** Tab count badge */
function TabCount({ count }: { count: number }) {
    return (
        <span
            className={cn(
                "ml-1 px-1.5 py-0.5 rounded-full text-xs font-medium",
                count > 0
                    ? "bg-primary/10 text-primary"
                    : "bg-ink/5 text-ink/40",
            )}
        >
            {count}
        </span>
    );
}
