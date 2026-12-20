"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { adminSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CATALOG_TAG } from "@/lib/catalog";
import { cancelAndRefund } from "@/lib/orders";
import { getRazorpayConfig, refundPayment } from "@/lib/razorpay";
import { buildSearchText, linesToList, parseSpecs, slugify } from "@/lib/admin-format";
import {
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  bannerFormSchema,
  couponFormSchema,
  orderStatusUpdateSchema,
  productFormSchema,
  returnUpdateSchema,
  stockUpdateSchema,
  type BannerFormInput,
  type CouponFormInput,
  type ProductFormInput,
} from "@/lib/validation/admin";

export type AdminResult = { ok: true; message?: string; id?: string } | { ok: false; message: string };

const first = (e: z.ZodError) => e.issues[0] ? `${e.issues[0].path.join(".") ? `${e.issues[0].path.join(".")}: ` : ""}${e.issues[0].message}` : "Check the form";
const uuid = z.uuid();

/* ---------------- Orders ---------------- */

export async function setOrderStatus(input: unknown): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const p = orderStatusUpdateSchema.safeParse(input);
  if (!p.success) return { ok: false, message: first(p.error) };
  const { error } = await supabase.rpc("admin_set_order_status", { p_order_id: p.data.orderId, p_status: p.data.status, p_note: p.data.note || undefined });
  if (error) return { ok: false, message: /invalid_transition/.test(error.message) ? "That status change isn't allowed from the current status." : "Couldn't update the order." };
  revalidatePath(`/admin/orders/${p.data.orderId}`);
  revalidatePath(`/account/orders/${p.data.orderId}`);
  return { ok: true, message: "Status updated" };
}

export async function adminCancelOrder(input: unknown): Promise<AdminResult> {
  await adminSession();
  const p = z.object({ orderId: uuid, reason: z.string().trim().min(3, "Give a reason").max(300) }).safeParse(input);
  if (!p.success) return { ok: false, message: first(p.error) };
  const res = await cancelAndRefund(p.data.orderId, `Cancelled by shop: ${p.data.reason}`);
  revalidatePath(`/admin/orders/${p.data.orderId}`);
  updateTag(CATALOG_TAG);
  if (!res.ok) return { ok: false, message: res.message ?? "Couldn't cancel." };
  return { ok: true, message: res.refunded ? "Cancelled and refund started" : "Cancelled" };
}

/** Retries the refund for a cancelled order that was paid online. */
export async function retryRefund(orderId: string): Promise<AdminResult> {
  await adminSession();
  if (!uuid.safeParse(orderId).success) return { ok: false, message: "Unknown order" };
  const res = await cancelAndRefund(orderId, "Refund retried by shop");
  revalidatePath(`/admin/orders/${orderId}`);
  return res.refunded ? { ok: true, message: "Refund started" } : { ok: false, message: getRazorpayConfig() ? "The refund failed again. Check the Razorpay dashboard." : "Razorpay keys are not set, so refund it from the Razorpay dashboard and mark it there." };
}

