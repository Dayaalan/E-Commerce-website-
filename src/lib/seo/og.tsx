import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Shared Open Graph image size and fonts (Plus Jakarta Sans, OFL; latin-ext carries the ₹ sign). */
export const OG_SIZE = { width: 1200, height: 630 };

const dir = join(process.cwd(), "src/assets/fonts");
const font = (file: string) => readFile(join(dir, file));

export async function ogFonts() {
  const [medium, bold, extraBold, boldExt] = await Promise.all([
    font("plus-jakarta-sans-latin-500-normal.woff"),
    font("plus-jakarta-sans-latin-700-normal.woff"),
    font("plus-jakarta-sans-latin-800-normal.woff"),
    font("plus-jakarta-sans-latin-ext-700-normal.woff"),
  ]);
  return [
    { name: "Jakarta", data: medium, weight: 500 as const, style: "normal" as const },
    { name: "Jakarta", data: bold, weight: 700 as const, style: "normal" as const },
    { name: "Jakarta", data: extraBold, weight: 800 as const, style: "normal" as const },
    { name: "JakartaExt", data: boldExt, weight: 700 as const, style: "normal" as const },
  ];
}

/** Brand colours for OG images (CSS variables are not available to the image renderer). */
export const OG = { ink: "#0F172A", grey: "#64748B", blue: "#2563EB", deep: "#1E3A8A", mist: "#F4F7FB", accent: "#38BDF8" };
