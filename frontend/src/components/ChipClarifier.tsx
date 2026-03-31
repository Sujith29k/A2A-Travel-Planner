import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { cn } from "@/lib/utils/cn";
import type { Entity, Clarification } from "@/lib/nlp";

interface ChipClarifierProps {
    entity: Entity;
    clarification?: Clarification;
    onSave: (value: string) => void;
    onCancel: () => void;
}

export function ChipClarifier({
    entity,
    clarification,
    onSave,
    onCancel,
}: ChipClarifierProps) {
    const [value, setValue] = useState(entity.value);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
    }, []);

    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter") {
            e.preventDefault();
            onSave(value);
        } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
        }
    };

    const getInputType = () => {
        if (entity.type === "departDate" || entity.type === "returnDate") {
            return "date";
        }
        if (entity.type === "passengers") {
            return "number";
        }
        return "text";
    };

    const getPlaceholder = () => {
        switch (entity.type) {
            case "origin":
            case "destination":
                return "City or airport code";
            case "departDate":
            case "returnDate":
                return "YYYY-MM-DD";
            case "passengers":
                return "Number of travelers";
            default:
                return "Enter value";
        }
    };

    // Suggestions dropdown for certain entity types
    const showSuggestions =
        clarification?.suggestions && clarification.suggestions.length > 0;

    return (
        <div
            className={cn(
                "absolute top-full left-0 mt-2 z-modal",
                "bg-white rounded-lg shadow-lg border border-line p-3",
                "min-w-[200px] animate-fadeUp",
            )}
            role="dialog"
            aria-label={`Edit ${entity.type}`}
        >
            <div className="space-y-2">
                <input
                    ref={inputRef}
                    type={getInputType()}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={getPlaceholder()}
                    min={entity.type === "passengers" ? "1" : undefined}
                    max={entity.type === "passengers" ? "10" : undefined}
                    className={cn(
                        "w-full h-9 rounded-md border border-line px-3 text-sm",
                        "focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent",
                        "placeholder:text-muted/60",
                    )}
                />

                {/* Suggestions */}
                {showSuggestions && (
                    <div className="space-y-1">
                        <p className="text-xs text-muted">Suggestions:</p>
                        <div className="flex flex-wrap gap-1">
                            {clarification?.suggestions?.map(
                                (suggestion, index) => (
                                    <button
                                        key={index}
                                        onClick={() => {
                                            setValue(suggestion);
                                            onSave(suggestion);
                                        }}
                                        className={cn(
                                            "px-2 py-0.5 text-xs rounded border border-line",
                                            "hover:bg-primary-50 hover:border-primary/50",
                                            "transition-colors duration-fast",
                                        )}
                                    >
                                        {suggestion}
                                    </button>
                                ),
                            )}
                        </div>
                    </div>
                )}

                {/* Actions */}
                <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                        onClick={onCancel}
                        className={cn(
                            "px-3 h-7 text-xs rounded-md",
                            "text-muted hover:text-ink hover:bg-ink/5",
                            "transition-colors duration-fast",
                        )}
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => onSave(value)}
                        className={cn(
                            "px-3 h-7 text-xs rounded-md",
                            "bg-primary text-white",
                            "hover:brightness-105",
                            "transition-all duration-fast",
                        )}
                    >
                        Save
                    </button>
                </div>
            </div>
        </div>
    );
}
