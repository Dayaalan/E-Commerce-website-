"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { Box, Images } from "lucide-react";
import type { ProductImage } from "@/lib/catalog/types";
import { formatSizeCm, type ModelKind, type ModelSize } from "@/lib/model3d";
import { supportsWebGL } from "@/components/three/webgl";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// three.js only downloads when the shopper opens the 3D view.
const ProductViewer = dynamic(() => import("@/components/three/product-viewer"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

const noop = () => () => {};

export function Gallery({ images, name, model }: { images: ProductImage[]; name: string; model?: { kind: ModelKind; size: ModelSize } | null }) {
  const [active, setActive] = useState(0);
  const [mode, setMode] = useState<"photos" | "3d">("photos");
  const webgl = useSyncExternalStore(noop, supportsWebGL, () => true);
  const current = images[active] ?? images[0];
  const show3d = mode === "3d" && model;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl border bg-mist">
        {show3d ? (
          webgl ? (
            <ProductViewer kind={model.kind} size={model.size} name={name} />
          ) : (
            <p className="flex size-full items-center justify-center p-8 text-center text-muted">
              Your browser can&apos;t show 3D here. Size: {formatSizeCm(model.size)} (W × H × D).
            </p>
          )
        ) : current ? (
          <Image src={current.url} alt={current.alt} fill preload loading="eager" sizes="(min-width: 1024px) 50vw, 100vw" className="object-contain p-6 sm:p-10" />
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!show3d && images.length > 1 ? (
          <ul className="flex gap-2" aria-label={`${name} images`}>
            {images.map((img, i) => (
              <li key={img.url}>
                <button
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Show image ${i + 1} of ${images.length}`}
                  aria-pressed={i === active}
                  className={cn("relative size-16 overflow-hidden rounded-lg border-2 bg-mist", i === active ? "border-primary" : "border-transparent hover:border-border-strong")}
                >
                  <Image src={img.url} alt="" fill sizes="64px" className="object-contain p-1" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <span />
        )}
        {model && (
          <div role="group" aria-label="Product view" className="inline-flex rounded-full border bg-surface p-1">
            {(
              [
                ["photos", "Photos", Images],
                ["3d", "3D view", Box],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
                  mode === value ? "bg-primary text-primary-foreground" : "text-ink hover:text-primary",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {show3d && (
        <p className="text-xs text-muted">
          Simplified model built from the real size, {formatSizeCm(model.size)} (W × H × D). Drag to turn it. Colours and details may differ.
        </p>
      )}
    </div>
  );
}
