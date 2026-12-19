"use client";

import { useEffect, useId, useState } from "react";
import { MapPin, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDeliveryDate } from "@/lib/delivery";
import { formatINR } from "@/lib/money";

type Result =
  | { serviceable: true; pincode: string; area: string; date: string; codAvailable: boolean; shippingPaise: number; installation: boolean }
  | { serviceable: false; pincode: string }
  | { error: string };

const STORAGE_KEY = "delivery-pincode";

export function DeliveryCheck({ largeItem }: { largeItem: boolean }) {
  const id = useId();
  const [pincode, setPincode] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  const check = async (pin: string) => {
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setResult({ error: "Enter a valid 6-digit pincode" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/delivery?pincode=${pin}${largeItem ? "&large=1" : ""}`);
      const data = (await res.json()) as Result;
      setResult(data);
      if ("serviceable" in data) localStorage.setItem(STORAGE_KEY, pin);
    } catch {
      setResult({ error: "Could not check right now. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      // Restore the shopper's last pincode once on mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPincode(saved);
      void check(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="rounded-xl border p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void check(pincode);
        }}
        className="flex gap-2"
      >
        <label htmlFor={id} className="sr-only">Delivery pincode</label>
        <div className="relative flex-1">
          <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <Input id={id} inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="Enter pincode" value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))} className="pl-9" />
        </div>
        <Button type="submit" variant="secondary" disabled={loading}>{loading ? "Checking" : "Check"}</Button>
      </form>
      <div aria-live="polite" className="mt-3 text-sm">
        {!result && <p className="text-muted">See your delivery date before you buy.</p>}
        {result && "error" in result && <p className="text-danger">{result.error}</p>}
        {result && "serviceable" in result && !result.serviceable && (
          <p className="text-ink">We don&apos;t deliver to {result.pincode} yet. You can still order for pickup at our showroom.</p>
        )}
        {result && "serviceable" in result && result.serviceable && (
          <div className="space-y-1">
            <p className="flex items-start gap-2 font-medium text-ink">
              <Truck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Delivery by {formatDeliveryDate(result.date)} to {result.area}</span>
            </p>
            <p className="pl-6 text-muted">
              {result.shippingPaise > 0 ? `Delivery charge ${formatINR(result.shippingPaise)}` : "Free delivery"}
              {result.installation ? ", standard installation included" : ""}
              {result.codAvailable ? ". Cash on delivery available." : "."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
