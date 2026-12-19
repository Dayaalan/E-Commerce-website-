"use server";

import { getSummaries } from "@/lib/catalog";
import type { ProductSummary } from "@/lib/catalog/types";
import { idListSchema } from "@/lib/validation/cart";

/** Product cards for ids held on the client (wishlist, compare, recently viewed). */
export async function getProductSummaries(rawIds: unknown): Promise<ProductSummary[]> {
  const parsed = idListSchema.safeParse(rawIds);
  if (!parsed.success || parsed.data.length === 0) return [];
  return getSummaries(parsed.data);
}
