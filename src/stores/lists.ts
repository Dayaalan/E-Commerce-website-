"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

/** Wishlist (product ids). Mirrored to the account when signed in. */
interface WishlistState {
  ids: string[];
  syncedUserId: string | null;
  toggle: (productId: string) => void;
  remove: (productId: string) => void;
  replace: (ids: string[], syncedUserId?: string | null) => void;
  clear: () => void;
}

export const useWishlist = create<WishlistState>()(
  persist(
    (set) => ({
      ids: [],
      syncedUserId: null,
      toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [id, ...s.ids].slice(0, 50) })),
      remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
      replace: (ids, syncedUserId) => set((s) => ({ ids, syncedUserId: syncedUserId === undefined ? s.syncedUserId : syncedUserId })),
      clear: () => set({ ids: [], syncedUserId: null }),
    }),
    { name: "wishlist-v1", storage: createJSONStorage(() => localStorage), skipHydration: true, version: 1 },
  ),
);

export const MAX_COMPARE = 4;

/** Compare list (product ids + category for a same-category hint). Device only. */
interface CompareState {
  items: { id: string; category: string }[];
  toggle: (id: string, category: string) => "added" | "removed" | "full";
  remove: (id: string) => void;
  clear: () => void;
}

export const useCompare = create<CompareState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (id, category) => {
        const items = get().items;
        if (items.some((i) => i.id === id)) {
          set({ items: items.filter((i) => i.id !== id) });
          return "removed";
        }
        if (items.length >= MAX_COMPARE) return "full";
        set({ items: [...items, { id, category }] });
        return "added";
      },
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clear: () => set({ items: [] }),
    }),
    { name: "compare-v1", storage: createJSONStorage(() => localStorage), skipHydration: true, version: 1 },
  ),
);

/** Recently viewed product ids, newest first. Device only. */
interface RecentState {
  ids: string[];
  record: (id: string) => void;
}

export const useRecent = create<RecentState>()(
  persist(
    (set) => ({
      ids: [],
      record: (id) => set((s) => ({ ids: [id, ...s.ids.filter((x) => x !== id)].slice(0, 12) })),
    }),
    { name: "recent-v1", storage: createJSONStorage(() => localStorage), skipHydration: true, version: 1 },
  ),
);
