import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
    useItineraryStore,
    ItineraryItem,
    ItineraryItemType,
} from "@/features/itinerary/useItinerary";
import { EmptyItineraryState } from "@/components/EmptyState";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils/cn";

type BookingStatus = "review" | "processing" | "confirmed" | "failed";
type ServiceStatus = "pending" | "processing" | "success" | "failed";

interface ServiceProgress {
    flights: ServiceStatus;
    hotels: ServiceStatus;
    cars: ServiceStatus;
}

const typeIcons: Record<ItineraryItemType, string> = {
    flight: "✈️",
    hotel: "🏨",
    car: "🚗",
};

const typeColors: Record<ItineraryItemType, string> = {
    flight: "bg-primary/10 text-primary border-primary/20",
    hotel: "bg-teal/10 text-teal border-teal/20",
    car: "bg-warn/10 text-warn border-warn/20",
};

export default function BookingPage() {
    const { id: bookingId } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { items, getTotal, clearItems } = useItineraryStore();
    const [status, setStatus] = useState<BookingStatus>("review");
    const [confirmationNumber, setConfirmationNumber] = useState<string | null>(
        null,
    );
    const [serviceProgress, setServiceProgress] = useState<ServiceProgress>({
        flights: "pending",
        hotels: "pending",
        cars: "pending",
    });

    // Determine which service types are in the itinerary
    const hasFlights = items.some((i) => i.type === "flight");
    const hasHotels = items.some((i) => i.type === "hotel");
    const hasCars = items.some((i) => i.type === "car");

    useEffect(() => {
        if (items.length === 0 && status === "review") {
            // No items to book
        }
    }, [items, status]);

    const handleConfirm = async () => {
        if (items.length === 0) {
            toast.error("Your itinerary is empty");
            return;
        }

        setStatus("processing");
        setServiceProgress({
            flights: "pending",
            hotels: "pending",
            cars: "pending",
        });

        // Process each service sequentially with visual feedback
        const services: (keyof ServiceProgress)[] = [];
        if (hasFlights) services.push("flights");
        if (hasHotels) services.push("hotels");
        if (hasCars) services.push("cars");

        let failed = false;

        for (const service of services) {
            setServiceProgress((prev) => ({
                ...prev,
                [service]: "processing",
            }));
            await new Promise((resolve) => setTimeout(resolve, 1200));

            // 95% success per service
            if (Math.random() > 0.05) {
                setServiceProgress((prev) => ({
                    ...prev,
                    [service]: "success",
                }));
            } else {
                setServiceProgress((prev) => ({
                    ...prev,
                    [service]: "failed",
                }));
                failed = true;
                break;
            }
        }

        await new Promise((resolve) => setTimeout(resolve, 500));

        if (!failed) {
            const confirmation = `CONF-${Date.now().toString(36).toUpperCase()}`;
            setConfirmationNumber(confirmation);
            setStatus("confirmed");
            toast.success("Booking confirmed!");
        } else {
            setStatus("failed");
            toast.error("Booking failed. Please try again.");
        }
    };

    const handleStartOver = () => {
        clearItems();
        navigate("/");
    };

    if (items.length === 0 && status === "review") {
        return (
            <div className="container py-12 flex flex-col items-center justify-center min-h-[60vh]">
                <EmptyItineraryState />
                <Button onClick={() => navigate("/")} className="mt-4">
                    Start Planning
                </Button>
            </div>
        );
    }

    return (
        <div className="container py-8 max-w-3xl mx-auto">
            {/* Header */}
            <header className="mb-8 animate-fadeUp">
                {status === "review" && (
                    <Link
                        to="/results"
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
                        Back to Results
                    </Link>
                )}
                <h1 className="font-display text-3xl md:text-4xl font-semibold text-ink">
                    {status === "review" && "Review Your Trip"}
                    {status === "processing" && "Booking in Progress"}
                    {status === "confirmed" && "Trip Confirmed!"}
                    {status === "failed" && "Booking Issue"}
                </h1>
                {bookingId && status === "review" && (
                    <p className="text-ink/60 mt-2">Reference: {bookingId}</p>
                )}
            </header>

            {/* Service Progress Stepper (during processing) */}
            {status === "processing" && (
                <div className="mb-8 animate-fadeUp">
                    <ServiceProgressStepper
                        progress={serviceProgress}
                        hasFlights={hasFlights}
                        hasHotels={hasHotels}
                        hasCars={hasCars}
                    />
                </div>
            )}

            {/* Status Stepper (overview) */}
            {status !== "processing" && <StatusStepper status={status} />}

            {/* Processing state - empty, progress shown above */}
            {status === "processing" && (
                <article
                    className={cn(
                        "mt-8 p-8 rounded-2xl text-center animate-fadeUp",
                        "bg-white/70 backdrop-blur-lg border border-ink/5",
                    )}
                >
                    <div className="w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                        <svg
                            className="animate-spin h-12 w-12 text-primary"
                            fill="none"
                            viewBox="0 0 24 24"
                        >
                            <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                            />
                            <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                        </svg>
                    </div>
                    <p className="text-lg text-ink">
                        Confirming your reservations...
                    </p>
                    <p className="text-sm text-ink/60 mt-2">
                        Communicating with our travel partners. This may take a
                        moment.
                    </p>
                </article>
            )}

            {/* Confirmed state */}
            {status === "confirmed" && (
                <article
                    className={cn(
                        "mt-8 p-8 rounded-2xl text-center animate-fadeUp",
                        "bg-teal/5 border border-teal/20",
                    )}
                >
                    <div className="w-16 h-16 mx-auto mb-4 bg-teal/20 rounded-full flex items-center justify-center">
                        <svg
                            className="w-8 h-8 text-teal"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                            />
                        </svg>
                    </div>
                    <h2 className="text-xl font-semibold text-ink mb-2">
                        All Set!
                    </h2>
                    <p className="text-ink/60 mb-4">
                        Your trip has been confirmed. A confirmation email will
                        be sent shortly.
                    </p>
                    {confirmationNumber && (
                        <div className="inline-block bg-white px-4 py-3 rounded-xl border border-ink/5 shadow-soft">
                            <p className="text-xs text-ink/50 uppercase tracking-wider">
                                Confirmation
                            </p>
                            <p className="text-xl font-mono font-semibold text-ink">
                                {confirmationNumber}
                            </p>
                        </div>
                    )}
                    <div className="mt-6">
                        <Button onClick={handleStartOver}>
                            Plan Another Trip
                        </Button>
                    </div>
                </article>
            )}

            {/* Failed state */}
            {status === "failed" && (
                <article
                    className={cn(
                        "mt-8 p-8 rounded-2xl text-center animate-fadeUp",
                        "bg-error/5 border border-error/20",
                    )}
                >
                    <div className="w-16 h-16 mx-auto mb-4 bg-error/20 rounded-full flex items-center justify-center">
                        <svg
                            className="w-8 h-8 text-error"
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
                    </div>
                    <h2 className="text-xl font-semibold text-ink mb-2">
                        Something Went Wrong
                    </h2>
                    <p className="text-ink/60 mb-4">
                        We couldn't complete your booking. Your payment method
                        was not charged.
                    </p>
                    <div className="flex gap-3 justify-center">
                        <Button onClick={() => setStatus("review")}>
                            Try Again
                        </Button>
                        <Button variant="secondary" onClick={handleStartOver}>
                            Start Over
                        </Button>
                    </div>
                </article>
            )}

            {/* Itinerary Summary (review or failed) */}
            {(status === "review" || status === "failed") &&
                items.length > 0 && (
                    <>
                        <Card className="mt-8 animate-fadeUp bg-white/70 backdrop-blur-lg">
                            <CardHeader>
                                <CardTitle>Your Itinerary</CardTitle>
                                <CardDescription>
                                    {items.length} item
                                    {items.length > 1 ? "s" : ""} ready to book
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ul className="divide-y divide-ink/5">
                                    {items.map((item, i) => (
                                        <div
                                            key={item.id}
                                            className="animate-fadeUp"
                                            style={{
                                                animationDelay: `${i * 50}ms`,
                                            }}
                                        >
                                            <ItineraryItemRow item={item} />
                                        </div>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>

                        {/* Total & Confirm */}
                        <div
                            className={cn(
                                "mt-4 p-6 rounded-2xl animate-fadeUp",
                                "bg-white/70 backdrop-blur-lg border border-ink/5",
                            )}
                        >
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-lg text-ink/70">
                                    Estimated Total
                                </span>
                                <span className="text-3xl font-semibold text-ink">
                                    ${getTotal().toLocaleString()}
                                </span>
                            </div>
                            <Button
                                size="lg"
                                className="w-full"
                                onClick={handleConfirm}
                            >
                                Confirm Booking
                            </Button>
                            <p className="text-xs text-ink/40 text-center mt-3">
                                By confirming, you agree to our Terms of Service
                                and Privacy Policy.
                            </p>
                        </div>
                    </>
                )}

            {/* Confirmed summary */}
            {status === "confirmed" && items.length > 0 && (
                <Card className="mt-4 animate-fadeUp bg-white/70 backdrop-blur-lg">
                    <CardHeader>
                        <CardTitle>Booked Items</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="divide-y divide-ink/5">
                            {items.map((item) => (
                                <ItineraryItemRow
                                    key={item.id}
                                    item={item}
                                    showBooked
                                />
                            ))}
                        </ul>
                        <div className="flex items-center justify-between mt-4 pt-4 border-t border-ink/5">
                            <span className="font-medium text-ink">
                                Total Paid
                            </span>
                            <span className="text-xl font-semibold text-ink">
                                ${getTotal().toLocaleString()}
                            </span>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}

function StatusStepper({ status }: { status: BookingStatus }) {
    const steps = [
        { key: "review", label: "Review" },
        { key: "processing", label: "Processing" },
        { key: "confirmed", label: "Confirmed" },
    ];

    const statusIndex = steps.findIndex((s) => s.key === status);
    const isFailed = status === "failed";

    return (
        <div className="flex items-center justify-center gap-2 py-4">
            {steps.map((step, index) => {
                const isActive = step.key === status;
                const isComplete =
                    statusIndex > index ||
                    (status === "confirmed" && index < steps.length);
                const showError = isFailed && index === 1;

                return (
                    <div key={step.key} className="flex items-center">
                        <div
                            className={cn(
                                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-normal",
                                isComplete &&
                                    !showError &&
                                    "bg-teal text-white",
                                isActive &&
                                    !showError &&
                                    "bg-primary text-white",
                                showError && "bg-error text-white",
                                !isComplete &&
                                    !isActive &&
                                    !showError &&
                                    "bg-ink/10 text-ink/40",
                            )}
                        >
                            {isComplete && !showError ? (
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
                                        d="M5 13l4 4L19 7"
                                    />
                                </svg>
                            ) : showError ? (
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
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            ) : (
                                index + 1
                            )}
                        </div>
                        {index < steps.length - 1 && (
                            <div
                                className={cn(
                                    "w-12 h-0.5 mx-1 transition-colors duration-normal",
                                    statusIndex > index
                                        ? "bg-teal"
                                        : "bg-ink/10",
                                )}
                            />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

/** Service-by-service progress during booking */
function ServiceProgressStepper({
    progress,
    hasFlights,
    hasHotels,
    hasCars,
}: {
    progress: ServiceProgress;
    hasFlights: boolean;
    hasHotels: boolean;
    hasCars: boolean;
}) {
    const services = [
        { key: "flights", label: "Flights", icon: "✈️", show: hasFlights },
        { key: "hotels", label: "Hotels", icon: "🏨", show: hasHotels },
        { key: "cars", label: "Cars", icon: "🚗", show: hasCars },
    ].filter((s) => s.show);

    return (
        <div className="flex items-center justify-center gap-4">
            {services.map((service, index) => {
                const status = progress[service.key as keyof ServiceProgress];
                return (
                    <div key={service.key} className="flex items-center">
                        <div
                            className={cn(
                                "flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-normal",
                                status === "pending" && "bg-ink/5 text-ink/40",
                                status === "processing" &&
                                    "bg-primary/10 text-primary",
                                status === "success" && "bg-teal/10 text-teal",
                                status === "failed" && "bg-error/10 text-error",
                            )}
                        >
                            <span>{service.icon}</span>
                            <span className="text-sm font-medium">
                                {service.label}
                            </span>
                            {status === "processing" && (
                                <svg
                                    className="w-4 h-4 animate-spin"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                >
                                    <circle
                                        className="opacity-25"
                                        cx="12"
                                        cy="12"
                                        r="10"
                                        stroke="currentColor"
                                        strokeWidth="3"
                                    />
                                    <path
                                        className="opacity-75"
                                        fill="currentColor"
                                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                    />
                                </svg>
                            )}
                            {status === "success" && (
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
                                        d="M5 13l4 4L19 7"
                                    />
                                </svg>
                            )}
                            {status === "failed" && (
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
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            )}
                        </div>
                        {index < services.length - 1 && (
                            <div className="w-8 h-0.5 mx-2 bg-ink/10" />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function ItineraryItemRow({
    item,
    showBooked,
}: {
    item: ItineraryItem;
    showBooked?: boolean;
}) {
    return (
        <li className="py-3 flex items-center gap-3">
            <span className="text-lg">{typeIcons[item.type]}</span>
            <div className="flex-1 min-w-0">
                <p className="font-medium text-ink truncate">{item.title}</p>
                <p className="text-sm text-ink/50 truncate">{item.subtitle}</p>
            </div>
            <div className="text-right flex items-center gap-3">
                {showBooked && (
                    <span
                        className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
                            "bg-teal/10 text-teal",
                        )}
                    >
                        <svg
                            className="w-3 h-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                            />
                        </svg>
                        Booked
                    </span>
                )}
                <span
                    className={cn(
                        "inline-flex px-2 py-0.5 rounded-full text-xs font-medium border",
                        typeColors[item.type],
                    )}
                >
                    {item.type}
                </span>
                <p className="font-medium text-ink">
                    ${item.price.toLocaleString()}
                </p>
            </div>
        </li>
    );
}
