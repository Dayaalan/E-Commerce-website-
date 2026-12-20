"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { saveCoupon, type AdminResult } from "@/lib/actions/admin";
import { fromLocalInput } from "@/components/admin/datetime";

interface Values {
  id?: string;
  code: string;
  description: string;
  type: "percent" | "flat";
  value: string;
  minOrder: string;
  maxDiscount: string;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  perUserLimit: number;
  isActive: boolean;
}

const EMPTY: Values = { code: "", description: "", type: "flat", value: "", minOrder: "", maxDiscount: "", startsAt: "", endsAt: "", usageLimit: "", perUserLimit: 1, isActive: true };

export function CouponForm({ initial }: { initial?: Values }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AdminResult | null>(null);
  const { register, handleSubmit, control, reset } = useForm<Values>({ defaultValues: initial ?? EMPTY });
  const type = useWatch({ control, name: "type" });
  const id = initial?.id ?? "new";

  const onSubmit = handleSubmit((v) =>
    start(async () => {
      const res = await saveCoupon({ ...v, startsAt: fromLocalInput(v.startsAt), endsAt: fromLocalInput(v.endsAt) });
      setResult(res);
      if (res.ok) {
        if (!initial) reset(EMPTY);
        router.refresh();
      }
    }),
  );

  return (
    <form onSubmit={onSubmit} className="mt-3 grid gap-4 rounded-2xl border border-border p-5 sm:grid-cols-4">
      {!initial && <h2 className="font-semibold sm:col-span-4">New coupon</h2>}
      <Field id={`c-code-${id}`} label="Code">
        <Input className="font-mono uppercase" {...register("code")} />
      </Field>
      <Field id={`c-desc-${id}`} label="Description (shown to shoppers)" className="sm:col-span-3">
        <Input {...register("description")} />
      </Field>
      <Field id={`c-type-${id}`} label="Type">
        <select className="h-11 rounded-lg border border-border-strong bg-surface px-3 text-sm" {...register("type")}>
          <option value="flat">Flat ₹ off</option>
          <option value="percent">Percent off</option>
        </select>
      </Field>
      <Field id={`c-val-${id}`} label={type === "percent" ? "Percent (1 to 90)" : "Amount (₹)"}>
        <Input inputMode="decimal" {...register("value")} />
      </Field>
      <Field id={`c-min-${id}`} label="Minimum order (₹)">
        <Input inputMode="decimal" {...register("minOrder")} />
      </Field>
      {type === "percent" ? (
        <Field id={`c-max-${id}`} label="Maximum discount (₹)">
          <Input inputMode="decimal" {...register("maxDiscount")} />
        </Field>
      ) : (
        <span className="hidden sm:block" />
      )}
      <Field id={`c-start-${id}`} label="Starts (IST, optional)">
        <Input type="datetime-local" {...register("startsAt")} />
      </Field>
      <Field id={`c-end-${id}`} label="Ends (IST, optional)">
        <Input type="datetime-local" {...register("endsAt")} />
      </Field>
      <Field id={`c-lim-${id}`} label="Total uses (optional)">
        <Input inputMode="numeric" {...register("usageLimit")} />
      </Field>
      <Field id={`c-per-${id}`} label="Uses per customer">
        <Input type="number" min={1} {...register("perUserLimit")} />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-4">
        <input type="checkbox" className="size-4 accent-primary" {...register("isActive")} /> Active
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : initial ? "Save coupon" : "Create coupon"}
        </Button>
        {result && (
          <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-sm text-success" : "text-sm text-danger"}>
            {result.message}
          </p>
        )}
      </div>
    </form>
  );
}
