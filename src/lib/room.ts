/** Room planner geometry (top-down, centimetres, origin at the room's top-left corner). */

export interface PlacedItem {
  key: string;
  productId: string;
  name: string;
  /** Footprint before rotation. */
  w: number;
  d: number;
  x: number;
  y: number;
  rotated: boolean;
}

export const footprint = (i: PlacedItem) => (i.rotated ? { w: i.d, d: i.w } : { w: i.w, d: i.d });

export function outOfRoom(i: PlacedItem, room: { w: number; d: number }): boolean {
  const f = footprint(i);
  return i.x < 0 || i.y < 0 || i.x + f.w > room.w || i.y + f.d > room.d;
}

export function overlaps(a: PlacedItem, b: PlacedItem): boolean {
  const fa = footprint(a);
  const fb = footprint(b);
  return a.x < b.x + fb.w && b.x < a.x + fa.w && a.y < b.y + fb.d && b.y < a.y + fa.d;
}

/** Keys of items that clash with another item or stick out of the room. */
export function problems(items: PlacedItem[], room: { w: number; d: number }): Set<string> {
  const bad = new Set<string>();
  items.forEach((a, i) => {
    if (outOfRoom(a, room)) bad.add(a.key);
    for (let j = i + 1; j < items.length; j++) {
      if (overlaps(a, items[j]!)) {
        bad.add(a.key);
        bad.add(items[j]!.key);
      }
    }
  });
  return bad;
}

/** Share of the floor left free, 0..1 (overlaps counted once per item, good enough for a hint). */
export function freeFloorShare(items: PlacedItem[], room: { w: number; d: number }): number {
  const area = room.w * room.d;
  if (area <= 0) return 0;
  const used = items.reduce((sum, i) => {
    const f = footprint(i);
    return sum + f.w * f.d;
  }, 0);
  return Math.max(0, 1 - used / area);
}

/** Keeps an item inside the room after a move or rotation. */
export function clampToRoom(i: PlacedItem, room: { w: number; d: number }): PlacedItem {
  const f = footprint(i);
  return { ...i, x: Math.min(Math.max(0, i.x), Math.max(0, room.w - f.w)), y: Math.min(Math.max(0, i.y), Math.max(0, room.d - f.d)) };
}

/** Categories that stand on the floor, so they belong in the room planner. */
export const FLOOR_CATEGORIES = new Set(["sofas", "beds-and-mattresses", "dining", "storage", "office-furniture", "refrigerators", "washing-machines", "water-purifiers", "fans-and-coolers"]);

export const isPlannable = (p: { categorySlug: string; widthCm: number | null; depthCm: number | null }) =>
  FLOOR_CATEGORIES.has(p.categorySlug) && !!p.widthCm && !!p.depthCm && p.widthCm >= 20 && p.depthCm >= 20;
