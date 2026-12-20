"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { saveBanner, type AdminResult } from "@/lib/actions/admin";
import { fromLocalInput } from "@/components/admin/datetime";

interface Values {
  id?: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  imageAlt: string;
  href: string;
  ctaLabel: string;
  sortOrder: number;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
}
const EMPTY: Values = { title: "", subtitle: "", imageUrl: "/images/banners/", imageAlt: "", href: "/", ctaLabel: "Shop now", sortOrder: 0, isActive: true, startsAt: "", endsAt: "" };

export function BannerForm({ initial }: { initial?: Values }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AdminResult | null>(null);
  const { register, handleSubmit, reset } = useForm<Values>({ defaultValues: initial ?? EMPTY });
  const id = initial?.id ?? "new";
  const onSubmit = handleSubmit((v) =>
    start(async () => {
      const res = await saveBanner({ ...v, startsAt: fromLocalInput(v.startsAt), endsAt: fromLocalInput(v.endsAt) });
      setResult(res);
      if (res.ok) {
        if (!initial) reset(EMPTY);
        router.refresh();
      }
    }),
  );
  return (
    <form onSubmit={onSubmit} className="mt-3 grid gap-4 rounded-2xl border border-border p-5 sm:grid-cols-2">
      {!initial && <h2 className="font-semibold sm:col-span-2">New banner</h2>}
      <Field id={`b-title-${id}`} label="Title">
        <Input {...register("title")} />
      </Field>
      <Field id={`b-sub-${id}`} label="Subtitle (optional)">
        <Input {...register("subtitle")} />
      </Field>
      <Field id={`b-img-${id}`} label="Image" hint="https:// link or a site path, e.g. /images/banners/festive.svg">
        <Input {...register("imageUrl")} />
      </Field>
      <Field id={`b-alt-${id}`} label="Image description">
        <Input {...register("imageAlt")} />
      </Field>
      <Field id={`b-href-${id}`} label="Link" hint="A page on this site, e.g. /c/televisions">
        <Input {...register("href")} />
      </Field>
      <Field id={`b-cta-${id}`} label="Button text">
        <Input {...register("ctaLabel")} />
      </Field>
      <Field id={`b-start-${id}`} label="Show from (IST, optional)">
        <Input type="datetime-local" {...register("startsAt")} />
      </Field>
      <Field id={`b-end-${id}`} label="Show until (IST, optional)">
        <Input type="datetime-local" {...register("endsAt")} />
      </Field>
      <Field id={`b-sort-${id}`} label="Order">
        <Input type="number" min={0} max={100} {...register("sortOrder")} />
      </Field>
      <label className="flex items-center gap-2 self-end pb-3 text-sm">
        <input type="checkbox" className="size-4 accent-primary" {...register("isActive")} /> Live
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : initial ? "Save banner" : "Add banner"}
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
