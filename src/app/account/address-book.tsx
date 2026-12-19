"use client";

import { useState, useTransition } from "react";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Address, AddressInput } from "@/lib/validation/account";
import { deleteAddress, setDefaultAddress } from "@/lib/actions/account";
import { AddressForm, EMPTY_ADDRESS } from "@/components/shop/address-form";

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
          <Button variant="secondary" size="sm" onClick={() => setEditing({ ...EMPTY_ADDRESS })}>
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
