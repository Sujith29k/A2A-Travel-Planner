import { Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import AppShell from "./components/AppShell";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { PageLoader } from "./components/ui/Skeleton";

// Lazy load routes for code splitting
const SearchPage = lazy(() => import("./pages/SearchPage"));
const ResultsPage = lazy(() => import("./pages/ResultsPage"));
const BookingPage = lazy(() => import("./pages/BookingPage"));

export default function App() {
    return (
        <ErrorBoundary>
            <AppShell>
                <Suspense fallback={<PageLoader />}>
                    <Routes>
                        <Route path="/" element={<SearchPage />} />
                        <Route path="/results" element={<ResultsPage />} />
                        <Route path="/booking/:id" element={<BookingPage />} />
                    </Routes>
                </Suspense>
            </AppShell>
        </ErrorBoundary>
    );
}
