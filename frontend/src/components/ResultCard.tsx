import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import { useItineraryStore } from "@/features/itinerary/useItinerary";
import type { Flight, Hotel, Car } from "@/lib/api";
import toast from "react-hot-toast";

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
export type ResultType = "flight" | "hotel" | "car";

export interface ResultCardProps {
    type: ResultType;
    data: Flight | Hotel | Car;
}

// ─────────────────────────────────────────────────────────────
// Icons (inline SVGs for bundle efficiency)
// ─────────────────────────────────────────────────────────────
function PlaneIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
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
    );
}

function HotelIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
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
    );
}

function CarIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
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
    );
}

function CheckIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 20 20" fill="currentColor">
            <path
                fillRule="evenodd"
                d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                clipRule="evenodd"
            />
        </svg>
    );
}

function PlusIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 20 20" fill="currentColor">
            <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
        </svg>
    );
}

// ─────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────

/** Glass badge for tags/features */
function FeatureBadge({ children }: { children: React.ReactNode }) {
    return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-ink/5 text-ink/70">
            {children}
        </span>
    );
}

/** Agent ranking: recommended badge, score, one-line assessment */
function RankingMeta({
    recommended,
    score,
    assessment,
}: {
    recommended?: boolean;
    score?: number;
    assessment?: string;
}) {
    if (!recommended && score == null && !assessment) return null;
    return (
        <div className="mt-2 flex flex-col gap-1">
            <div className="flex items-center gap-2 flex-wrap">
                {recommended && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-teal/10 text-teal">
                        Recommended
                    </span>
                )}
                {score != null && (
                    <span className="text-xs text-ink/50">Score {score}/10</span>
                )}
            </div>
            {assessment && (
                <p className="text-sm text-ink/60 line-clamp-1">{assessment}</p>
            )}
        </div>
    );
}

