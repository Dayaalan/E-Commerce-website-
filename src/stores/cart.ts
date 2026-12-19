"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { MAX_CART_LINES, MAX_QTY_PER_LINE, type CartLine } from "@/lib/validation/cart";

/**
 * Cart lines only (variant id + quantity). Prices are never stored or trusted on the client;
 * the server prices the cart from these ids. Guests keep it in localStorage; signed-in users
 * are mirrored to their account by <StoreSync />.
 */
interface CartState {
  lines: CartLine[];
  /** Account this device's cart was last synced with (null = guest cart). */
  syncedUserId: string | null;
  /** Coupon code the shopper applied (validated on the server every time). */
  coupon: string | null;
  setCoupon: (code: string | null) => void;
  add: (variantId: string, quantity?: number, maxStock?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  replace: (lines: CartLine[], syncedUserId?: string | null) => void;
  clear: () => void;
}

const clamp = (n: number, max = MAX_QTY_PER_LINE) => Math.max(1, Math.min(max, MAX_QTY_PER_LINE, Math.floor(n)));

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      syncedUserId: null,
      coupon: null,
      setCoupon: (coupon) => set({ coupon }),
      add: (variantId, quantity = 1, maxStock = MAX_QTY_PER_LINE) =>
        set((s) => {
          const existing = s.lines.find((l) => l.variantId === variantId);
          if (existing) {
            return { lines: s.lines.map((l) => (l.variantId === variantId ? { ...l, quantity: clamp(l.quantity + quantity, maxStock) } : l)) };
          }
          if (s.lines.length >= MAX_CART_LINES) return s;
          return { lines: [...s.lines, { variantId, quantity: clamp(quantity, maxStock) }] };
        }),
      setQuantity: (variantId, quantity) =>
        set((s) => ({ lines: s.lines.map((l) => (l.variantId === variantId ? { ...l, quantity: clamp(quantity) } : l)) })),
      remove: (variantId) => set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
      replace: (lines, syncedUserId) => set((s) => ({ lines, syncedUserId: syncedUserId === undefined ? s.syncedUserId : syncedUserId })),
      clear: () => set({ lines: [], syncedUserId: null, coupon: null }),
    }),
    { name: "cart-v1", storage: createJSONStorage(() => localStorage), skipHydration: true, version: 1 },
  ),
);

export const cartCount = (s: CartState) => s.lines.reduce((n, l) => n + l.quantity, 0);
