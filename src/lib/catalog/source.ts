import type { Banner, BrowseQuery, BrowseResult, Facets, PincodeInfo, ProductDetail } from "./types";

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
}
