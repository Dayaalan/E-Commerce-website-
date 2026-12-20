"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { updateStock, type AdminResult } from "@/lib/actions/admin";
import { cn } from "@/lib/utils";

interface Row {
  id: string;
  sku: string;
  variant: string;
  stock: number;
  productId: string;
  product: string;
  active: boolean;
}

export function StockEditor({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AdminResult | null>(null);
  const changed = Object.entries(edits).filter(([id, v]) => v !== "" && Number(v) !== rows.find((r) => r.id === id)?.stock);

  const save = () =>
    start(async () => {
      const res = await updateStock(changed.map(([variantId, stock]) => ({ variantId, stock })));
      setResult(res);
      if (res.ok) {
        setEdits({});
        router.refresh();
      }
    });

  return (
    <div>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="bg-mist text-left text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Product</th>
              <th className="px-4 py-2.5 font-medium">SKU</th>
              <th className="w-36 px-4 py-2.5 font-medium">In stock</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const v = edits[r.id] ?? String(r.stock);
              return (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/products/${r.productId}`} className="hover:text-primary">
                      {r.product}
                    </Link>
                    {r.variant !== "Standard" && <span className="text-muted"> · {r.variant}</span>}
                    {!r.active && <Badge className="ml-2">Hidden</Badge>}
                  </td>
                  <td className="px-4 py-2.5 text-muted">{r.sku}</td>
                  <td className="px-4 py-2">
                    <label className="sr-only" htmlFor={`s-${r.id}`}>
                      Stock for {r.sku}
                    </label>
                    <input
                      id={`s-${r.id}`}
                      type="number"
                      min={0}
                      max={100000}
                      value={v}
                      onChange={(e) => setEdits((s) => ({ ...s, [r.id]: e.target.value }))}
                      className={cn(
                        "h-9 w-24 rounded-lg border border-border-strong bg-surface px-2 text-right tabular outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20",
                        Number(v) <= 3 && "text-warning",
                        edits[r.id] !== undefined && Number(v) !== r.stock && "border-primary bg-primary/5",
                      )}
                    />
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-10 text-center text-muted">
                  Nothing matches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="sticky bottom-0 mt-4 flex items-center gap-3 bg-surface/95 py-3 backdrop-blur">
        <Button disabled={pending || changed.length === 0} onClick={save}>
          {pending ? "Saving…" : `Save ${changed.length || ""} change${changed.length === 1 ? "" : "s"}`}
        </Button>
        {result && (
          <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-sm text-success" : "text-sm text-danger"}>
            {result.message}
          </p>
        )}
      </div>
    </div>
  );
}
