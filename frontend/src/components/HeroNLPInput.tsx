import { useState, useCallback, useRef, useEffect, KeyboardEvent } from "react";
import { cn } from "@/lib/utils/cn";
import {
    parseQuery,
    hasOriginAndDestination,
    type Entity,
    type ParseResult,
} from "@/lib/nlp";
import { ParseChipsBar } from "./ParseChipsBar";

interface HeroNLPInputProps {
    onSearch: (entities: Entity[], rawQuery: string) => void;
    isLoading?: boolean;
}

export function HeroNLPInput({ onSearch, isLoading }: HeroNLPInputProps) {
    const [query, setQuery] = useState("");
    const [parseResult, setParseResult] = useState<ParseResult | null>(null);
    const [isFocused, setIsFocused] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout>>();

    // Debounced parsing
    useEffect(() => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        if (query.trim().length < 3) {
            setParseResult(null);
            return;
        }

        debounceRef.current = setTimeout(() => {
            const result = parseQuery(query);
            setParseResult(result);
        }, 300);

        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, [query]);

    const canSearch = Boolean(
        parseResult && hasOriginAndDestination(parseResult.entities),
    );

    const handleSearch = useCallback(() => {
        if (!parseResult || !hasOriginAndDestination(parseResult.entities)) {
            return;
        }
        onSearch(parseResult.entities, query);
    }, [parseResult, query, onSearch]);

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter" && canSearch && !isLoading) {
            e.preventDefault();
            handleSearch();
        }
    };

    const handleEntityUpdate = (index: number, newValue: string) => {
        if (!parseResult) return;

        const updatedEntities = [...parseResult.entities];
        updatedEntities[index] = {
            ...updatedEntities[index],
            value: newValue,
            confidence: 1.0,
        };

        setParseResult({
            ...parseResult,
            entities: updatedEntities,
            isComplete: hasOriginAndDestination(updatedEntities),
            clarifications: parseResult.clarifications.filter(
                (c) => c.entityType !== updatedEntities[index].type,
            ),
        });
    };

    const handleEntityRemove = (index: number) => {
        if (!parseResult) return;

        const updatedEntities = parseResult.entities.filter(
            (_, i) => i !== index,
        );
        setParseResult({
            ...parseResult,
            entities: updatedEntities,
            isComplete: hasOriginAndDestination(updatedEntities),
        });
    };

    return (
        <div className="mx-auto max-w-4xl px-4 mt-16">
            {/* Hero Card */}
            <div
                className={cn(
                    "relative rounded-xl bg-gradient-to-b from-white/80 to-white/65 shadow-lg backdrop-blur-md border border-white/40 p-6",
                    "animate-pop transition-shadow duration-normal",
                    isFocused && "shadow-glow",
                )}
            >
                {/* Main Input */}
                <div className="relative">
                    <span className="absolute left-5 top-1/2 -translate-y-1/2 text-muted text-xl pointer-events-none">
                        🔍
                    </span>
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => setIsFocused(false)}
                        onKeyDown={handleKeyDown}
                        placeholder="Find me a flight from BLR to SFO next Friday, 1 adult..."
                        className={cn(
                            "w-full text-lg md:text-xl h-14 rounded-pill pl-14 pr-6",
                            "bg-white/90 border border-line shadow-sm",
                            "placeholder:text-muted/60 placeholder:font-normal",
                            "focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent",
                            "transition duration-fast ease-calm",
                        )}
                        aria-label="Describe your travel plans"
                        disabled={isLoading}
                    />
                </div>

                {/* Parsed Chips */}
                {parseResult && parseResult.entities.length > 0 && (
                    <ParseChipsBar
                        entities={parseResult.entities}
                        clarifications={parseResult.clarifications}
                        onEntityUpdate={handleEntityUpdate}
                        onEntityRemove={handleEntityRemove}
                    />
                )}

                {/* Screen reader announcements */}
                <div
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="sr-only"
                >
                    {parseResult && parseResult.entities.length > 0 && (
                        <>
                            Found {parseResult.entities.length} travel detail
                            {parseResult.entities.length > 1 ? "s" : ""}:
                            {parseResult.entities
                                .map((e) => ` ${e.type}: ${e.value}`)
                                .join(",")}
                            {hasOriginAndDestination(parseResult.entities)
                                ? ". Ready to search."
                                : ". Add origin and destination to search."}
                        </>
                    )}
                </div>

                {/* Search Button */}
                {parseResult && parseResult.entities.length > 0 && (
                    <div className="mt-5 flex items-center justify-between">
                        <div className="text-sm text-muted">
                            {canSearch ? (
                                <span className="text-teal">
                                    ✓ Ready to search
                                </span>
                            ) : (
                                <span>
                                    Origin and destination are required
                                </span>
                            )}
                        </div>
                        <button
                            onClick={handleSearch}
                            disabled={isLoading || !canSearch}
                            className={cn(
                                "inline-flex items-center justify-center gap-2 rounded-md font-medium",
                                "h-11 px-6 text-base",
                                "bg-primary text-white shadow-md",
                                "hover:shadow-lg hover:brightness-105 active:scale-[0.99]",
                                "transition-all duration-normal ease-calm",
                                "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
                                "disabled:opacity-50 disabled:pointer-events-none",
                            )}
                        >
                            {isLoading ? (
                                <>
                                    <span className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Searching...
                                </>
                            ) : (
                                <>
                                    Search
                                    <svg
                                        className="size-4"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M14 5l7 7m0 0l-7 7m7-7H3"
                                        />
                                    </svg>
                                </>
                            )}
                        </button>
                    </div>
                )}

                {/* Hint */}
                {!parseResult?.entities.length && query.length < 3 && (
                    <p className="mt-4 text-sm text-muted">
                        Try: "BLR to SFO next Friday, returning in 2 weeks, 1
                        adult, mid-range hotel, compact car"
                    </p>
                )}
            </div>
        </div>
    );
}
