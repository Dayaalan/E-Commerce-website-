"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/stores/cart";
import { useCompare, useRecent, useWishlist } from "@/stores/lists";
import { usePlanner } from "@/stores/planner";
import { useHydrationFlag } from "@/stores/hydration";
import { postJson } from "@/lib/api-client";
import type { CartLine } from "@/lib/validation/cart";
import { getPublicSupabaseEnv } from "@/lib/env";

/**
 * Mounted once in the root layout. Restores persisted stores, merges the guest cart and
 * wishlist into the account on sign-in, mirrors later changes to the server, and clears
 * them on sign-out.
 */
const SYNCED_KEY = "account-synced";
const save = (body: { cart?: CartLine[]; wishlist?: string[] }) => postJson("/api/me/save", body, { keepalive: true }).catch(() => undefined);

export function StoreSync() {
  const userId = useRef<string | null>(null);
  const applyingServer = useRef(false);

  useEffect(() => {
    Promise.all([
      useCart.persist.rehydrate(),
      useWishlist.persist.rehydrate(),
      useCompare.persist.rehydrate(),
      useRecent.persist.rehydrate(),
      usePlanner.persist.rehydrate(),
    ]).then(() => useHydrationFlag.setState({ hydrated: true }));

    if (!getPublicSupabaseEnv()) return;

    const onUser = async (id: string) => {
      if (userId.current === id) return;
      userId.current = id;
      await useCart.persist.rehydrate();
      await useWishlist.persist.rehydrate();
      const cart = useCart.getState();
      const wish = useWishlist.getState();
      const inSync = cart.syncedUserId === id && wish.syncedUserId === id;
      // This device already mirrors the account: load the account copy once per tab, not on every page.
      if (inSync && sessionStorage.getItem(SYNCED_KEY) === id) return;
      const res = await postJson<{ user: string | null; cart: CartLine[]; wishlist: string[] }>("/api/me/sync", {
        cart: cart.lines,
        cartMode: cart.syncedUserId === id ? "server" : "merge",
        wishlist: wish.ids,
        wishMode: wish.syncedUserId === id ? "server" : "merge",
      }).catch(() => null);
      if (!res?.user) return;
      applyingServer.current = true;
      useCart.getState().replace(res.cart, res.user);
      useWishlist.getState().replace(res.wishlist, res.user);
      applyingServer.current = false;
      sessionStorage.setItem(SYNCED_KEY, res.user);
    };

    // The Supabase browser client (~65 KB) loads after the page is interactive, not with it.
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    void import("@/lib/supabase/client").then(({ createClient }) => {
      if (cancelled) return;
      const { data: sub } = createClient().auth.onAuthStateChange((event, session) => {
        if (session?.user) {
          // Defer: Supabase recommends not awaiting other calls inside this callback.
          setTimeout(() => void onUser(session.user.id), 0);
        } else if (event === "SIGNED_OUT") {
          userId.current = null;
          sessionStorage.removeItem(SYNCED_KEY);
          useCart.getState().clear();
          useWishlist.getState().clear();
        }
      });
      unsubscribe = () => sub.subscription.unsubscribe();
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  // Mirror local changes to the account (debounced) while signed in.
  useEffect(() => {
    let cartTimer: ReturnType<typeof setTimeout> | undefined;
    let wishTimer: ReturnType<typeof setTimeout> | undefined;
    const unsubCart = useCart.subscribe((s, prev) => {
      if (applyingServer.current || !userId.current || s.lines === prev.lines) return;
      clearTimeout(cartTimer);
      cartTimer = setTimeout(() => void save({ cart: useCart.getState().lines }), 600);
    });
    const unsubWish = useWishlist.subscribe((s, prev) => {
      if (applyingServer.current || !userId.current || s.ids === prev.ids) return;
      clearTimeout(wishTimer);
      wishTimer = setTimeout(() => void save({ wishlist: useWishlist.getState().ids }), 600);
    });
    return () => {
      unsubCart();
      unsubWish();
      clearTimeout(cartTimer);
      clearTimeout(wishTimer);
    };
  }, []);

  return null;
}
