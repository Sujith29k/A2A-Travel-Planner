import type { SearchParams, TravelSearchResults } from "@/lib/api";

export const SEARCH_RESULTS_KEY = "searchResults";
export const SEARCH_PARAMS_KEY = "searchParams";
export const RAW_QUERY_KEY = "rawQuery";

export function saveSearchSession(
    results: TravelSearchResults,
    params: SearchParams,
    rawQuery: string,
): void {
    sessionStorage.setItem(SEARCH_RESULTS_KEY, JSON.stringify(results));
    sessionStorage.setItem(SEARCH_PARAMS_KEY, JSON.stringify(params));
    sessionStorage.setItem(RAW_QUERY_KEY, rawQuery);
}

export function loadSearchResults(): TravelSearchResults | null {
    const raw = sessionStorage.getItem(SEARCH_RESULTS_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as TravelSearchResults;
    } catch {
        return null;
    }
}

export function loadSearchParams(): SearchParams | null {
    const raw = sessionStorage.getItem(SEARCH_PARAMS_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as SearchParams;
    } catch {
        return null;
    }
}

export function hasSearchSession(): boolean {
    return Boolean(
        sessionStorage.getItem(SEARCH_PARAMS_KEY) ||
            sessionStorage.getItem(SEARCH_RESULTS_KEY),
    );
}

export function toResultsSearch(
    params: Pick<
        SearchParams,
        "origin" | "destination" | "departureDate" | "returnDate"
    >,
): string {
    const qs = new URLSearchParams();
    if (params.origin) qs.set("origin", params.origin);
    if (params.destination) qs.set("destination", params.destination);
    if (params.departureDate) qs.set("departureDate", params.departureDate);
    if (params.returnDate) qs.set("returnDate", params.returnDate);
    return qs.toString();
}

export function fromResultsSearch(search: string): Partial<SearchParams> {
    const qs = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    return {
        origin: qs.get("origin") || undefined,
        destination: qs.get("destination") || undefined,
        departureDate: qs.get("departureDate") || undefined,
        returnDate: qs.get("returnDate") || undefined,
    };
}

export function resultsPath(params?: SearchParams | null): string {
    if (!params) return "/results";
    const query = toResultsSearch(params);
    return query ? `/results?${query}` : "/results";
}
