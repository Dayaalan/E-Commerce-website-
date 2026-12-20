"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminCancelOrder, setOrderStatus, type AdminResult } from "@/lib/actions/admin";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/order-status";

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AdminResult | null>(null);
  const run = (fn: () => Promise<AdminResult>) =>
    start(async () => {
      const r = await fn();
      setResult(r);
      if (r.ok) router.refresh();
    });
  return { pending, result, run };
}

function Msg({ r }: { r: AdminResult | null }) {
  if (!r) return null;
  return (
    <p role={r.ok ? "status" : "alert"} className={r.ok ? "text-sm text-success" : "text-sm text-danger"}>
      {r.message}
    </p>
  );
}

export function StatusControl({ orderId, next }: { orderId: string; next: OrderStatus[] }) {
  const [note, setNote] = useState("");
  const { pending, result, run } = useRun();
  return (
    <div className="space-y-2">
      <label htmlFor="status-note" className="text-sm font-medium">
        Note for the customer (optional)
      </label>
      <Input id="status-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Shipped with our van, driver Ravi" />
      <div className="flex flex-wrap gap-2">
        {next.map((s) => (
          <Button
            key={s}
            disabled={pending}
            variant={s === "returned" ? "secondary" : "primary"}
            onClick={() => run(() => setOrderStatus({ orderId, status: s, note }))}
          >
            Mark {ORDER_STATUS_LABEL[s].toLowerCase()}
          </Button>
        ))}
      </div>
      <Msg r={result} />
    </div>
  );
}

export function CancelControl({ orderId, paid }: { orderId: string; paid: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { pending, result, run } = useRun();
  if (!open)
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Cancel order
      </Button>
    );
  return (
    <div className="space-y-2">
      <label htmlFor="cancel-reason" className="text-sm font-medium">
        Reason (shown to the customer)
      </label>
      <Input id="cancel-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Out of stock at the warehouse" />
      {paid && <p className="text-xs text-muted">The online payment is refunded in full through Razorpay.</p>}
      <div className="flex gap-2">
        <Button variant="danger" disabled={pending || reason.trim().length < 3} onClick={() => run(() => adminCancelOrder({ orderId, reason }))}>
          {pending ? "Cancelling…" : "Confirm cancellation"}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Keep order
        </Button>
      </div>
      <Msg r={result} />
    </div>
  );
}
