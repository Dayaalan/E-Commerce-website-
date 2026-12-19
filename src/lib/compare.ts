import type { ProductSummary } from "@/lib/catalog/types";
import { formatINR } from "@/lib/money";

export interface CompareRow {
  label: string;
  values: string[];
  differs: boolean;
}

/** Builds side-by-side rows: key facts first, then the union of spec keys in first-seen order. */
export function buildCompareRows(products: ProductSummary[]): CompareRow[] {
  const dash = "—";
  const fixed: [string, (p: ProductSummary) => string][] = [
    ["Price", (p) => formatINR(p.pricePaise)],
    ["Brand", (p) => p.brandName],
    ["Category", (p) => p.categoryName],
    ["Rating", (p) => (p.ratingCount > 0 ? `${p.ratingAvg.toFixed(1)} (${p.ratingCount})` : "No reviews yet")],
    ["Warranty", (p) => `${p.warrantyMonths} months`],
    ["Size (W x H x D)", (p) => (p.widthCm && p.heightCm && p.depthCm ? `${p.widthCm} x ${p.heightCm} x ${p.depthCm} cm` : dash)],
    ["BEE star rating", (p) => (p.energyStars ? `${p.energyStars} star` : dash)],
    ["Material", (p) => p.material ?? dash],
    ["Availability", (p) => (p.totalStock > 0 ? "In stock" : "Out of stock")],
  ];
  const specKeys: string[] = [];
  for (const p of products) for (const k of Object.keys(p.specs)) if (!specKeys.includes(k)) specKeys.push(k);

  const rows: CompareRow[] = [
    ...fixed.map(([label, get]) => ({ label, values: products.map(get) })),
    ...specKeys.map((k) => ({ label: k, values: products.map((p) => p.specs[k] ?? dash) })),
  ]
    .filter((r) => r.values.some((v) => v !== dash))
    .map((r) => ({ ...r, differs: new Set(r.values).size > 1 }));
  return rows;
}
