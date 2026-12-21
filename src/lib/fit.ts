/**
 * "Will it fit?": compares a product's real size with the shopper's space and the narrowest doorway on the way in.
 * All sizes in centimetres.
 */
import type { ModelKind } from "@/lib/model3d";

export interface Size3 {
  w: number;
  h: number;
  d: number;
}

/** Air gaps manufacturers ask for (sides, top, back), in cm. */
export function clearanceFor(kind: ModelKind | null): Size3 {
  switch (kind) {
    case "fridge":
      return { w: 5, h: 5, d: 10 };
    case "washer":
      return { w: 2, h: 2, d: 10 };
    case "microwave":
      return { w: 10, h: 20, d: 10 };
    case "ac":
      return { w: 10, h: 15, d: 0 };
    case "tv":
    case "speaker":
      return { w: 0, h: 0, d: 5 };
    default:
      return { w: 0, h: 0, d: 0 };
  }
}

export type FitVerdict = "fits" | "tight" | "too_big";

export interface FitLine {
  axis: "width" | "height" | "depth";
  needed: number;
  available: number;
  spare: number;
  verdict: FitVerdict;
}

export interface FitResult {
  verdict: FitVerdict;
  lines: FitLine[];
  /** null when no doorway was given. */
  doorway: { fits: boolean; needed: number; available: number } | null;
}

const TIGHT_CM = 2;

function line(axis: FitLine["axis"], product: number, clearance: number, available: number): FitLine {
  const needed = Math.round((product + clearance) * 10) / 10;
  const spare = Math.round((available - needed) * 10) / 10;
  const verdict: FitVerdict = available < product ? "too_big" : spare < TIGHT_CM ? "tight" : "fits";
  return { axis, needed, available, spare, verdict };
}

/**
 * A product fits a space when each side plus its clearance fits. It goes through a doorway
 * when its two smallest sides fit the door's width and height (it can be tilted or turned).
 */
export function checkFit(product: Size3, space: Size3, clearance: Size3, door?: { w: number; h: number } | null): FitResult {
  const lines = [line("width", product.w, clearance.w, space.w), line("height", product.h, clearance.h, space.h), line("depth", product.d, clearance.d, space.d)];
  const verdict: FitVerdict = lines.some((l) => l.verdict === "too_big") ? "too_big" : lines.some((l) => l.verdict === "tight") ? "tight" : "fits";
  let doorway: FitResult["doorway"] = null;
  if (door && door.w > 0 && door.h > 0) {
    const [a, b] = [product.w, product.h, product.d].sort((x, y) => x - y);
    const [dw, dh] = [door.w, door.h].sort((x, y) => x - y);
    doorway = { fits: a <= dw && b <= dh, needed: a, available: dw };
  }
  return { verdict: doorway && !doorway.fits ? "too_big" : verdict, lines, doorway };
}
