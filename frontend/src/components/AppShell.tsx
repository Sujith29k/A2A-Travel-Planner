import { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils/cn";
import { ItineraryTray } from "./ItineraryTray";
import { useItineraryStore } from "@/features/itinerary/useItinerary";
import {
    hasSearchSession,
    loadSearchParams,
    resultsPath,
} from "@/features/search/searchSession";
import wordmarkUrl from "@/assets/wordmark.svg";

interface AppShellProps {
    children: ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
    const location = useLocation();
    const items = useItineraryStore((state) => state.items);
    const showTray = items.length > 0 && location.pathname !== "/";
    const urlHasTrip =
        location.pathname === "/results" &&
        Boolean(new URLSearchParams(location.search).get("origin"));
    const showResultsNav = urlHasTrip || hasSearchSession();
    const resultsHref = resultsPath(loadSearchParams());

    return (
        <div className="min-h-screen flex flex-col bg-paper">
            {/* Skip Link for keyboard navigation */}
            <a
                href="#main-content"
                className={cn(
                    "sr-only focus:not-sr-only",
                    "focus:fixed focus:top-2 focus:left-2 focus:z-50",
                    "focus:px-4 focus:py-2 focus:rounded-lg",
                    "focus:bg-primary focus:text-white focus:shadow-lift",
                    "focus:outline-none",
                )}
            >
                Skip to main content
            </a>

            {/* Top Bar */}
            <header
                className="sticky top-0 z-dock bg-glass backdrop-blur-md border-b border-line"
                role="banner"
            >
                <div className="container">
                    <div className="flex items-center justify-between h-16">
                        {/* Logo */}
                        <Link
                            to="/"
                            className="flex items-center gap-2 group"
                            aria-label="A2A Travel - Home"
                        >
                            <img
                                src={wordmarkUrl}
                                alt="A2A Travel"
                                className="h-6"
                            />
                        </Link>

                        {/* Nav */}
                        <nav
                            className="flex items-center gap-1"
                            aria-label="Main navigation"
                        >
                            <NavLink to="/" current={location.pathname === "/"}>
                                Search
                            </NavLink>
                            {showResultsNav && (
                                <NavLink
                                    to={resultsHref}
                                    current={location.pathname === "/results"}
                                >
                                    Results
                                </NavLink>
                            )}
                            {items.length > 0 && (
                                <Link
                                    to="/results"
                                    className={cn(
                                        "ml-2 px-3 py-1 rounded-pill",
                                        "bg-primary text-white text-sm font-medium",
                                        "hover:brightness-105 transition-all duration-fast",
                                    )}
                                    aria-label={`View trip with ${items.length} item${items.length > 1 ? "s" : ""}`}
                                >
                                    My Trip ({items.length})
                                </Link>
                            )}
                        </nav>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <div className="flex-1 flex">
                <main
                    id="main-content"
                    className={cn(
                        "flex-1 transition-all duration-normal ease-calm",
                        showTray && "xl:mr-[360px]",
                    )}
                    role="main"
                    tabIndex={-1}
                >
                    {children}
                </main>

                {/* Itinerary Dock (right panel) */}
                {showTray && <ItineraryTray />}
            </div>
        </div>
    );
}

function NavLink({
    to,
    current,
    children,
}: {
    to: string;
    current: boolean;
    children: ReactNode;
}) {
    return (
        <Link
            to={to}
            className={cn(
                "px-4 h-10 -mb-px inline-flex items-center text-sm font-medium rounded-md",
                "transition-colors duration-fast ease-calm",
                current
                    ? "bg-ink/5 text-ink"
                    : "text-muted hover:text-ink hover:bg-ink/5",
            )}
            aria-current={current ? "page" : undefined}
        >
            {children}
        </Link>
    );
}
