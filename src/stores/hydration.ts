"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";

/** Flips to true once persisted stores have been read from localStorage (avoids SSR mismatch). */
export const useHydrationFlag = create<{ hydrated: boolean }>(() => ({ hydrated: false }));

export function useHydrated() {
  return useSyncExternalStore(
    useHydrationFlag.subscribe,
    () => useHydrationFlag.getState().hydrated,
    () => false,
  );
}