export async function updateReturn(input: unknown): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const p = returnUpdateSchema.safeParse(input);
  if (!p.success) return { ok: false, message: first(p.error) };

  const { data: ret } = await supabase
    .from("returns")
    .select("id, status, order_item_id, order_items!inner(order_id, line_total_paise, discount_paise, orders!inner(id, payment_status, payment_method, razorpay_payment_id, status))")
    .eq("id", p.data.returnId)
    .maybeSingle();
  if (!ret) return { ok: false, message: "Return not found" };
  const item = ret.order_items;
  const order = item.orders;
  let note: string | undefined;

  if (p.data.status === "refunded") {
    const amount = Number(item.line_total_paise) - Number(item.discount_paise);
    if (order.payment_method === "razorpay" && order.payment_status === "paid" && order.razorpay_payment_id) {
      if (!getRazorpayConfig()) return { ok: false, message: "Razorpay keys are not set. Refund from the Razorpay dashboard first." };
      try {
        await refundPayment(order.razorpay_payment_id, amount);
      } catch {
        return { ok: false, message: "Razorpay refused the refund. Check the payment in the Razorpay dashboard." };
      }
      note = "Refund started to the original payment method";
    } else {
      note = "Refund to be paid by UPI or bank transfer (cash on delivery order)";
    }
  }

  const { error } = await supabase.from("returns").update({ status: p.data.status, updated_at: new Date().toISOString() }).eq("id", ret.id);
  if (error) return { ok: false, message: "Couldn't update the return." };

  const admin = createAdminClient();
  if (note) await admin.from("order_events").insert({ order_id: order.id, status: order.status, note });
  if (p.data.status === "refunded") {
    // All items refunded: close the order as returned.
    const { data: items } = await admin.from("order_items").select("id, returns(status)").eq("order_id", order.id);
    const allRefunded = (items ?? []).every((i) => (Array.isArray(i.returns) ? i.returns[0]?.status : (i.returns as { status: string } | null)?.status) === "refunded");
    if (allRefunded && order.status === "delivered") {
      await supabase.rpc("admin_set_order_status", { p_order_id: order.id, p_status: "returned", p_note: "All items returned" });
      if (order.payment_method === "razorpay") await admin.rpc("mark_refunded", { p_order_id: order.id });
    }
  }
  revalidatePath(`/admin/orders/${order.id}`);
  revalidatePath(`/account/orders/${order.id}`);
  return { ok: true, message: "Return updated" };
}

/* ---------------- Products ---------------- */

export async function saveProduct(input: ProductFormInput): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const p = productFormSchema.safeParse(input);
  if (!p.success) return { ok: false, message: first(p.error) };
  const f = p.data;

  const [{ data: brand }, { data: category }] = await Promise.all([
    supabase.from("brands").select("name").eq("id", f.brandId).maybeSingle(),
    supabase.from("categories").select("name").eq("id", f.categoryId).maybeSingle(),
  ]);
  if (!brand || !category) return { ok: false, message: "Choose a brand and category" };

  const specs = parseSpecs(f.specs);
  const highlights = linesToList(f.highlights);
  const row = {
    name: f.name,
    slug: f.slug,
    brand_id: f.brandId,
    category_id: f.categoryId,
    summary: f.summary,
    description: f.description,
    highlights,
    specs,
    material: f.material || null,
    warranty_months: f.warrantyMonths,
    width_cm: f.widthCm,
    height_cm: f.heightCm,
    depth_cm: f.depthCm,
    weight_kg: f.weightKg,
    power_watts: f.powerWatts,
    annual_kwh: f.annualKwh,
    energy_star_rating: f.energyStars,
    gst_rate: Number(f.gstRate),
    hsn_code: f.hsnCode,
    is_large_item: f.isLargeItem,
    is_featured: f.isFeatured,
    is_active: f.isActive,
    is_demo: f.isDemo,
    search_text: buildSearchText({ brandName: brand.name, categoryName: category.name, material: f.material, highlights, specs }),
  };

  const saved = f.id
    ? await supabase.from("products").update(row).eq("id", f.id).select("id").single()
    : await supabase.from("products").insert(row).select("id").single();
  if (saved.error || !saved.data) {
    return { ok: false, message: saved.error?.code === "23505" ? "That web address (slug) is already used by another product." : "Couldn't save the product." };
  }
  const productId = saved.data.id;

  // Variants: update existing, insert new, delete removed (only when never ordered).
  const { data: existing } = await supabase.from("product_variants").select("id").eq("product_id", productId);
  const keep = new Set(f.variants.map((v) => v.id).filter(Boolean));
  const removed = (existing ?? []).map((v) => v.id).filter((id) => !keep.has(id));
  if (removed.length) {
    const { error } = await supabase.from("product_variants").delete().in("id", removed);
    if (error) return { ok: false, message: "A removed variant has orders, so it can't be deleted. Set its stock to 0 instead." };
  }
  for (const [i, v] of f.variants.entries()) {
    const vr = {
      product_id: productId,
      sku: v.sku.toUpperCase(),
      name: v.name,
      price_paise: v.price,
      mrp_paise: v.mrp,
      stock: v.stock,
      is_default: i === 0,
      sort_order: i,
    };
    const { error } = v.id ? await supabase.from("product_variants").update(vr).eq("id", v.id) : await supabase.from("product_variants").insert(vr);
    if (error) return { ok: false, message: error.code === "23505" ? `SKU ${vr.sku} is already used.` : `Couldn't save variant ${vr.sku}.` };
  }

  updateTag(CATALOG_TAG);
  revalidatePath("/admin/products");
  return { ok: true, id: productId, message: "Saved" };
}

