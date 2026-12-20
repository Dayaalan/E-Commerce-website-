"use client";

import { useId, useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Ruler } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { checkFit, clearanceFor, type FitVerdict } from "@/lib/fit";
import type { ModelKind } from "@/lib/model3d";
import { cn } from "@/lib/utils";

const VERDICT: Record<FitVerdict, { label: string; tone: string; Icon: typeof CheckCircle2 }> = {
  fits: { label: "It fits", tone: "text-success", Icon: CheckCircle2 },
  tight: { label: "It fits, but it's tight", tone: "text-warning", Icon: AlertTriangle },
  too_big: { label: "It won't fit", tone: "text-danger", Icon: XCircle },
};

const num = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** "Will it fit?" for a product with known dimensions (cm). */
export function FitChecker({ size, kind }: { size: { w: number; h: number; d: number }; kind: ModelKind | null }) {
  const id = useId();
  const [space, setSpace] = useState({ w: "", h: "", d: "" });
  const [door, setDoor] = useState({ w: "", h: "" });
  const clearance = clearanceFor(kind);
  const ready = num(space.w) && num(space.h) && num(space.d);
  const result = ready ? checkFit(size, { w: num(space.w), h: num(space.h), d: num(space.d) }, clearance, num(door.w) && num(door.h) ? { w: num(door.w), h: num(door.h) } : null) : null;
  const v = result ? VERDICT[result.verdict] : null;
  const gap = clearance.w || clearance.h || clearance.d;

  const input = (key: "w" | "h" | "d", label: string) => (
    <Field id={`${id}-${key}`} label={label}>
      <Input inputMode="decimal" value={space[key]} onChange={(e) => setSpace((s) => ({ ...s, [key]: e.target.value }))} placeholder="cm" />
    </Field>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        This product is <strong className="font-semibold text-ink tabular">{size.w} × {size.h} × {size.d} cm</strong> (W × H × D).
        {gap ? ` Leave ${[clearance.w && `${clearance.w} cm at the sides`, clearance.h && `${clearance.h} cm on top`, clearance.d && `${clearance.d} cm behind`].filter(Boolean).join(", ")} for air.` : ""}
      </p>
      <fieldset className="grid grid-cols-3 gap-3">
        <legend className="mb-2 text-sm font-semibold text-ink">Your space</legend>
        {input("w", "Width")}
        {input("h", "Height")}
        {input("d", "Depth")}
      </fieldset>
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 text-sm font-semibold text-ink">Narrowest door on the way (optional)</legend>
        <Field id={`${id}-dw`} label="Door width">
          <Input inputMode="decimal" value={door.w} onChange={(e) => setDoor((s) => ({ ...s, w: e.target.value }))} placeholder="cm" />
        </Field>
        <Field id={`${id}-dh`} label="Door height">
          <Input inputMode="decimal" value={door.h} onChange={(e) => setDoor((s) => ({ ...s, h: e.target.value }))} placeholder="cm" />
        </Field>
      </fieldset>
      <div aria-live="polite" className="min-h-6">
        {result && v ? (
          <div className="space-y-2 rounded-xl bg-mist p-4">
            <p className={cn("flex items-center gap-2 font-semibold", v.tone)}>
              <v.Icon className="size-5" aria-hidden="true" /> {v.label}
            </p>
            <ul className="space-y-1 text-sm text-ink">
              {result.lines.map((l) => (
                <li key={l.axis} className="tabular">
                  <span className="capitalize">{l.axis}</span>: needs {l.needed} cm, you have {l.available} cm{" "}
                  <span className={cn(l.verdict === "too_big" ? "text-danger" : l.verdict === "tight" ? "text-warning" : "text-success")}>
                    ({l.spare >= 0 ? `${l.spare} cm spare` : `${-l.spare} cm short`})
                  </span>
                </li>
              ))}
              {result.doorway && (
                <li className={result.doorway.fits ? "text-success" : "text-danger"}>
                  {result.doorway.fits
                    ? `Goes through a ${result.doorway.available} cm door (turned on its side if needed).`
                    : `Needs a door at least ${result.doorway.needed} cm wide. Call us: we can check your route before delivery.`}
                </li>
              )}
            </ul>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Ruler className="size-4" aria-hidden="true" /> Enter your space in centimetres.
          </p>
        )}
      </div>
    </div>
  );
}
