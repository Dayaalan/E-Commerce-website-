"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { createBrand, saveProduct } from "@/lib/actions/admin";
import { slugify } from "@/lib/admin-format";
import { GST_RATES, productFormSchema, type ProductFormData, type ProductFormInput } from "@/lib/validation/admin";

const select = "h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-base sm:text-sm outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20";
const textarea = "w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-base sm:text-sm outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 rounded-2xl border border-border p-5 sm:grid-cols-2">
      <legend className="px-1 font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

export function ProductForm({ initial, brands: initialBrands, categories }: { initial: ProductFormInput; brands: { id: string; name: string }[]; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message?: string } | null>(null);
  const [brands, setBrands] = useState(initialBrands);
  const [newBrand, setNewBrand] = useState("");
  const { register, handleSubmit, control, formState, setValue, getValues } = useForm<ProductFormInput, unknown, ProductFormData>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initial,
  });
  const { fields, append, remove } = useFieldArray({ control, name: "variants" });
  const e = formState.errors;

  const onSubmit = handleSubmit(() =>
    start(async () => {
      // Send the raw form values; the server validates and converts them again.
      const res = await saveProduct(getValues());
      setResult(res);
      if (res.ok && !initial.id && res.id) router.replace(`/admin/products/${res.id}`);
      else if (res.ok) router.refresh();
    }),
  );

  const addBrand = () =>
    start(async () => {
      const res = await createBrand(newBrand);
      if (res.ok && res.id) {
        setBrands((b) => [...b, { id: res.id!, name: newBrand.trim() }].sort((x, y) => x.name.localeCompare(y.name)));
        setValue("brandId", res.id, { shouldValidate: true });
        setNewBrand("");
      }
      setResult(res);
    });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <Section title="Basics">
        <Field id="p-name" label="Product name" error={e.name?.message} className="sm:col-span-2">
          <Input
            {...register("name", {
              onBlur: (ev: React.FocusEvent<HTMLInputElement>) => {
                if (!getValues("slug")) setValue("slug", slugify(ev.target.value));
              },
            })}
          />
        </Field>
        <Field id="p-slug" label="Web address" hint="Lowercase, dashes. Changing it breaks old links." error={e.slug?.message}>
          <Input {...register("slug")} />
        </Field>
        <Field id="p-cat" label="Category" error={e.categoryId?.message}>
          <select className={select} {...register("categoryId")}>
            <option value="">Choose…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="p-brand" label="Brand" error={e.brandId?.message}>
          <select className={select} {...register("brandId")}>
            <option value="">Choose…</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-1.5">
          <label htmlFor="p-newbrand" className="text-sm font-medium">
            Or add a brand
          </label>
          <div className="flex gap-2">
            <Input id="p-newbrand" value={newBrand} onChange={(ev) => setNewBrand(ev.target.value)} placeholder="Brand name" />
            <Button type="button" variant="secondary" disabled={pending || newBrand.trim().length < 2} onClick={addBrand}>
              Add
            </Button>
          </div>
        </div>
        <Field id="p-summary" label="One-line summary" error={e.summary?.message} className="sm:col-span-2">
          <Input {...register("summary")} />
        </Field>
        <Field id="p-desc" label="Description" error={e.description?.message} className="sm:col-span-2">
          <textarea rows={4} className={textarea} {...register("description")} />
        </Field>
        <Field id="p-hl" label="Highlights" hint="One per line, up to 8" error={e.highlights?.message}>
          <textarea rows={5} className={textarea} {...register("highlights")} />
        </Field>
        <Field id="p-specs" label="Specifications" hint='One per line as "Name: Value", e.g. "Panel: QLED"' error={e.specs?.message}>
          <textarea rows={5} className={textarea} {...register("specs")} />
        </Field>
      </Section>

      <fieldset className="rounded-2xl border border-border p-5">
        <legend className="px-1 font-semibold">Variants, prices and stock</legend>
        <p className="mb-3 text-sm text-muted">Prices include GST. Only enter an MRP if it is the real printed MRP; it shows struck through.</p>
        {typeof e.variants?.message === "string" && <p className="mb-2 text-sm text-danger">{e.variants.message}</p>}
        {e.variants?.root?.message && <p className="mb-2 text-sm text-danger">{e.variants.root.message}</p>}
        <div className="space-y-3">
          {fields.map((f, i) => (
            <div key={f.id} className="grid items-start gap-3 rounded-xl bg-mist p-3 sm:grid-cols-[1fr_1fr_8rem_8rem_6rem_auto]">
              <Field id={`v-sku-${i}`} label="SKU" error={e.variants?.[i]?.sku?.message}>
                <Input {...register(`variants.${i}.sku`)} />
              </Field>
              <Field id={`v-name-${i}`} label="Variant name" error={e.variants?.[i]?.name?.message}>
                <Input {...register(`variants.${i}.name`)} />
              </Field>
              <Field id={`v-price-${i}`} label="Price (₹)" error={e.variants?.[i]?.price?.message}>
                <Input inputMode="decimal" {...register(`variants.${i}.price`)} />
              </Field>
              <Field id={`v-mrp-${i}`} label="MRP (₹)" error={e.variants?.[i]?.mrp?.message}>
                <Input inputMode="decimal" {...register(`variants.${i}.mrp`)} />
              </Field>
              <Field id={`v-stock-${i}`} label="Stock" error={e.variants?.[i]?.stock?.message}>
                <Input type="number" min={0} {...register(`variants.${i}.stock`)} />
              </Field>
              <Button type="button" variant="ghost" size="icon" className="sm:mt-6" disabled={fields.length === 1} onClick={() => remove(i)} aria-label={`Remove variant ${i + 1}`}>
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
        </div>
        <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => append({ sku: "", name: "", price: "", mrp: "", stock: 0 })}>
          <Plus aria-hidden /> Add variant
        </Button>
      </fieldset>

      <Section title="Size, power and tax">
        <div className="grid grid-cols-3 gap-3 sm:col-span-2 sm:grid-cols-4">
          <Field id="p-w" label="Width (cm)" error={e.widthCm?.message}>
            <Input inputMode="decimal" {...register("widthCm")} />
          </Field>
          <Field id="p-h" label="Height (cm)" error={e.heightCm?.message}>
            <Input inputMode="decimal" {...register("heightCm")} />
          </Field>
          <Field id="p-d" label="Depth (cm)" error={e.depthCm?.message}>
            <Input inputMode="decimal" {...register("depthCm")} />
          </Field>
          <Field id="p-kg" label="Weight (kg)" error={e.weightKg?.message}>
            <Input inputMode="decimal" {...register("weightKg")} />
          </Field>
          <Field id="p-watts" label="Power (W)" error={e.powerWatts?.message}>
            <Input inputMode="numeric" {...register("powerWatts")} />
          </Field>
          <Field id="p-kwh" label="Energy (kWh/yr)" error={e.annualKwh?.message}>
            <Input inputMode="numeric" {...register("annualKwh")} />
          </Field>
          <Field id="p-stars" label="BEE stars" error={e.energyStars?.message}>
            <Input inputMode="numeric" {...register("energyStars")} />
          </Field>
          <Field id="p-war" label="Warranty (months)" error={e.warrantyMonths?.message}>
            <Input type="number" min={0} {...register("warrantyMonths")} />
          </Field>
        </div>
        <Field id="p-mat" label="Material (furniture)" error={e.material?.message}>
          <Input {...register("material")} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="p-gst" label="GST rate" error={e.gstRate?.message}>
            <select className={select} {...register("gstRate")}>
              {GST_RATES.map((r) => (
                <option key={r} value={r}>
                  {r}%
                </option>
              ))}
            </select>
          </Field>
          <Field id="p-hsn" label="HSN code" error={e.hsnCode?.message}>
            <Input inputMode="numeric" {...register("hsnCode")} />
          </Field>
        </div>
      </Section>

      <fieldset className="flex flex-wrap gap-x-6 gap-y-3 rounded-2xl border border-border p-5 text-sm">
        <legend className="px-1 font-semibold">Visibility</legend>
        {(
          [
            ["isActive", "Live in the shop"],
            ["isFeatured", "Featured on the home page"],
            ["isLargeItem", "Large item (longer delivery, installation)"],
            ["isDemo", "Sample product (shows a Demo badge)"],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-primary" {...register(k)} /> {label}
          </label>
        ))}
      </fieldset>

      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 border-t border-border bg-surface/95 px-1 py-3 backdrop-blur">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : initial.id ? "Save changes" : "Create product"}
        </Button>
        {result && (
          <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-sm text-success" : "text-sm text-danger"}>
            {result.message}
          </p>
        )}
        {Object.keys(e).length > 0 && !result && <p className="text-sm text-danger">Fix the highlighted fields.</p>}
      </div>
    </form>
  );
}
