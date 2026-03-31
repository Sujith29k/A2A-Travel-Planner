import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./index.html",
        "./src/**/*.{ts,tsx,js,jsx}",
        "./app/**/*.{ts,tsx,js,jsx}",
        "./components/**/*.{ts,tsx,js,jsx}",
    ],
    theme: {
        container: {
            center: true,
            padding: "1rem",
            screens: { "2xl": "1280px" },
        },
        extend: {
            colors: {
                ink: "#0B0D0E",
                paper: "#F7F8F8",
                muted: "#9CA3AF",
                primary: {
                    DEFAULT: "#5B8CFF",
                    50: "#EEF4FF",
                    100: "#DCE8FF",
                    200: "#B9D1FF",
                    300: "#96BBFF",
                    400: "#73A4FF",
                    500: "#5B8CFF",
                    600: "#3B6FE6",
                    700: "#2B55B4",
                    800: "#1E3E85",
                    900: "#132958",
                },
                teal: "#14B8A6",
                warn: "#F59E0B",
                error: "#EF4444",
                line: "rgba(11,13,14,0.08)",
                glass: "rgba(255,255,255,0.6)",
            },
            fontFamily: {
                sans: [
                    "Inter",
                    "system-ui",
                    "Segoe UI",
                    "Helvetica",
                    "Arial",
                    "sans-serif",
                ],
                serif: ["Newsreader", "Georgia", "Cambria", "serif"],
            },
            borderRadius: {
                xs: "6px",
                sm: "8px",
                md: "12px",
                lg: "16px",
                xl: "20px",
                pill: "9999px",
            },
            boxShadow: {
                sm: "0 1px 2px rgba(11,13,14,0.06)",
                md: "0 6px 16px rgba(11,13,14,0.08)",
                lg: "0 12px 28px rgba(11,13,14,0.10)",
                glow: "0 0 0 3px rgba(91,140,255,0.25)",
            },
            transitionTimingFunction: {
                calm: "cubic-bezier(.2,.8,.2,1)",
            },
            transitionDuration: {
                fast: "120ms",
                normal: "160ms",
                slow: "240ms",
            },
            keyframes: {
                pop: {
                    "0%": { transform: "scale(.98)", opacity: "0.8" },
                    "100%": { transform: "scale(1)", opacity: "1" },
                },
                shimmer: {
                    "0%": { backgroundPosition: "-468px 0" },
                    "100%": { backgroundPosition: "468px 0" },
                },
                fadeUp: {
                    "0%": { opacity: "0", transform: "translateY(6px)" },
                    "100%": { opacity: "1", transform: "translateY(0)" },
                },
            },
            animation: {
                pop: "pop var(--dur,160ms) var(--ease, cubic-bezier(.2,.8,.2,1))",
                shimmer: "shimmer 1.25s linear infinite",
                fadeUp: "fadeUp 220ms cubic-bezier(.2,.8,.2,1)",
            },
            backgroundImage: {
                glass: "linear-gradient(180deg, rgba(255,255,255,0.8), rgba(255,255,255,0.65))",
            },
            ringColor: { primary: "#5B8CFF" },
            opacity: { "2": "0.02", "3": "0.03", "6": "0.06" },
            zIndex: { dock: "40", toast: "50", modal: "60" },
        },
    },
    plugins: [
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require("@tailwindcss/typography"),
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require("@tailwindcss/forms"),
    ],
};
export default config;
