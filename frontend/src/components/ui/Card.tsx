import { HTMLAttributes, forwardRef } from "react";
import { clsx } from "clsx";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
    interactive?: boolean;
    padding?: "none" | "sm" | "md" | "lg";
}

const paddingStyles = {
    none: "",
    sm: "p-3",
    md: "p-4",
    lg: "p-6",
};

export const Card = forwardRef<HTMLDivElement, CardProps>(
    (
        { className, interactive = false, padding = "md", children, ...props },
        ref,
    ) => {
        return (
            <div
                ref={ref}
                className={clsx(
                    "bg-white rounded-xl border border-ink/5 shadow-card",
                    paddingStyles[padding],
                    interactive && "card-interactive cursor-pointer",
                    className,
                )}
                {...props}
            >
                {children}
            </div>
        );
    },
);

Card.displayName = "Card";

// Card subcomponents
export function CardHeader({
    className,
    children,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    return (
        <div className={clsx("mb-4", className)} {...props}>
            {children}
        </div>
    );
}

export function CardTitle({
    className,
    children,
    ...props
}: HTMLAttributes<HTMLHeadingElement>) {
    return (
        <h3
            className={clsx("text-lg font-semibold text-ink", className)}
            {...props}
        >
            {children}
        </h3>
    );
}

export function CardDescription({
    className,
    children,
    ...props
}: HTMLAttributes<HTMLParagraphElement>) {
    return (
        <p className={clsx("text-sm text-muted mt-1", className)} {...props}>
            {children}
        </p>
    );
}

export function CardContent({
    className,
    children,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    return (
        <div className={clsx(className)} {...props}>
            {children}
        </div>
    );
}

export function CardFooter({
    className,
    children,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={clsx("mt-4 pt-4 border-t border-ink/5", className)}
            {...props}
        >
            {children}
        </div>
    );
}