/** Star rating display */
function StarRating({ rating, max = 5 }: { rating: number; max?: number }) {
    return (
        <div
            className="flex gap-0.5"
            aria-label={`${rating} out of ${max} stars`}
        >
            {Array.from({ length: max }, (_, i) => (
                <svg
                    key={i}
                    className={cn(
                        "w-3.5 h-3.5",
                        i < rating ? "text-warn fill-current" : "text-ink/20",
                    )}
                    viewBox="0 0 20 20"
                    fill={i < rating ? "currentColor" : "none"}
                    stroke="currentColor"
                    strokeWidth={1.5}
                >
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
            ))}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────
// Flight Card Content
// ─────────────────────────────────────────────────────────────
function FlightContent({
    flight,
    onAdd,
    isAdded,
}: {
    flight: Flight;
    onAdd: () => void;
    isAdded: boolean;
}) {
    return (
        <div className="flex items-center gap-4">
            {/* Icon */}
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <PlaneIcon className="w-6 h-6 text-primary" />
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-ink truncate">
                        {flight.origin}
                        <span className="mx-2 text-ink/40">→</span>
                        {flight.destination}
                    </h3>
                    {flight.stops === 0 && <FeatureBadge>Nonstop</FeatureBadge>}
                </div>
                <p className="text-sm text-ink/60 mt-0.5">
                    {flight.airline} {flight.flightNumber}
                    {flight.duration && <span className="mx-1.5">·</span>}
                    {flight.duration}
                    {flight.stops > 0 && (
                        <>
                            <span className="mx-1.5">·</span>
                            {flight.stops} stop{flight.stops > 1 ? "s" : ""}
                        </>
                    )}
                </p>
                <RankingMeta
                    recommended={flight.recommended}
                    score={flight.score}
                    assessment={flight.assessment}
                />
            </div>

            {/* Price + Action */}
            <div className="flex-shrink-0 text-right">
                <p className="text-xl font-semibold text-ink">
                    ${flight.price.toLocaleString()}
                </p>
                <AddButton onClick={onAdd} isAdded={isAdded} />
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────
// Hotel Card Content
// ─────────────────────────────────────────────────────────────
function HotelContent({
    hotel,
    onAdd,
    isAdded,
}: {
    hotel: Hotel;
    onAdd: () => void;
    isAdded: boolean;
}) {
    return (
        <div className="flex items-center gap-4">
            {/* Icon */}
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-teal/10 flex items-center justify-center">
                <HotelIcon className="w-6 h-6 text-teal" />
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-ink truncate">
                    {hotel.name}
                </h3>
                <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-sm text-ink/60">
                        {hotel.location}
                    </span>
                    <StarRating rating={hotel.rating} />
                </div>
                {hotel.amenities.length > 0 && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                        {hotel.amenities.slice(0, 3).map((amenity) => (
                            <FeatureBadge key={amenity}>{amenity}</FeatureBadge>
                        ))}
                    </div>
                )}
                <RankingMeta
                    recommended={hotel.recommended}
                    score={hotel.score}
                    assessment={hotel.assessment}
                />
            </div>

            {/* Price + Action */}
            <div className="flex-shrink-0 text-right">
                <p className="text-xl font-semibold text-ink">
                    ${hotel.totalPrice.toLocaleString()}
                </p>
                <p className="text-xs text-ink/50">
                    {hotel.nights} night{hotel.nights === 1 ? "" : "s"}
                    {hotel.nights > 1 && (
                        <> · ${hotel.pricePerNight.toLocaleString()}/night</>
                    )}
                    {hotel.nights === 1 && " · per night"}
                </p>
                <AddButton onClick={onAdd} isAdded={isAdded} className="mt-1" />
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────
// Car Card Content
// ─────────────────────────────────────────────────────────────
function CarContent({
    car,
    onAdd,
    isAdded,
}: {
    car: Car;
    onAdd: () => void;
    isAdded: boolean;
}) {
    return (
        <div className="flex items-center gap-4">
            {/* Icon */}
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-warn/10 flex items-center justify-center">
                <CarIcon className="w-6 h-6 text-warn" />
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-ink truncate">{car.model}</h3>
                <p className="text-sm text-ink/60 mt-0.5">
                    {car.company}
                    <span className="mx-1.5">·</span>
                    {car.category}
                </p>
                {car.features.length > 0 && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                        {car.features.slice(0, 2).map((feature) => (
                            <FeatureBadge key={feature}>{feature}</FeatureBadge>
                        ))}
                    </div>
                )}
                <RankingMeta
                    recommended={car.recommended}
                    score={car.score}
                    assessment={car.assessment}
                />
            </div>

            {/* Price + Action */}
            <div className="flex-shrink-0 text-right">
                <p className="text-xl font-semibold text-ink">
                    ${car.totalPrice.toLocaleString()}
                </p>
                <p className="text-xs text-ink/50">
                    {car.days} day{car.days === 1 ? "" : "s"}
                    {car.days > 1 && (
                        <> · ${car.pricePerDay.toLocaleString()}/day</>
                    )}
                    {car.days === 1 && " · per day"}
                </p>
                <AddButton onClick={onAdd} isAdded={isAdded} className="mt-1" />
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────
// Add Button
// ─────────────────────────────────────────────────────────────
function AddButton({
    onClick,
    isAdded,
    className,
}: {
    onClick: () => void;
    isAdded: boolean;
    className?: string;
}) {
    const [isAnimating, setIsAnimating] = useState(false);

    const handleClick = () => {
        if (isAdded) return;
        setIsAnimating(true);
        onClick();
        setTimeout(() => setIsAnimating(false), 300);
    };

    return (
        <button
            onClick={handleClick}
            disabled={isAdded}
            className={cn(
                "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
                isAdded
                    ? "bg-teal/10 text-teal cursor-default"
                    : "bg-primary text-white hover:bg-primary/90 active:scale-95",
                isAnimating && "animate-pop",
                className,
            )}
            aria-label={isAdded ? "Added to itinerary" : "Add to itinerary"}
        >
            {isAdded ? (
                <>
                    <CheckIcon className="w-4 h-4" />
                    Added
                </>
            ) : (
                <>
                    <PlusIcon className="w-4 h-4" />
                    Add
                </>
            )}
        </button>
    );
}

// ─────────────────────────────────────────────────────────────
// Main ResultCard Component
// ─────────────────────────────────────────────────────────────
export function ResultCard({ type, data }: ResultCardProps) {
    const { addItem, items } = useItineraryStore();
    const isAdded = items.some((item) => item.id === data.id);

    const handleAdd = () => {
        if (isAdded) {
            toast("Already in your itinerary", { icon: "ℹ️" });
            return;
        }

        const replacing = items.some(
            (item) => item.type === type && item.id !== data.id,
        );

        if (type === "flight") {
            const flight = data as Flight;
            addItem({
                id: flight.id,
                type: "flight",
                title: `${flight.origin} → ${flight.destination}`,
                subtitle: `${flight.airline} ${flight.flightNumber}`,
                price: flight.price,
                details: {
                    airline: flight.airline,
                    flightNumber: flight.flightNumber,
                    duration: flight.duration,
                    stops: flight.stops,
                },
            });
        } else if (type === "hotel") {
            const hotel = data as Hotel;
            addItem({
                id: hotel.id,
                type: "hotel",
                title: hotel.name,
                subtitle: hotel.location,
                price: hotel.totalPrice,
                details: {
                    rating: hotel.rating,
                    pricePerNight: hotel.pricePerNight,
                    nights: hotel.nights,
                },
            });
        } else if (type === "car") {
            const car = data as Car;
            addItem({
                id: car.id,
                type: "car",
                title: `${car.model} (${car.category})`,
                subtitle: car.company,
                price: car.totalPrice,
                details: {
                    company: car.company,
                    category: car.category,
                    pricePerDay: car.pricePerDay,
                    days: car.days,
                },
            });
        }

        toast.success(
            replacing
                ? `Replaced the ${type} in your itinerary`
                : `${type.charAt(0).toUpperCase() + type.slice(1)} added to itinerary`,
        );
    };

    return (
        <article
            className={cn(
                "group relative p-4 rounded-xl transition-all duration-normal",
                "bg-white/70 backdrop-blur-lg border border-ink/5",
                "hover:shadow-lift hover:border-primary/20",
                "focus-within:ring-2 focus-within:ring-primary/30",
            )}
            role="article"
            aria-label={`${type} option`}
        >
            {type === "flight" && (
                <FlightContent
                    flight={data as Flight}
                    onAdd={handleAdd}
                    isAdded={isAdded}
                />
            )}
            {type === "hotel" && (
                <HotelContent
                    hotel={data as Hotel}
                    onAdd={handleAdd}
                    isAdded={isAdded}
                />
            )}
            {type === "car" && (
                <CarContent
                    car={data as Car}
                    onAdd={handleAdd}
                    isAdded={isAdded}
                />
            )}
        </article>
    );
}

export default ResultCard;
