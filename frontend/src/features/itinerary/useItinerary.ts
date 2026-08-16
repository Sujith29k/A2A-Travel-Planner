import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type ItineraryItemType = "flight" | "hotel" | "car";

export interface ItineraryItem {
    id: string;
    type: ItineraryItemType;
    title: string;
    subtitle: string;
    price: number;
    details: Record<string, string | number>;
}

interface ItineraryState {
    items: ItineraryItem[];
    addItem: (item: ItineraryItem) => void;
    removeItem: (id: string) => void;
    clearItems: () => void;
    getTotal: () => number;
}

export const useItineraryStore = create<ItineraryState>()(
    persist(
        (set, get) => ({
            items: [],

            addItem: (item) => {
                set((state) => {
                    if (state.items.some((i) => i.id === item.id)) {
                        return state;
                    }
                    // One flight, one hotel, one car — adding replaces the same type
                    const withoutSameType = state.items.filter(
                        (existing) => existing.type !== item.type,
                    );
                    return { items: [...withoutSameType, item] };
                });
            },

            removeItem: (id) => {
                set((state) => ({
                    items: state.items.filter((item) => item.id !== id),
                }));
            },

            clearItems: () => {
                set({ items: [] });
            },

            getTotal: () => {
                return get().items.reduce((sum, item) => sum + item.price, 0);
            },
        }),
        {
            name: "itinerary-storage",
            storage: createJSONStorage(() => sessionStorage),
        },
    ),
);
