import { useNavigate } from "react-router-dom";
import { Button } from "./ui/Button";
import { EmptyItineraryState } from "./EmptyState";
import {
    useItineraryStore,
    ItineraryItem,
    ItineraryItemType,
} from "@/features/itinerary/useItinerary";
import { cn } from "@/lib/utils/cn";

// ─────────────────────────────────────────────────────────────
// Icons
// ─────────────────────────────────────────────────────────────
const typeIcons: Record<ItineraryItemType, JSX.Element> = {
    flight: (
        <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
            />
        </svg>
    ),
    hotel: (
        <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z"
            />
        </svg>
    ),
    car: (
        <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12"
            />
        </svg>
    ),
};

const typeColors: Record<ItineraryItemType, string> = {
    flight: "bg-primary/10 text-primary",
    hotel: "bg-teal/10 text-teal",
    car: "bg-warn/10 text-warn",
};

export function ItineraryTray() {
    const navigate = useNavigate();
    const { items, removeItem, clearItems, getTotal } = useItineraryStore();

    const handleReserve = () => {
        // Generate a booking ID and navigate
        const bookingId = `BK-${Date.now().toString(36).toUpperCase()}`;
        navigate(`/booking/${bookingId}`);
    };

    return (
        <aside
            className={cn(
                "fixed right-0 top-16 bottom-0 w-80 z-dock",
                "bg-white/80 backdrop-blur-xl border-l border-ink/5",
                "flex flex-col",
                "animate-fadeUp",
            )}
            aria-label="Itinerary"
        >
            {/* Header */}
            <header className="p-4 border-b border-ink/5">
                <div className="flex items-center justify-between">
                    <h2 className="font-display font-semibold text-ink">
                        Your Trip
                    </h2>
                    {items.length > 0 && (
                        <button
                            onClick={clearItems}
                            className="text-sm text-ink/50 hover:text-error transition-colors"
                        >
                            Clear
                        </button>
                    )}
                </div>
                {items.length > 0 && (
                    <p className="text-xs text-ink/50 mt-1">
                        {items.length} item{items.length > 1 ? "s" : ""}{" "}
                        selected
                    </p>
                )}
            </header>

            {/* Items List */}
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
                {items.length === 0 ? (
                    <EmptyItineraryState />
                ) : (
                    <ul className="space-y-2" role="list">
                        {items.map((item, i) => (
                            <li
                                key={item.id}
                                className="animate-fadeUp"
                                style={{ animationDelay: `${i * 50}ms` }}
                            >
                                <ItineraryItemCard
                                    item={item}
                                    onRemove={() => removeItem(item.id)}
                                />
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Footer with Total */}
            {items.length > 0 && (
                <footer className="p-4 border-t border-ink/5 bg-paper/50">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-ink/60">Estimated Total</span>
                        <span className="text-2xl font-semibold text-ink">
                            ${getTotal().toLocaleString()}
                        </span>
                    </div>
                    <Button
                        className="w-full"
                        size="lg"
                        onClick={handleReserve}
                    >
                        Reserve Trip
                    </Button>
                    <p className="text-center text-xs text-ink/40 mt-2">
                        No payment required yet
                    </p>
                </footer>
            )}
        </aside>
    );
}

function ItineraryItemCard({
    item,
    onRemove,
}: {
    item: ItineraryItem;
    onRemove: () => void;
}) {
    return (
        <article
            className={cn(
                "p-3 rounded-xl transition-all duration-normal group",
                "bg-white/70 border border-ink/5",
                "hover:shadow-soft hover:border-ink/10",
            )}
        >
            <div className="flex items-start gap-3">
                {/* Type icon */}
                <div
                    className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                        typeColors[item.type],
                    )}
                >
                    {typeIcons[item.type]}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <h4 className="font-medium text-ink text-sm leading-tight truncate">
                                {item.title}
                            </h4>
                            <p className="text-xs text-ink/50 truncate mt-0.5">
                                {item.subtitle}
                            </p>
                        </div>
                        <button
                            onClick={onRemove}
                            className={cn(
                                "opacity-0 group-hover:opacity-100 transition-opacity",
                                "p-1 -mr-1 hover:bg-ink/5 rounded-md",
                            )}
                            aria-label={`Remove ${item.title} from trip`}
                        >
                            <svg
                                className="w-4 h-4 text-ink/40 hover:text-error"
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
                        </button>
                    </div>
                    <p className="text-sm font-semibold text-ink mt-1.5">
                        ${item.price.toLocaleString()}
                    </p>
                </div>
            </div>
        </article>
    );
}
