import { ReactNode } from "react";
import { clsx } from "clsx";

interface EmptyStateProps {
    icon?: ReactNode;
    title: string;
    description?: string;
    action?: ReactNode;
    className?: string;
}

export function EmptyState({
    icon,
    title,
    description,
    action,
    className,
}: EmptyStateProps) {
    return (
        <div
            className={clsx(
                "flex flex-col items-center justify-center py-16 px-4 text-center",
                className,
            )}
        >
            {icon && (
                <div className="w-16 h-16 mb-6 bg-ink/5 rounded-full flex items-center justify-center text-muted">
                    {icon}
                </div>
            )}
            <h3 className="text-lg font-semibold text-ink mb-2">{title}</h3>
            {description && (
                <p className="text-muted max-w-sm mb-6">{description}</p>
            )}
            {action}
        </div>
    );
}

// Pre-built empty states
export function NoResultsState() {
    return (
        <EmptyState
            icon={
                <svg
                    className="w-8 h-8"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                </svg>
            }
            title="No results found"
            description="We couldn't find any options matching your search. Try adjusting your criteria."
        />
    );
}

export function SearchPromptState() {
    return (
        <EmptyState
            icon={
                <svg
                    className="w-8 h-8"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                </svg>
            }
            title="Where would you like to go?"
            description="Start planning your next adventure by searching for flights, hotels, and car rentals."
        />
    );
}

export function EmptyItineraryState() {
    return (
        <EmptyState
            icon={
                <svg
                    className="w-8 h-8"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                    />
                </svg>
            }
            title="Your itinerary is empty"
            description="Add flights, hotels, and cars from search results to build your trip."
        />
    );
}
