"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cancelMyOrder, requestReturn, submitReview, type OrderActionResult } from "@/lib/actions/orders";
import { cn } from "@/lib/utils";

const textarea =
  "mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-base outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 sm:text-sm";

function Result({ result }: { result: OrderActionResult | null }) {
  if (!result) return null;
  return (
    <p role="status" className={cn("mt-2 text-sm", result.ok ? "text-success" : "text-danger")}>
      {result.message}
    </p>
  );
}

export function CancelOrder({ orderId, paidOnline }: { orderId: string; paidOnline: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<OrderActionResult | null>(null);
  const [pending, start] = useTransition();
  if (result?.ok) return <Result result={result} />;
  if (!open)
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Cancel order
      </Button>
    );
  return (
    <form
      className="w-full max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setResult(await cancelMyOrder({ orderId, reason })));
      }}
    >
      <label htmlFor="cancel-reason" className="text-sm font-medium">
        Why are you cancelling?
      </label>
      <textarea id="cancel-reason" required minLength={3} maxLength={300} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={textarea} />
      {paidOnline && <p className="mt-1 text-xs text-muted">Your payment will be refunded in full to the original method within 5 to 7 working days.</p>}
      <div className="mt-3 flex gap-2">
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Cancelling…" : "Confirm cancellation"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Keep order
        </Button>
      </div>
      <Result result={result} />
    </form>
  );
}

export function ReturnRequest({ orderItemId }: { orderItemId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<OrderActionResult | null>(null);
  const [pending, start] = useTransition();
  if (result?.ok) return <Result result={result} />;
  if (!open)
    return (
      <Button variant="link" size="sm" onClick={() => setOpen(true)}>
        Request return
      </Button>
    );
  return (
    <form
      className="mt-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setResult(await requestReturn({ orderItemId, reason })));
      }}
    >
      <label htmlFor={`ret-${orderItemId}`} className="text-sm font-medium">
        What&apos;s wrong with the item?
      </label>
      <textarea id={`ret-${orderItemId}`} required minLength={5} maxLength={1000} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={textarea} />
      <div className="mt-2 flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Sending…" : "Request return"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      <Result result={result} />
    </form>
  );
}

export function ReviewForm({ orderItemId, productName }: { orderItemId: string; productName: string }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [result, setResult] = useState<OrderActionResult | null>(null);
  const [pending, start] = useTransition();
  if (result?.ok) return <Result result={result} />;
  if (!open)
    return (
      <Button variant="link" size="sm" onClick={() => setOpen(true)}>
        Write a review
      </Button>
    );
  return (
    <form
      className="mt-2 max-w-lg"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setResult(await submitReview({ orderItemId, rating, title, body })));
      }}
    >
      <fieldset>
        <legend className="text-sm font-medium">Your rating for {productName}</legend>
        <div className="mt-1 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer rounded p-1 has-focus-visible:outline-2 has-focus-visible:outline-ring">
              <input type="radio" name={`rating-${orderItemId}`} value={n} className="sr-only" checked={rating === n} onChange={() => setRating(n)} />
              <Star className={cn("size-6", n <= rating ? "fill-warning text-warning" : "text-border-strong")} aria-hidden="true" />
              <span className="sr-only">{n} star{n > 1 ? "s" : ""}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor={`rt-${orderItemId}`} className="mt-3 block text-sm font-medium">
        Title (optional)
      </label>
      <input id={`rt-${orderItemId}`} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={cn(textarea, "h-11 py-0")} />
      <label htmlFor={`rb-${orderItemId}`} className="mt-3 block text-sm font-medium">
        Your review (optional)
      </label>
      <textarea id={`rb-${orderItemId}`} maxLength={2000} rows={3} value={body} onChange={(e) => setBody(e.target.value)} className={textarea} />
      <div className="mt-2 flex gap-2">
        <Button type="submit" size="sm" disabled={pending || rating === 0}>
          {pending ? "Posting…" : "Post review"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      <Result result={result} />
    </form>
  );
}
