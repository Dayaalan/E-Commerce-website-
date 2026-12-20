import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { adminSession } from "@/lib/auth";
import { paiseToRupees, specsToText } from "@/lib/admin-format";
import type { ProductFormInput } from "@/lib/validation/admin";
import { ProductForm } from "./product-form";
import { ProductImages } from "./product-images";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Edit product" };

export default async function AdminProduct({ params }: PageProps<"/admin/products/[id]">) {
  const { supabase } = await adminSession();
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();

  const [{ data: brands }, { data: categories }, product] = await Promise.all([
    supabase.from("brands").select("id, name").order("name"),
    supabase.from("categories").select("id, name").order("sort_order"),
    isNew
      ? Promise.resolve(null)
      : supabase
          .from("products")
          .select("*, product_variants(id, sku, name, price_paise, mrp_paise, stock, sort_order), product_images(id, url, alt, sort_order)")
          .eq("id", id)
          .maybeSingle()
          .then((r) => r.data),
  ]);
  if (!isNew && !product) notFound();

  const initial: ProductFormInput = product
    ? {
        id: product.id,
        name: product.name,
        slug: product.slug,
        brandId: product.brand_id,
        categoryId: product.category_id,
        summary: product.summary,
        description: product.description,
        highlights: product.highlights.join("\n"),
        specs: specsToText(product.specs as Record<string, unknown>),
        material: product.material ?? "",
        warrantyMonths: product.warranty_months,
        widthCm: product.width_cm?.toString() ?? "",
        heightCm: product.height_cm?.toString() ?? "",
        depthCm: product.depth_cm?.toString() ?? "",
        weightKg: product.weight_kg?.toString() ?? "",
        powerWatts: product.power_watts?.toString() ?? "",
        annualKwh: product.annual_kwh?.toString() ?? "",
        energyStars: product.energy_star_rating?.toString() ?? "",
        gstRate: String(Number(product.gst_rate)) as ProductFormInput["gstRate"],
        hsnCode: product.hsn_code,
        isLargeItem: product.is_large_item,
        isFeatured: product.is_featured,
        isActive: product.is_active,
        isDemo: product.is_demo,
        variants: [...product.product_variants]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((v) => ({ id: v.id, sku: v.sku, name: v.name, price: paiseToRupees(Number(v.price_paise)), mrp: paiseToRupees(v.mrp_paise === null ? null : Number(v.mrp_paise)), stock: v.stock })),
      }
    : {
        name: "",
        slug: "",
        brandId: "",
        categoryId: "",
        warrantyMonths: 12,
        gstRate: "18",
        hsnCode: "",
        isActive: false,
        variants: [{ sku: "", name: "Standard", price: "", mrp: "", stock: 0 }],
      };

  return (
    <div className="space-y-6">
      <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> Products
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{product ? product.name : "New product"}</h1>
        {product?.is_active && (
          <Link href={`/p/${product.slug}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            View in shop <ExternalLink className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      <ProductForm initial={initial} brands={brands ?? []} categories={categories ?? []} />
      {product && <ProductImages productId={product.id} images={[...product.product_images].sort((a, b) => a.sort_order - b.sort_order)} />}
    </div>
  );
}
