import { forwardRef, InputHTMLAttributes } from "react";
import { clsx } from "clsx";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ className, label, error, hint, id, ...props }, ref) => {
        const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");

        return (
            <div className="flex flex-col gap-1.5">
                {label && (
                    <label
                        htmlFor={inputId}
                        className="text-sm font-medium text-ink"
                    >
                        {label}
                    </label>
                )}
                <input
                    ref={ref}
                    id={inputId}
                    className={clsx(
                        "w-full px-3 py-2 rounded-lg border bg-white",
                        "text-ink placeholder:text-muted",
                        "transition-all duration-120 ease-out",
                        "focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent",
                        error
                            ? "border-error focus:ring-error"
                            : "border-ink/10 hover:border-ink/20",
                        className,
                    )}
                    aria-invalid={error ? "true" : "false"}
                    aria-describedby={
                        error
                            ? `${inputId}-error`
                            : hint
                              ? `${inputId}-hint`
                              : undefined
                    }
                    {...props}
                />
                {error && (
                    <p
                        id={`${inputId}-error`}
                        className="text-sm text-error"
                        role="alert"
                    >
                        {error}
                    </p>
                )}
                {hint && !error && (
                    <p id={`${inputId}-hint`} className="text-sm text-muted">
                        {hint}
                    </p>
                )}
            </div>
        );
    },
);

Input.displayName = "Input";
