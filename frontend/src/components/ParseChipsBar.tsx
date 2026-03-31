import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import type { Entity, EntityType, Clarification } from "@/lib/nlp";
import { ChipClarifier } from "./ChipClarifier";

interface ParseChipsBarProps {
    entities: Entity[];
    clarifications: Clarification[];
    onEntityUpdate: (index: number, newValue: string) => void;
    onEntityRemove: (index: number) => void;
}

const entityLabels: Record<EntityType, string> = {
    origin: "From",
    destination: "To",
    departDate: "Depart",
    returnDate: "Return",
    passengers: "Travelers",
    cabinClass: "Class",
    hotelStyle: "Hotel",
    carType: "Car",
};

const entityIcons: Record<EntityType, string> = {
    origin: "📍",
    destination: "🎯",
    departDate: "📅",
    returnDate: "📅",
    passengers: "👤",
    cabinClass: "💺",
    hotelStyle: "🏨",
    carType: "🚗",
};

export function ParseChipsBar({
    entities,
    clarifications,
    onEntityUpdate,
    onEntityRemove,
}: ParseChipsBarProps) {
    const [editingIndex, setEditingIndex] = useState<number | null>(null);

    const getClarification = (type: EntityType) => {
        return clarifications.find((c) => c.entityType === type);
    };

    const handleChipClick = (index: number) => {
        setEditingIndex(editingIndex === index ? null : index);
    };

    const handleClarifierSave = (index: number, value: string) => {
        onEntityUpdate(index, value);
        setEditingIndex(null);
    };

    const handleClarifierCancel = () => {
        setEditingIndex(null);
    };

    // Sort entities by position and add arrow between origin/destination
    const sortedEntities = [...entities].sort(
        (a, b) => (a.position ?? 0) - (b.position ?? 0),
    );

    // Find origin for the arrow between origin/destination
    const originIndex = sortedEntities.findIndex((e) => e.type === "origin");

    return (
        <div className="mt-4">
            <div
                className="flex flex-wrap items-center gap-2"
                role="list"
                aria-label="Parsed travel details"
            >
                {sortedEntities.map((entity, displayIndex) => {
                    const actualIndex = entities.findIndex((e) => e === entity);
                    const clarification = getClarification(entity.type);
                    const isLowConfidence = entity.confidence < 0.7;
                    const isEditing = editingIndex === actualIndex;

                    return (
                        <div
                            key={`${entity.type}-${displayIndex}`}
                            className="contents"
                        >
                            {/* Arrow between origin and destination */}
                            {entity.type === "destination" &&
                                originIndex >= 0 && (
                                    <span
                                        className="text-muted text-lg px-1"
                                        aria-hidden="true"
                                    >
                                        →
                                    </span>
                                )}

                            <div className="relative" role="listitem">
                                <button
                                    onClick={() => handleChipClick(actualIndex)}
                                    className={cn(
                                        "group inline-flex items-center gap-2 rounded-pill border px-3 h-9",
                                        "text-sm shadow-sm",
                                        "transition-all duration-fast ease-calm",
                                        "focus:outline-none focus:ring-2 focus:ring-primary",
                                        isEditing
                                            ? "border-primary bg-primary-50"
                                            : "border-line bg-white/90 hover:shadow-md hover:border-primary/50",
                                        isLowConfidence &&
                                            "border-warn/50 bg-warn/5",
                                    )}
                                    aria-label={`${entityLabels[entity.type]}: ${entity.value}${isLowConfidence ? ", low confidence, click to edit" : ""}`}
                                >
                                    <span
                                        className="text-base"
                                        aria-hidden="true"
                                    >
                                        {entityIcons[entity.type]}
                                    </span>
                                    <span className="text-muted text-xs font-medium">
                                        {entityLabels[entity.type]}
                                    </span>
                                    <span
                                        className={cn(
                                            "font-semibold",
                                            isLowConfidence &&
                                                "underline decoration-dotted underline-offset-4 decoration-warn",
                                        )}
                                    >
                                        {entity.value}
                                    </span>

                                    {/* Remove button */}
                                    <span
                                        role="button"
                                        tabIndex={0}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onEntityRemove(actualIndex);
                                        }}
                                        onKeyDown={(e) => {
                                            if (
                                                e.key === "Enter" ||
                                                e.key === " "
                                            ) {
                                                e.stopPropagation();
                                                onEntityRemove(actualIndex);
                                            }
                                        }}
                                        className={cn(
                                            "ml-1 rounded-full size-5 inline-flex items-center justify-center",
                                            "opacity-0 group-hover:opacity-100 group-focus:opacity-100",
                                            "hover:bg-ink/10 transition-opacity duration-fast",
                                            "focus:outline-none focus:ring-1 focus:ring-primary",
                                        )}
                                        aria-label={`Remove ${entityLabels[entity.type]}`}
                                    >
                                        <svg
                                            className="size-3 text-muted"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M6 18L18 6M6 6l12 12"
                                            />
                                        </svg>
                                    </span>
                                </button>

                                {/* Clarifier popover */}
                                {isEditing && (
                                    <ChipClarifier
                                        entity={entity}
                                        clarification={clarification}
                                        onSave={(value) =>
                                            handleClarifierSave(
                                                actualIndex,
                                                value,
                                            )
                                        }
                                        onCancel={handleClarifierCancel}
                                    />
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Low confidence warnings */}
            {clarifications.length > 0 && (
                <div className="mt-3 space-y-1">
                    {clarifications.map((clarification, index) => (
                        <p
                            key={index}
                            className="text-sm text-warn flex items-center gap-1"
                        >
                            <span aria-hidden="true">⚠</span>
                            <span>{clarification.message}</span>
                            <button
                                className="text-primary underline underline-offset-2 hover:no-underline ml-1"
                                onClick={() => {
                                    const entityIndex = entities.findIndex(
                                        (e) =>
                                            e.type === clarification.entityType,
                                    );
                                    if (entityIndex >= 0)
                                        setEditingIndex(entityIndex);
                                }}
                            >
                                tap to change
                            </button>
                        </p>
                    ))}
                </div>
            )}
        </div>
    );
}
