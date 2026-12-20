/**
 * Pure helpers for the procedural 3D product models (no three.js imports here, so they are cheap to use anywhere).
 * Models are built from the product's real width / height / depth, so they are true to size but simplified.
 */

export type ModelKind =
  | "tv"
  | "laptop"
  | "phone"
  | "speaker"
  | "fridge"
  | "washer"
  | "ac"
  | "microwave"
  | "fan"
  | "purifier"
  | "sofa"
  | "bed"
  | "dining"
  | "wardrobe"
  | "chair"
  | "desk";

export interface ModelSize {
  /** Metres. */
  w: number;
  h: number;
  d: number;
}

interface SizedProduct {
  categorySlug: string;
  name: string;
  widthCm: number | null;
  heightCm: number | null;
  depthCm: number | null;
}

const has = (name: string, ...words: string[]) => words.some((w) => name.toLowerCase().includes(w));

/** Which procedural model represents this product, or null when there is no sensible one. */
export function modelKindFor(categorySlug: string, name: string): ModelKind | null {
  switch (categorySlug) {
    case "televisions":
      return "tv";
    case "laptops":
      return "laptop";
    case "smartphones":
      return "phone";
    case "audio":
      return has(name, "headphone", "earbud", "buds") ? null : "speaker";
    case "refrigerators":
      return "fridge";
    case "washing-machines":
      return "washer";
    case "air-conditioners":
      return "ac";
    case "kitchen-appliances":
      return has(name, "mixer", "grinder", "kettle", "toaster", "induction") ? null : "microwave";
    case "fans-and-coolers":
      return has(name, "cooler") ? "purifier" : "fan";
    case "water-purifiers":
      return "purifier";
    case "sofas":
      return "sofa";
    case "beds-and-mattresses":
      return has(name, "mattress") && !has(name, "bed") ? null : "bed";
    case "dining":
      return "dining";
    case "storage":
      return "wardrobe";
    case "office-furniture":
      return has(name, "desk", "table") ? "desk" : "chair";
    default:
      return null;
  }
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Real size in metres, or null when the product has no usable dimensions. */
export function modelSize(p: Pick<SizedProduct, "widthCm" | "heightCm" | "depthCm">): ModelSize | null {
  const { widthCm: w, heightCm: h, depthCm: d } = p;
  if (!w || !h || w <= 0 || h <= 0) return null;
  return { w: clamp(w, 1, 400) / 100, h: clamp(h, 1, 400) / 100, d: clamp(d && d > 0 ? d : Math.min(w, h) * 0.3, 0.5, 400) / 100 };
}

/** True when the product page can show the 3D view. */
export function has3dModel(p: SizedProduct): boolean {
  return modelKindFor(p.categorySlug, p.name) !== null && modelSize(p) !== null;
}

/** "122.8 × 77.4 × 25 cm" (W × H × D), for labels and screen readers. */
export function formatSizeCm(size: ModelSize): string {
  const cm = (m: number) => String(Math.round(m * 1000) / 10);
  return `${cm(size.w)} × ${cm(size.h)} × ${cm(size.d)} cm`;
}
