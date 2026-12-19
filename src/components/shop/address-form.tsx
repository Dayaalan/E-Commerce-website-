"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { addressSchema, type AddressInput } from "@/lib/validation/account";
import { saveAddress } from "@/lib/actions/account";
import { shop } from "@/config/shop";
import { STATE_NAMES, type StateName } from "@/config/gst-states";

export const EMPTY_ADDRESS: AddressInput = {
  label: "Home",
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  landmark: "",
  city: shop.city,
  state: shop.state as StateName,
  pincode: "",
  isDefault: false,
};

export function AddressForm({ initial, onDone, onSaved }: { initial: AddressInput; onDone: () => void; onSaved?: (id: string) => void }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<AddressInput, unknown, z.output<typeof addressSchema>>({
    resolver: zodResolver(addressSchema),
    defaultValues: initial,
  });
  const e = formState.errors;

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      const res = await saveAddress(values);
      if (res.ok) {
        onSaved?.(res.id);
        onDone();
      } else setError(res.message);
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-4 rounded-2xl border border-border bg-surface p-6 sm:grid-cols-2">
      <Field id="addr-name" label="Full name" error={e.fullName?.message}>
        <Input autoComplete="name" {...register("fullName")} />
      </Field>
      <Field id="addr-phone" label="Mobile number" error={e.phone?.message}>
        <Input type="tel" inputMode="tel" autoComplete="tel" {...register("phone")} />
      </Field>
      <Field id="addr-line1" label="House / flat, street" error={e.line1?.message} className="sm:col-span-2">
        <Input autoComplete="address-line1" {...register("line1")} />
      </Field>
      <Field id="addr-line2" label="Area / locality (optional)" error={e.line2?.message}>
        <Input autoComplete="address-line2" {...register("line2")} />
      </Field>
      <Field id="addr-landmark" label="Landmark (optional)" error={e.landmark?.message}>
        <Input {...register("landmark")} />
      </Field>
      <Field id="addr-city" label="Town / city" error={e.city?.message}>
        <Input autoComplete="address-level2" {...register("city")} />
      </Field>
      <Field id="addr-state" label="State" error={e.state?.message}>
        <select
          autoComplete="address-level1"
          className="h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-base text-ink outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 sm:text-sm"
          {...register("state")}
        >
          {STATE_NAMES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field id="addr-pincode" label="Pincode" error={e.pincode?.message}>
        <Input inputMode="numeric" maxLength={6} autoComplete="postal-code" {...register("pincode")} />
      </Field>
      <Field id="addr-label" label="Label" hint="For example Home or Office" error={e.label?.message}>
        <Input {...register("label")} />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" className="size-4 accent-primary" {...register("isDefault")} />
        Use as my default delivery address
      </label>
      {error && (
        <p role="alert" className="text-sm text-danger sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save address"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
