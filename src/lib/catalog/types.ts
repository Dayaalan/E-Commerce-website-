import type { Department } from "@/config/categories";

/** A product as shown in grids and search results. Money in paise. */
export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  summary: string;
  brandSlug: string;
  brandName: string;
  categorySlug: string;
  categoryName: string;
  department: Department;
  specs: Record<string, string>;
  material: string | null;
  warrantyMonths: number;
  widthCm: number | null;
  heightCm: number | null;
  depthCm: number | null;
  energyStars: number | null;
  ratingAvg: number;
  ratingCount: number;
  isFeatured: boolean;
  isDemo: boolean;
  isLargeItem: boolean;
  has360: boolean;
  createdAt: string;
  defaultSku: string;
  pricePaise: number;
  mrpPaise: number | null;
  minPricePaise: number;
  totalStock: number;
  variantCount: number;
  imageUrl: string | null;
  imageAlt: string | null;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  pricePaise: number;
  mrpPaise: number | null;
  stock: number;
  isDefault: boolean;
  storeStock: { storeSlug: string; storeName: string; quantity: number }[];
}

export interface ProductImage {
  url: string;
  alt: string;
  width: number;
  height: number;
}

export interface ProductDetail extends Omit<ProductSummary, "defaultSku" | "pricePaise" | "mrpPaise" | "minPricePaise" | "totalStock" | "variantCount" | "imageUrl" | "imageAlt"> {
  description: string;
  highlights: string[];
  weightKg: number | null;
  powerWatts: number | null;
  annualKwh: number | null;
  gstRate: number;
  hsnCode: string;
  variants: ProductVariant[];
  images: ProductImage[];
}

export const sortOptions = [
  { value: "featured", label: "Featured" },
  { value: "relevance", label: "Best match" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Customer rating" },
  { value: "newest", label: "Newest" },
] as const;

export type SortOption = (typeof sortOptions)[number]["value"];

/** Normalised browse request. Prices in paise. */
export interface BrowseQuery {
  category?: string;
  department?: Department;
  q?: string;
  brands: string[];
  materials: string[];
  specs: Record<string, string[]>;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  maxWidth?: number;
  inStock: boolean;
  sort: SortOption;
  page: number;
  pageSize: number;
}

export interface BrowseResult {
  items: ProductSummary[];
  total: number;
  page: number;
  pageCount: number;
}

export interface FacetOption {
  value: string;
  label: string;
  count: number;
}

export interface Facets {
  brands: FacetOption[];
  materials: FacetOption[];
  specs: { key: string; options: FacetOption[] }[];
  price: { min: number; max: number } | null;
  maxWidth: number | null;
  /** True when any product in scope has verified ratings (rating filter is hidden otherwise). */
  hasRatings: boolean;
}

export interface Review {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  authorName: string;
  createdAt: string;
}

export interface PincodeInfo {
  pincode: string;
  area: string;
  city: string;
  deliveryDays: number;
  largeItemDays: number;
  codAvailable: boolean;
  shippingPaise: number;
}

export interface Suggestion {
  slug: string;
  name: string;
  brandName: string;
  categoryName: string;
  pricePaise: number;
  imageUrl: string | null;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  imageAlt: string;
  href: string;
  ctaLabel: string;
}

/** Everything needed to price and display one cart line. Money in paise. */
export interface VariantInfo {
  variantId: string;
  sku: string;
  variantName: string;
  pricePaise: number;
  mrpPaise: number | null;
  stock: number;
  productId: string;
  productSlug: string;
  productName: string;
  brandName: string;
  categorySlug: string;
  department: Department;
  imageUrl: string | null;
  imageAlt: string | null;
  gstRate: number;
  isLargeItem: boolean;
  variantCount: number;
}
