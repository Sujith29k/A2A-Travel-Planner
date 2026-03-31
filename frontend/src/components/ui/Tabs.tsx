import {
    createContext,
    useContext,
    useState,
    ReactNode,
    HTMLAttributes,
} from "react";
import { clsx } from "clsx";

interface TabsContextValue {
    activeTab: string;
    setActiveTab: (value: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext() {
    const context = useContext(TabsContext);
    if (!context) {
        throw new Error("Tabs components must be used within a Tabs provider");
    }
    return context;
}

interface TabsProps {
    defaultValue: string;
    value?: string;
    onValueChange?: (value: string) => void;
    children: ReactNode;
    className?: string;
}

export function Tabs({
    defaultValue,
    value,
    onValueChange,
    children,
    className,
}: TabsProps) {
    const [internalValue, setInternalValue] = useState(defaultValue);
    const activeTab = value ?? internalValue;

    const setActiveTab = (newValue: string) => {
        if (!value) {
            setInternalValue(newValue);
        }
        onValueChange?.(newValue);
    };

    return (
        <TabsContext.Provider value={{ activeTab, setActiveTab }}>
            <div className={className}>{children}</div>
        </TabsContext.Provider>
    );
}

type TabsListProps = HTMLAttributes<HTMLDivElement>;

export function TabsList({ className, children, ...props }: TabsListProps) {
    return (
        <div
            role="tablist"
            className={clsx(
                "inline-flex items-center p-1 bg-ink/5 rounded-lg",
                className,
            )}
            {...props}
        >
            {children}
        </div>
    );
}

interface TabsTriggerProps extends HTMLAttributes<HTMLButtonElement> {
    value: string;
    disabled?: boolean;
}

export function TabsTrigger({
    value,
    disabled,
    className,
    children,
    ...props
}: TabsTriggerProps) {
    const { activeTab, setActiveTab } = useTabsContext();
    const isActive = activeTab === value;

    return (
        <button
            role="tab"
            aria-selected={isActive}
            aria-controls={`panel-${value}`}
            tabIndex={isActive ? 0 : -1}
            disabled={disabled}
            className={clsx(
                "px-4 py-2 text-sm font-medium rounded-md",
                "transition-all duration-120 ease-out",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                isActive
                    ? "bg-white text-ink shadow-sm"
                    : "text-muted hover:text-ink hover:bg-white/50",
                disabled && "opacity-50 cursor-not-allowed",
                className,
            )}
            onClick={() => setActiveTab(value)}
            {...props}
        >
            {children}
        </button>
    );
}

interface TabsContentProps extends HTMLAttributes<HTMLDivElement> {
    value: string;
}

export function TabsContent({
    value,
    className,
    children,
    ...props
}: TabsContentProps) {
    const { activeTab } = useTabsContext();

    if (activeTab !== value) {
        return null;
    }

    return (
        <div
            role="tabpanel"
            id={`panel-${value}`}
            aria-labelledby={`tab-${value}`}
            tabIndex={0}
            className={clsx("animate-fade-in", className)}
            {...props}
        >
            {children}
        </div>
    );
}
