"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { Suggestion } from "@/lib/catalog/types";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Search box with typo-tolerant autocomplete (ARIA 1.2 combobox).
 * It is a plain GET form underneath, so it still works before JavaScript loads.
 */
export function SearchForm({ className, id: idProp }: { className?: string; id?: string }) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const listId = `${id}-list`;
  const router = useRouter();
  const [value, setValue] = useState("");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) return; // list is hidden below 2 characters
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const data = (await res.json()) as { suggestions: Suggestion[] };
        setItems(data.suggestions);
        setActive(-1);
        setOpen(true);
      } catch {
        /* aborted or offline: keep previous list */
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (wrapper.current && !wrapper.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const showList = open && value.trim().length >= 2;

  const go = (s: Suggestion) => {
    setOpen(false);
    router.push(`/p/${s.slug}`);
  };

  return (
    <div ref={wrapper} className={cn("relative w-full", className)}>
      <form
        action="/search"
        method="get"
        role="search"
        onSubmit={(e) => {
          if (active >= 0 && items[active]) {
            e.preventDefault();
            go(items[active]);
          } else {
            setOpen(false);
          }
        }}
      >
        <label htmlFor={id} className="sr-only">Search products</label>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          id={id}
          name="q"
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Search TVs, ACs, sofas..."
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => items.length && setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(items.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(-1, a - 1));
            } else if (e.key === "Escape") {
              setOpen(false);
              setActive(-1);
            }
          }}
          className="h-11 w-full rounded-full border border-border bg-mist pr-4 pl-10 text-base text-ink placeholder:text-muted transition-colors outline-none focus-visible:border-primary focus-visible:bg-surface focus-visible:ring-3 focus-visible:ring-primary/20 sm:text-sm"
        />
      </form>
      <div
        className={cn(
          "absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border bg-surface shadow-lift",
          !showList && "hidden",
        )}
      >
        <ul id={listId} role="listbox" aria-label="Product suggestions" className="max-h-[70vh] overflow-y-auto py-1">
          {items.map((s, i) => (
            <li
              key={s.slug}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => go(s)}
              onPointerMove={() => setActive(i)}
              className={cn("flex cursor-pointer items-center gap-3 px-3 py-2", i === active && "bg-mist")}
            >
              <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-mist">
                {s.imageUrl && <Image src={s.imageUrl} alt="" fill sizes="44px" className="object-contain p-1" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{s.name}</span>
                <span className="block text-xs text-muted">{s.categoryName}</span>
              </span>
              <span className="tabular text-sm font-semibold text-ink">{formatINR(s.pricePaise)}</span>
            </li>
          ))}
        </ul>
        {items.length === 0 ? (
          <p className="px-4 py-3 text-sm text-muted">No quick matches. Press Enter to search everything.</p>
        ) : (
          <a href={`/search?q=${encodeURIComponent(value.trim())}`} className="block border-t px-4 py-3 text-sm font-medium text-primary hover:bg-mist">
            See all results for &ldquo;{value.trim()}&rdquo;
          </a>
        )}
      </div>
    </div>
  );
}
