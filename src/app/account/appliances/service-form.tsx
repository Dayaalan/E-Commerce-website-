"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { requestService } from "@/lib/actions/account";
import { serviceRequestSchema, type ServiceRequestInput } from "@/lib/validation/service";

/** "Request service" disclosure for one appliance. */
export function ServiceForm({ orderItemId, productName, minDate }: { orderItemId: string; productName: string; minDate: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState } = useForm<ServiceRequestInput, unknown, z.output<typeof serviceRequestSchema>>({
    resolver: zodResolver(serviceRequestSchema),
    defaultValues: { orderItemId, issue: "", preferredDate: "" },
  });
  const id = `svc-${orderItemId.slice(0, 8)}`;

  if (sent) {
    return (
      <p role="status" className="text-sm text-success">
        Request sent. We&apos;ll call you to fix a time.
      </p>
    );
  }
  if (!open) {
    return (
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} aria-label={`Request service for ${productName}`}>
        <Wrench /> Request service
      </Button>
    );
  }

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      setError(null);
      const res = await requestService(values);
      if (res.ok) setSent(true);
      else setError(res.message);
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-3 grid w-full gap-3 rounded-xl bg-mist p-4">
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-issue`} className="text-sm font-medium text-ink">
          What&apos;s wrong, or what do you need?
        </label>
        <textarea
          id={`${id}-issue`}
          rows={3}
          className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm"
          aria-invalid={formState.errors.issue ? true : undefined}
          aria-describedby={formState.errors.issue ? `${id}-issue-error` : undefined}
          {...register("issue")}
        />
        {formState.errors.issue && (
          <p id={`${id}-issue-error`} className="text-xs text-danger">
            {formState.errors.issue.message}
          </p>
        )}
      </div>
      <Field id={`${id}-date`} label="Preferred day for a visit (optional)" error={formState.errors.preferredDate?.message}>
        <Input type="date" min={minDate} className="max-w-xs" {...register("preferredDate")} />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Sending…" : "Send request"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
