"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { clampToRoom, type PlacedItem } from "@/lib/room";

/** Room planner layout. Device only. */
interface PlannerState {
  room: { w: number; d: number };
  items: PlacedItem[];
  setRoom: (room: { w: number; d: number }) => void;
  add: (item: Omit<PlacedItem, "key" | "x" | "y" | "rotated">) => string;
  update: (key: string, patch: Partial<PlacedItem>) => void;
  remove: (key: string) => void;
  clear: () => void;
}

export const MAX_PLANNER_ITEMS = 30;

export const usePlanner = create<PlannerState>()(
  persist(
    (set, get) => ({
      room: { w: 400, d: 350 },
      items: [],
      setRoom: (room) => set((s) => ({ room, items: s.items.map((i) => clampToRoom(i, room)) })),
      add: (item) => {
        const key = `${item.productId}-${Date.now().toString(36)}`;
        if (get().items.length >= MAX_PLANNER_ITEMS) return "";
        set((s) => ({ items: [...s.items, clampToRoom({ ...item, key, x: 10, y: 10, rotated: false }, s.room)] }));
        return key;
      },
      update: (key, patch) => set((s) => ({ items: s.items.map((i) => (i.key === key ? clampToRoom({ ...i, ...patch }, s.room) : i)) })),
      remove: (key) => set((s) => ({ items: s.items.filter((i) => i.key !== key) })),
      clear: () => set({ items: [] }),
    }),
    { name: "room-planner-v1", storage: createJSONStorage(() => localStorage), skipHydration: true, version: 1 },
  ),
);
