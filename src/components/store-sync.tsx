"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/stores/cart";
import { useCompare, useRecent, useWishlist } from "@/stores/lists";
import { usePlanner } from "@/stores/planner";
import { useHydrationFlag } from "@/stores/hydration";
import { saveCart, syncCartOnLogin } from "@/lib/actions/cart";
import { saveWishlist, syncWishlistOnLogin } from "@/lib/actions/wishlist";
import { getPublicSupabaseEnv } from "@/lib/env";

/**
 * Mounted once in the root layout. Restores persisted stores, merges the guest cart and
 * wishlist into the account on sign-in, mirrors later changes to the server, and clears
 * them on sign-out.
 */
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
      const [c, w] = await Promise.all([
        syncCartOnLogin(cart.lines, cart.syncedUserId === id ? "server" : "merge"),
        syncWishlistOnLogin(wish.ids, wish.syncedUserId === id ? "server" : "merge"),
      ]);
      applyingServer.current = true;
      if (c) useCart.getState().replace(c.lines, c.userId);
      if (w) useWishlist.getState().replace(w.ids, w.userId);
      applyingServer.current = false;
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
      cartTimer = setTimeout(() => void saveCart(useCart.getState().lines), 600);
    });
    const unsubWish = useWishlist.subscribe((s, prev) => {
      if (applyingServer.current || !userId.current || s.ids === prev.ids) return;
      clearTimeout(wishTimer);
      wishTimer = setTimeout(() => void saveWishlist(useWishlist.getState().ids), 600);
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
