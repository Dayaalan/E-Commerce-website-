"use client";

import { useId, useState } from "react";
import type { BrowseQuery, Facets, FacetOption } from "@/lib/catalog/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBrowseNavigation } from "./use-browse-navigation";
import { cn } from "@/lib/utils";

interface Props {
  query: BrowseQuery;
  facets: Facets;
  basePath: string;
  showSize?: boolean;
  className?: string;
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function CheckboxGroup({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  options: FacetOption[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const id = useId();
  if (options.length === 0) return null;
  return (
    <fieldset className="border-b py-5">
      <legend className="mb-3 text-sm font-semibold text-ink">{legend}</legend>
      <ul className="space-y-1">
        {options.map((o) => {
          const inputId = `${id}-${o.value}`;
          return (
            <li key={o.value}>
              <label htmlFor={inputId} className="flex min-h-9 cursor-pointer items-center gap-3 rounded-md text-sm text-ink hover:text-primary">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={selected.includes(o.value)}
                  onChange={() => onToggle(o.value)}
                  className="size-4.5 shrink-0 rounded border-border-strong accent-(--primary)"
                />
                <span className="flex-1">{o.label}</span>
                <span className="tabular text-xs text-muted">{o.count}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

export function FilterPanel({ query: current, facets, basePath, showSize, className }: Props) {
  const { query, navigate, pending } = useBrowseNavigation(basePath, current);
  const [min, setMin] = useState(query.minPrice !== undefined ? String(query.minPrice / 100) : "");
  const [max, setMax] = useState(query.maxPrice !== undefined ? String(query.maxPrice / 100) : "");
  const [width, setWidth] = useState(query.maxWidth !== undefined ? String(query.maxWidth) : "");
  const ids = useId();

  const applyNumbers = (e: React.FormEvent) => {
    e.preventDefault();
    const rupees = (v: string) => (v.trim() === "" || Number.isNaN(Number(v)) ? undefined : Math.max(0, Math.round(Number(v))) * 100);
    const cm = Number(width);
    navigate({ ...query, minPrice: rupees(min), maxPrice: rupees(max), maxWidth: width.trim() === "" || Number.isNaN(cm) ? undefined : Math.round(cm) });
  };

  return (
    <div className={cn("transition-opacity", pending && "opacity-60", className)} aria-busy={pending}>
      <div className="border-b py-5">
        <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={query.inStock}
            onChange={() => navigate({ ...query, inStock: !query.inStock })}
            className="size-4.5 accent-(--primary)"
          />
          In stock only
        </label>
      </div>

      <CheckboxGroup legend="Brand" options={facets.brands} selected={query.brands} onToggle={(v) => navigate({ ...query, brands: toggle(query.brands, v) })} />

      <form onSubmit={applyNumbers} className="border-b py-5">
        <fieldset>
          <legend className="mb-3 text-sm font-semibold text-ink">Price (₹)</legend>
          <div className="flex items-center gap-2">
            <label htmlFor={`${ids}-min`} className="sr-only">Minimum price in rupees</label>
            <Input id={`${ids}-min`} inputMode="numeric" placeholder={facets.price ? String(Math.floor(facets.price.min / 100)) : "Min"} value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d]/g, ""))} />
            <span className="text-muted" aria-hidden="true">to</span>
            <label htmlFor={`${ids}-max`} className="sr-only">Maximum price in rupees</label>
            <Input id={`${ids}-max`} inputMode="numeric" placeholder={facets.price ? String(Math.ceil(facets.price.max / 100)) : "Max"} value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d]/g, ""))} />
          </div>
        </fieldset>
        {showSize && facets.maxWidth ? (
          <fieldset className="mt-5">
            <legend className="mb-1 text-sm font-semibold text-ink">Fits a space up to</legend>
            <p className="mb-3 text-xs text-muted">Product width in cm. Measure your wall or alcove.</p>
            <label htmlFor={`${ids}-width`} className="sr-only">Maximum width in centimetres</label>
            <div className="relative">
              <Input id={`${ids}-width`} inputMode="numeric" placeholder={`e.g. ${facets.maxWidth}`} value={width} onChange={(e) => setWidth(e.target.value.replace(/[^\d]/g, ""))} className="pr-10" />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">cm</span>
            </div>
          </fieldset>
        ) : null}
        <Button type="submit" variant="secondary" size="sm" className="mt-3 w-full">Apply</Button>
      </form>

      {facets.hasRatings && (
        <fieldset className="border-b py-5">
          <legend className="mb-3 text-sm font-semibold text-ink">Customer rating</legend>
          {[4, 3].map((r) => (
            <label key={r} className="flex min-h-9 cursor-pointer items-center gap-3 text-sm text-ink">
              <input type="radio" name={`${ids}-rating`} checked={query.minRating === r} onChange={() => navigate({ ...query, minRating: r })} className="size-4.5 accent-(--primary)" />
              {r}★ and above
            </label>
          ))}
        </fieldset>
      )}

      <CheckboxGroup legend="Material" options={facets.materials} selected={query.materials} onToggle={(v) => navigate({ ...query, materials: toggle(query.materials, v) })} />

      {facets.specs.map((s) => (
        <CheckboxGroup
          key={s.key}
          legend={s.key}
          options={s.options}
          selected={query.specs[s.key] ?? []}
          onToggle={(v) => {
            const values = toggle(query.specs[s.key] ?? [], v);
            const specs = { ...query.specs, [s.key]: values };
            if (values.length === 0) delete specs[s.key];
            navigate({ ...query, specs });
          }}
        />
      ))}
    </div>
  );
}
