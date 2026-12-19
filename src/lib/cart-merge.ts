import { MAX_QTY_PER_LINE, type CartLine } from "@/lib/validation/cart";

/** Merge rule: per variant keep the larger quantity. Idempotent, so repeat syncs never double items. */
export function mergeCartLines(a: CartLine[], b: CartLine[]): CartLine[] {
  const map = new Map<string, number>();
  for (const l of [...a, ...b]) map.set(l.variantId, Math.min(MAX_QTY_PER_LINE, Math.max(map.get(l.variantId) ?? 0, l.quantity)));
  return [...map].map(([variantId, quantity]) => ({ variantId, quantity }));
}

/** Union of id lists preserving first-seen order. */
export function mergeIds(a: string[], b: string[], max = 100): string[] {
  return [...new Set([...a, ...b])].slice(0, max);
}