export async function uploadProductImage(formData: FormData): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const productId = String(formData.get("productId") ?? "");
  const alt = String(formData.get("alt") ?? "").trim().slice(0, 160);
  const file = formData.get("file");
  if (!uuid.safeParse(productId).success) return { ok: false, message: "Save the product first" };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose an image" };
  if (!IMAGE_TYPES.includes(file.type as (typeof IMAGE_TYPES)[number])) return { ok: false, message: "Use a JPG, PNG or WebP image" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, message: "Images must be 2 MB or smaller" };
  if (alt.length < 3) return { ok: false, message: "Describe the image for screen readers" };

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `products/${productId}/${randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) return { ok: false, message: "Upload failed. Check that the product-images bucket exists (latest migration)." };
  const url = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  const { count } = await supabase.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", productId);
  const { error } = await supabase.from("product_images").insert({ product_id: productId, url, alt, sort_order: count ?? 0 });
  if (error) return { ok: false, message: "Couldn't save the image." };
  updateTag(CATALOG_TAG);
  revalidatePath(`/admin/products/${productId}`);
  return { ok: true, message: "Image added" };
}

export async function deleteProductImage(imageId: string): Promise<AdminResult> {
  const { supabase } = await adminSession();
  if (!uuid.safeParse(imageId).success) return { ok: false, message: "Unknown image" };
  const { data: img } = await supabase.from("product_images").delete().eq("id", imageId).select("url, product_id").maybeSingle();
  if (!img) return { ok: false, message: "Couldn't delete the image." };
  const marker = "/object/public/product-images/";
  if (img.url.includes(marker)) await supabase.storage.from("product-images").remove([img.url.split(marker)[1]!]);
  updateTag(CATALOG_TAG);
  revalidatePath(`/admin/products/${img.product_id}`);
  return { ok: true, message: "Image removed" };
}

/* ---------------- Stock ---------------- */

export async function updateStock(input: unknown): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const p = stockUpdateSchema.safeParse(input);
  if (!p.success) return { ok: false, message: first(p.error) };
  for (const s of p.data) {
    const { error } = await supabase.from("product_variants").update({ stock: s.stock }).eq("id", s.variantId);
    if (error) return { ok: false, message: "Couldn't save stock." };
  }
  updateTag(CATALOG_TAG);
  revalidatePath("/admin/stock");
  return { ok: true, message: `Saved ${p.data.length} change${p.data.length === 1 ? "" : "s"}` };
}

/* ---------------- Coupons ---------------- */

export async function saveCoupon(input: CouponFormInput): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const p = couponFormSchema.safeParse(input);
  if (!p.success) return { ok: false, message: first(p.error) };
  const c = p.data;
  const row = {
    code: c.code,
    description: c.description,
    type: c.type,
    value: c.value,
    min_order_paise: c.minOrder ?? 0,
    max_discount_paise: c.type === "percent" ? c.maxDiscount : null,
    starts_at: c.startsAt ?? new Date().toISOString(),
    ends_at: c.endsAt,
    usage_limit: c.usageLimit,
    per_user_limit: c.perUserLimit,
    is_active: c.isActive,
  };
  const { error } = c.id ? await supabase.from("coupons").update(row).eq("id", c.id) : await supabase.from("coupons").insert(row);
  if (error) return { ok: false, message: error.code === "23505" ? "That code already exists." : "Couldn't save the coupon." };
  revalidatePath("/admin/coupons");
  return { ok: true, message: "Coupon saved" };
}

export async function setCouponActive(id: string, active: boolean): Promise<AdminResult> {
  const { supabase } = await adminSession();
  if (!uuid.safeParse(id).success) return { ok: false, message: "Unknown coupon" };
  const { error } = await supabase.from("coupons").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't update the coupon." };
  revalidatePath("/admin/coupons");
  return { ok: true };
}

/* ---------------- Banners ---------------- */

export async function saveBanner(input: BannerFormInput): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const p = bannerFormSchema.safeParse(input);
  if (!p.success) return { ok: false, message: first(p.error) };
  const b = p.data;
  const row = {
    title: b.title,
    subtitle: b.subtitle || null,
    image_url: b.imageUrl,
    image_alt: b.imageAlt,
    href: b.href,
    cta_label: b.ctaLabel,
    sort_order: b.sortOrder,
    is_active: b.isActive,
    starts_at: b.startsAt,
    ends_at: b.endsAt,
  };
  const { error } = b.id ? await supabase.from("banners").update(row).eq("id", b.id) : await supabase.from("banners").insert(row);
  if (error) return { ok: false, message: "Couldn't save the banner." };
  updateTag(CATALOG_TAG);
  revalidatePath("/admin/banners");
  return { ok: true, message: "Banner saved" };
}

export async function deleteBanner(id: string): Promise<AdminResult> {
  const { supabase } = await adminSession();
  if (!uuid.safeParse(id).success) return { ok: false, message: "Unknown banner" };
  const { error } = await supabase.from("banners").delete().eq("id", id);
  if (error) return { ok: false, message: "Couldn't delete the banner." };
  updateTag(CATALOG_TAG);
  revalidatePath("/admin/banners");
  return { ok: true, message: "Banner deleted" };
}

/* ---------------- Reviews ---------------- */

export async function setReviewPublished(id: string, published: boolean): Promise<AdminResult> {
  const { supabase } = await adminSession();
  if (!uuid.safeParse(id).success) return { ok: false, message: "Unknown review" };
  const { error } = await supabase.from("reviews").update({ is_published: published }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't update the review." };
  updateTag(CATALOG_TAG);
  revalidatePath("/admin/reviews");
  return { ok: true };
}

export async function createBrand(name: string): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const n = z.string().trim().min(2).max(60).safeParse(name);
  if (!n.success) return { ok: false, message: "Brand name must be 2 to 60 characters" };
  const slug = slugify(n.data);
  const { data, error } = await supabase.from("brands").insert({ name: n.data, slug }).select("id").single();
  if (error) return { ok: false, message: error.code === "23505" ? "That brand already exists" : "Couldn't add the brand" };
  return { ok: true, id: data.id, message: "Brand added" };
}

export async function setVisitHandled(id: string, handled: boolean): Promise<AdminResult> {
  const { supabase } = await adminSession();
  if (!uuid.safeParse(id).success) return { ok: false, message: "Unknown visit" };
  const { error } = await supabase.from("store_visits").update({ handled_at: handled ? new Date().toISOString() : null }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't update the visit." };
  revalidatePath("/admin/visits");
  return { ok: true };
}

const SERVICE_STATUSES = ["open", "scheduled", "in_progress", "resolved", "cancelled"] as const;

export async function setServiceStatus(id: string, status: string): Promise<AdminResult> {
  const { supabase } = await adminSession();
  const s = z.enum(SERVICE_STATUSES).safeParse(status);
  if (!uuid.safeParse(id).success || !s.success) return { ok: false, message: "Unknown request" };
  const { error } = await supabase.from("service_requests").update({ status: s.data }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't update the request." };
  revalidatePath("/admin/service");
  return { ok: true };
}
