/**
 * Utility for conditionally joining class names.
 * Filters out falsy values and joins the rest with spaces.
 */
export function cn(...parts: Array<string | false | undefined | null>): string {
    return parts.filter(Boolean).join(" ");
}
