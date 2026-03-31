import { HTMLAttributes } from "react";
import { clsx } from "clsx";

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
    width?: string | number;
    height?: string | number;
}

export function Skeleton({
    className,
    width,
    height,
    style,
    ...props
}: SkeletonProps) {
    return (
        <div
            className={clsx("skeleton", className)}
            style={{ width, height, ...style }}
            aria-hidden="true"
            {...props}
        />
    );
}

// Pre-built skeleton patterns
export function SkeletonText({
    lines = 3,
    className,
}: {
    lines?: number;
    className?: string;
}) {
    return (
        <div className={clsx("space-y-2", className)}>
            {Array.from({ length: lines }).map((_, i) => (
                <Skeleton
                    key={i}
                    className="h-4"
                    style={{ width: i === lines - 1 ? "60%" : "100%" }}
                />
            ))}
        </div>
    );
}

export function SkeletonCard({ className }: { className?: string }) {
    return (
        <div
            className={clsx(
                "p-4 bg-white rounded-xl border border-ink/5",
                className,
            )}
        >
            <div className="flex items-start gap-4">
                <Skeleton className="w-16 h-16 rounded-lg" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-1/4" />
                </div>
            </div>
        </div>
    );
}

export function SkeletonList({
    count = 3,
    className,
}: {
    count?: number;
    className?: string;
}) {
    return (
        <div className={clsx("space-y-4", className)}>
            {Array.from({ length: count }).map((_, i) => (
                <SkeletonCard key={i} />
            ))}
        </div>
    );
}

export function PageLoader() {
    return (
        <div className="flex items-center justify-center min-h-[400px]">
            <div className="flex flex-col items-center gap-4">
                <div className="relative">
                    <div className="w-12 h-12 border-4 border-ink/10 rounded-full" />
                    <div className="absolute top-0 left-0 w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
                <p className="text-sm text-muted">Loading...</p>
            </div>
        </div>
    );
}
