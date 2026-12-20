/** Pure helpers for admin forms (unit tested). */

/** "Key: Value" lines -> object. Blank lines ignored; later keys win. */
export function parseSpecs(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const i = line.indexOf(":");
    if (i <= 0) continue;
    const key = line.slice(0, i).trim().slice(0, 60);
    const value = line.slice(i + 1).trim().slice(0, 200);
    if (key && value) out[key] = value;
  }
  return out;
}

export const specsToText = (specs: Record<string, unknown>) =>
  Object.entries(specs)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join("\n");

export const linesToList = (text: string, max = 8) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, max);

/** "Voltix 55 QLED!" -> "voltix-55-qled" */
export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/["']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Rupees as typed ("26,990" or "26990.50") -> paise, or null when not a valid amount. */
export function rupeesToPaise(input: string | number): number | null {
  const s = String(input).replace(/[,\s₹]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [r, p = ""] = s.split(".");
  return Number(r) * 100 + Number(p.padEnd(2, "0"));
}

export const paiseToRupees = (paise: number | null | undefined) =>
  paise === null || paise === undefined ? "" : (paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2));

/** Text the search index weights (brand, category, keywords, material, highlights). */
export function buildSearchText(p: { brandName: string; categoryName: string; material?: string | null; highlights: string[]; specs: Record<string, string> }) {
  return [p.brandName, p.categoryName, p.material, ...p.highlights, ...Object.values(p.specs)].filter(Boolean).join(" ").slice(0, 2000);
}
