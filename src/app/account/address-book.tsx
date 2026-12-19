"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { addressSchema, type Address, type AddressInput } from "@/lib/validation/account";
import { deleteAddress, saveAddress, setDefaultAddress } from "@/lib/actions/account";
import { shop } from "@/config/shop";

const EMPTY: AddressInput = {
  label: "Home",
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  landmark: "",
  city: shop.city,
  state: shop.state,
  pincode: "",
  isDefault: false,
};

export function AddressBook({ addresses }: { addresses: Address[] }) {
  const [editing, setEditing] = useState<AddressInput | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    startTransition(async () => {
      const res = await fn();
      setError(res.ok ? null : (res.message ?? "Something went wrong"));
    });

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h2 id="addresses-heading" className="text-lg font-semibold">
          Saved addresses
        </h2>
        {!editing && addresses.length < 10 && (
          <Button variant="secondary" size="sm" onClick={() => setEditing({ ...EMPTY })}>
            <Plus aria-hidden /> Add address
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {error}
        </p>
      )}
      {editing ? (
        <AddressForm key={editing.id ?? "new"} initial={editing} onDone={() => setEditing(null)} />
      ) : addresses.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border-strong p-8 text-center text-muted">
          <MapPin aria-hidden className="mx-auto mb-2 size-6" />
          No saved addresses yet. Add one to check out faster.
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{a.label}</span>
                {a.isDefault && <Badge>Default</Badge>}
              </div>
              <address className="mt-2 text-sm leading-6 not-italic text-ink">
                {a.fullName}
                <br />
                {a.line1}
                {a.line2 && <>, {a.line2}</>}
                <br />
                {a.landmark && (
                  <>
                    Near {a.landmark}
                    <br />
                  </>
                )}
                {a.city}, {a.state} {a.pincode}
                <br />
                <span className="text-muted">{a.phone}</span>
              </address>
              <div className="mt-4 flex flex-wrap gap-2 pt-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(a)} aria-label={`Edit ${a.label} address`}>
                  <Pencil aria-hidden /> Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => run(() => deleteAddress(a.id))}
                  aria-label={`Delete ${a.label} address`}
                >
                  <Trash2 aria-hidden /> Delete
                </Button>
                {!a.isDefault && (
                  <Button variant="link" size="sm" disabled={pending} onClick={() => run(() => setDefaultAddress(a.id))}>
                    Make default
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function AddressForm({ initial, onDone }: { initial: AddressInput; onDone: () => void }) {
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
      if (res.ok) onDone();
      else setError(res.message);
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
        <Input autoComplete="address-level1" {...register("state")} />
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
