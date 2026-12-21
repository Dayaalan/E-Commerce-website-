"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { CalendarCheck, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { whatsappUrl } from "@/config/shop";
import { bookVisit } from "@/lib/actions/visits";
import { visitSchema, type VisitInput } from "@/lib/validation/visits";
import { openSlots, slotLabel, visitDates } from "@/lib/visits";
import { useHydrated } from "@/stores/hydration";

const select = "h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-base sm:text-sm";
const dayLabel = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Book a showroom visit. Dates and times depend on the clock, so the form renders on the device only. */
export function VisitForm() {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-mist" aria-hidden="true" />;
  return <VisitFormInner />;
}

function VisitFormInner() {
  const product = useSearchParams().get("product") ?? "";
  const [now] = useState(() => new Date());
  const dates = visitDates(now).filter((d) => openSlots(d, now).length > 0);
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState<{ when: string; demo: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState, control, setValue } = useForm<VisitInput, unknown, z.output<typeof visitSchema>>({
    resolver: zodResolver(visitSchema),
    defaultValues: { name: "", phone: "", date: dates[0] ?? "", slot: openSlots(dates[0] ?? "", now)[0] ?? "", note: "", productSlug: product, website: "" },
  });
  const date = useWatch({ control, name: "date" });
  const slots = date ? openSlots(date, now) : [];
  const productName = product.replace(/-/g, " ");

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      setError(null);
      const res = await bookVisit(values);
      if (res.ok) setDone({ when: `${dayLabel.format(new Date(`${values.date}T00:00:00Z`))}, ${slotLabel(values.slot)}`, demo: !!res.demo });
      else setError(res.message);
    }),
  );

  if (done) {
    const msg = `Hi, I've booked a showroom visit for ${done.when}${product ? ` to see ${productName}` : ""}.`;
    return (
      <div role="status" className="rounded-2xl border border-success/30 bg-success/5 p-6">
        <CalendarCheck className="size-6 text-success" aria-hidden="true" />
        <p className="mt-2 font-semibold">You&apos;re booked for {done.when}.</p>
        <p className="mt-1 text-sm text-muted">
          {done.demo ? "This preview doesn't save bookings. " : "We'll call you to confirm. "}Want a reply right away? Send us a WhatsApp.
        </p>
        <Button asChild variant="secondary" className="mt-4">
          <a href={whatsappUrl(msg)} target="_blank" rel="noopener noreferrer">
            <MessageCircle /> Confirm on WhatsApp
          </a>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      {product && (
        <p className="rounded-lg bg-mist p-3 text-sm sm:col-span-2">
          We&apos;ll keep the <span className="font-medium capitalize">{productName}</span> ready for you to see.
        </p>
      )}
      <Field id="visit-name" label="Your name" error={formState.errors.name?.message}>
        <Input autoComplete="name" {...register("name")} />
      </Field>
      <Field id="visit-phone" label="Mobile number" error={formState.errors.phone?.message}>
        <Input type="tel" inputMode="tel" autoComplete="tel" {...register("phone")} />
      </Field>
      <div className="grid gap-1.5">
        <label htmlFor="visit-date" className="text-sm font-medium text-ink">
          Day
        </label>
        <select
          id="visit-date"
          className={select}
          {...register("date", { onChange: (e) => setValue("slot", openSlots(e.target.value, now)[0] ?? "") })}
        >
          {dates.map((d) => (
            <option key={d} value={d}>
              {dayLabel.format(new Date(`${d}T00:00:00Z`))}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="visit-slot" className="text-sm font-medium text-ink">
          Time
        </label>
        <select id="visit-slot" className={select} aria-describedby={formState.errors.slot ? "visit-slot-error" : undefined} {...register("slot")}>
          {slots.map((s) => (
            <option key={s} value={s}>
              {slotLabel(s)}
            </option>
          ))}
        </select>
        {formState.errors.slot && (
          <p id="visit-slot-error" className="text-xs text-danger">
            {formState.errors.slot.message}
          </p>
        )}
      </div>
      <div className="grid gap-1.5 sm:col-span-2">
        <label htmlFor="visit-note" className="text-sm font-medium text-ink">
          Anything we should know? <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="visit-note" rows={3} className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm" {...register("note")} />
      </div>
      {/* Honeypot for bots; hidden from people and assistive tech. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="visit-website">Website</label>
        <input id="visit-website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          <CalendarCheck /> {pending ? "Booking…" : "Book my visit"}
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
