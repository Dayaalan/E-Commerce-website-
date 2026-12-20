import type { PricePoint } from "@/lib/price-insight";
import type { Review, Banner, BrowseQuery, BrowseResult, Facets, PincodeInfo, ProductDetail, ProductSummary, VariantInfo } from "./types";

/** Scope used for facet counts: category/department/search only, ignoring other filters. */
export type FacetScope = Omit<BrowseQuery, "page" | "pageSize">;

export interface CatalogSource {
  kind: "supabase" | "demo";
  browse(query: BrowseQuery): Promise<BrowseResult>;
  facets(scope: FacetScope, specKeys: readonly string[]): Promise<Facets>;
  product(slug: string): Promise<ProductDetail | null>;
  slugs(): Promise<string[]>;
  pincode(pin: string): Promise<PincodeInfo | null>;
  banners(): Promise<Banner[]>;
  /** Active products by id, in no particular order. */
  summaries(ids: string[]): Promise<ProductSummary[]>;
  /** Variants of active products by variant id. */
  variants(ids: string[]): Promise<VariantInfo[]>;
  /** Published verified-buyer reviews, newest first. */
  reviews(productId: string): Promise<Review[]>;
  /** Recorded prices per variant (oldest first), for the last ~year. */
  priceHistory(variantIds: string[]): Promise<Record<string, PricePoint[]>>;
}
