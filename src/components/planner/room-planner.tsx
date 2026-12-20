"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Plus, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR } from "@/lib/money";
import { footprint, freeFloorShare, problems } from "@/lib/room";
import { useHydrated } from "@/stores/hydration";
import { MAX_PLANNER_ITEMS, usePlanner } from "@/stores/planner";
import { cn } from "@/lib/utils";

export interface PlannerProduct {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  w: number;
  d: number;
  pricePaise: number;
}

const SNAP = 5;
const snap = (v: number) => Math.round(v / SNAP) * SNAP;

export function RoomPlanner({ products, addSlug }: { products: PlannerProduct[]; addSlug?: string }) {
  const hydrated = useHydrated();
  const { room, items, setRoom, add, update, remove, clear } = usePlanner();
  const [selected, setSelected] = useState<string | null>(null);
  const [pick, setPick] = useState(products[0]?.id ?? "");
  const [roomInput, setRoomInput] = useState<{ w: string; d: string } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ key: string; dx: number; dy: number } | null>(null);
  const addedFromLink = useRef(false);
  const id = useId();
  const gridId = `grid${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const bad = useMemo(() => problems(items, room), [items, room]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const total = items.reduce((s, i) => s + (byId.get(i.productId)?.pricePaise ?? 0), 0);

  // "Plan it in your room" link from a product page adds that product once.
  useEffect(() => {
    if (!hydrated || !addSlug || addedFromLink.current) return;
    addedFromLink.current = true;
    const p = products.find((x) => x.slug === addSlug);
    if (p && !usePlanner.getState().items.some((i) => i.productId === p.id)) {
      add({ productId: p.id, name: p.name, w: p.w, d: p.d });
    }
  }, [hydrated, addSlug, products, add]);

  if (!hydrated) return <Skeleton className="mt-8 h-[32rem]" />;

  const toRoom = (e: React.PointerEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: pt.x, y: pt.y };
  };

  const onKey = (e: React.KeyboardEvent, key: string, x: number, y: number, rotated: boolean) => {
    const step = e.shiftKey ? 25 : SNAP;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      update(key, { x: x + moves[e.key]![0], y: y + moves[e.key]![1] });
    } else if (e.key === "r" || e.key === "R") {
      update(key, { rotated: !rotated });
    } else if (e.key === "Delete" || e.key === "Backspace") {
      remove(key);
      setSelected(null);
    }
  };

  const roomVals = roomInput ?? { w: String(room.w), d: String(room.d) };
  const applyRoom = (next: { w: string; d: string }) => {
    setRoomInput(next);
    const w = Number(next.w);
    const d = Number(next.d);
    if (w >= 100 && w <= 2000 && d >= 100 && d <= 2000) setRoom({ w, d });
  };
  const sel = items.find((i) => i.key === selected);
  const free = Math.round(freeFloorShare(items, room) * 100);

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="space-y-6">
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-2 text-sm font-semibold text-ink">Room size (cm)</legend>
          <Field id={`${id}-w`} label="Width">
            <Input type="number" min={100} max={2000} value={roomVals.w} onChange={(e) => applyRoom({ ...roomVals, w: e.target.value })} />
          </Field>
          <Field id={`${id}-d`} label="Length">
            <Input type="number" min={100} max={2000} value={roomVals.d} onChange={(e) => applyRoom({ ...roomVals, d: e.target.value })} />
          </Field>
        </fieldset>

        <div className="space-y-2">
          <label htmlFor={`${id}-pick`} className="text-sm font-semibold text-ink">Add a product</label>
          <select id={`${id}-pick`} value={pick} onChange={(e) => setPick(e.target.value)} className="h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm">
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.w} × {p.d} cm)
              </option>
            ))}
          </select>
          <Button
            className="w-full"
            disabled={!pick || items.length >= MAX_PLANNER_ITEMS}
            onClick={() => {
              const p = byId.get(pick);
              if (p) setSelected(add({ productId: p.id, name: p.name, w: p.w, d: p.d }) || null);
            }}
          >
            <Plus /> Add to room
          </Button>
        </div>

        {sel && (
          <div className="space-y-2 rounded-xl border p-4">
            <p className="text-sm font-semibold text-ink">{sel.name}</p>
            <p className="text-xs text-muted tabular">
              {footprint(sel).w} × {footprint(sel).d} cm floor space
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => update(sel.key, { rotated: !sel.rotated })}>
                <RotateCw /> Turn
              </Button>
              <Button size="sm" variant="secondary" onClick={() => (remove(sel.key), setSelected(null))}>
                <Trash2 /> Remove
              </Button>
              <Button size="sm" variant="link" asChild>
                <Link href={`/p/${byId.get(sel.productId)?.slug ?? ""}`}>View</Link>
              </Button>
            </div>
          </div>
        )}

        <div aria-live="polite" className="space-y-2 text-sm">
          <p className="text-ink">
            {items.length} item{items.length === 1 ? "" : "s"}, {free}% of the floor free.
            {total > 0 && <> Together {formatINR(total)}.</>}
          </p>
          {bad.size > 0 && (
            <p className="flex items-start gap-2 text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {bad.size} item{bad.size === 1 ? " overlaps something or sticks" : "s overlap or stick"} out of the room.
            </p>
          )}
          {items.length > 0 && (
            <button type="button" className="text-sm text-muted underline-offset-4 hover:text-primary hover:underline" onClick={() => (clear(), setSelected(null))}>
              Clear the room
            </button>
          )}
        </div>
        <p className="text-xs text-muted">Drag items to move them. With the keyboard: Tab to an item, arrows move it (Shift for bigger steps), R turns it, Delete removes it.</p>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-mist p-3 sm:p-5">
        <svg
          ref={svg}
          viewBox={`-10 -10 ${room.w + 20} ${room.d + 20}`}
          className="h-auto max-h-[70vh] w-full touch-none select-none"
          role="group"
          aria-label={`Room plan, ${room.w} by ${room.d} cm`}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const p = toRoom(e);
            update(drag.current.key, { x: snap(p.x - drag.current.dx), y: snap(p.y - drag.current.dy) });
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <defs>
            <pattern id={gridId} width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M50 0H0V50" fill="none" className="stroke-border" strokeWidth="1" />
            </pattern>
          </defs>
          <rect x={0} y={0} width={room.w} height={room.d} className="fill-surface stroke-ink" strokeWidth={4} />
          <rect x={0} y={0} width={room.w} height={room.d} fill={`url(#${gridId})`} />
          <text x={room.w / 2} y={-2} textAnchor="middle" className="fill-muted text-[10px]">{room.w} cm</text>
          {items.map((i) => {
            const f = footprint(i);
            const isBad = bad.has(i.key);
            const isSel = i.key === selected;
            return (
              <g
                key={i.key}
                tabIndex={0}
                role="button"
                aria-label={`${i.name}, ${f.w} by ${f.d} cm, ${i.x} cm from the left, ${i.y} cm from the top${isBad ? ", overlapping or outside the room" : ""}`}
                aria-pressed={isSel}
                className="cursor-grab outline-none focus-visible:[&>rect]:stroke-[6]"
                onFocus={() => setSelected(i.key)}
                onKeyDown={(e) => onKey(e, i.key, i.x, i.y, i.rotated)}
                onPointerDown={(e) => {
                  (e.currentTarget.ownerSVGElement ?? e.currentTarget).setPointerCapture?.(e.pointerId);
                  const p = toRoom(e);
                  drag.current = { key: i.key, dx: p.x - i.x, dy: p.y - i.y };
                  setSelected(i.key);
                }}
              >
                <rect
                  x={i.x}
                  y={i.y}
                  width={f.w}
                  height={f.d}
                  rx={4}
                  className={cn(isBad ? "fill-danger/15 stroke-danger" : isSel ? "fill-primary/20 stroke-primary" : "fill-primary/10 stroke-primary-deep")}
                  strokeWidth={isSel ? 4 : 2}
                />
                <text x={i.x + f.w / 2} y={i.y + f.d / 2} textAnchor="middle" dominantBaseline="middle" className="pointer-events-none fill-ink text-[11px] font-semibold">
                  {i.name.length > Math.floor(f.w / 6) ? `${i.name.slice(0, Math.max(3, Math.floor(f.w / 6) - 1))}…` : i.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
