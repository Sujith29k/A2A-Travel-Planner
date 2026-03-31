import { useState, useCallback } from "react";
import { a2aClient, A2AError } from "@/lib/api";
import type { SearchParams, TravelSearchResults } from "@/lib/api";
import toast from "react-hot-toast";

interface UseSearchState {
    results: TravelSearchResults | null;
    isLoading: boolean;
    error: A2AError | null;
    hasSearched: boolean;
}

export function useSearch() {
    const [state, setState] = useState<UseSearchState>({
        results: null,
        isLoading: false,
        error: null,
        hasSearched: false,
    });

    const search = useCallback(async (params: SearchParams) => {
        setState((prev) => ({
            ...prev,
            isLoading: true,
            error: null,
        }));

        try {
            const results = await a2aClient.search(params);

            setState({
                results,
                isLoading: false,
                error: null,
                hasSearched: true,
            });

            // Show success feedback
            const totalOptions =
                results.flights.length +
                results.hotels.length +
                results.cars.length;
            if (totalOptions > 0) {
                toast.success(`Found ${totalOptions} options for your trip!`);
            } else {
                toast("No results found. Try adjusting your search.", {
                    icon: "🔍",
                });
            }

            return results;
        } catch (error) {
            const a2aError =
                error instanceof A2AError
                    ? error
                    : new A2AError(
                          error instanceof Error
                              ? error.message
                              : "Unknown error",
                          500,
                          "unknown",
                      );

            setState((prev) => ({
                ...prev,
                isLoading: false,
                error: a2aError,
                hasSearched: true,
            }));

            // Show error feedback
            if (a2aError.isTimeout) {
                toast.error("Search timed out. Please try again.");
            } else if (a2aError.isNetworkError) {
                toast.error("Unable to connect. Check your connection.");
            } else {
                toast.error(a2aError.message);
            }

            throw a2aError;
        }
    }, []);

    const reset = useCallback(() => {
        setState({
            results: null,
            isLoading: false,
            error: null,
            hasSearched: false,
        });
    }, []);

    return {
        ...state,
        search,
        reset,
    };
}

export type { SearchParams };
