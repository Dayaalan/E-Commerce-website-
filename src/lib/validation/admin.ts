import { z } from "zod";
import { rupeesToPaise } from "@/lib/admin-format";

const rupees = (label: string) =>
  z.union([z.string(), z.number()]).transform((v, ctx) => {
    const p = rupeesToPaise(v);
    if (p === null || p <= 0) {
      ctx.addIssue({ code: "custom", message: `Enter ${label} in rupees` });
      return z.NEVER;
    }
    return p;
  });
const optionalRupees = (label: string) =>
  z
    .union([z.string(), z.number(), z.null()])
    .optional()
    .transform((v, ctx) => {
      if (v === null || v === undefined || String(v).trim() === "") return null;
      const p = rupeesToPaise(v);
      if (p === null || p <= 0) {
        ctx.addIssue({ code: "custom", message: `Enter ${label} in rupees` });
        return z.NEVER;
      }
      return p;
    });
const optionalNumber = (min: number, max: number) =>
  z
    .union([z.string(), z.number(), z.null()])
    .optional()
    .transform((v, ctx) => {
      if (v === null || v === undefined || String(v).trim() === "") return null;
      const n = Number(v);
      if (!Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `Enter a number from ${min} to ${max}` });
        return z.NEVER;
      }
      return n;
    });
const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const variantFormSchema = z
  .object({
    id: z.uuid().optional().or(z.literal("")),
    sku: z.string().trim().min(2, "Enter a SKU").max(40).regex(/^[A-Z0-9-]+$/i, "Letters, numbers and dashes only"),
    name: z.string().trim().min(1).max(60).default("Standard"),
    price: rupees("the price"),
    mrp: optionalRupees("the MRP"),
    stock: z.coerce.number().int("Whole number").min(0).max(100000),
  })
  .refine((v) => v.mrp === null || v.mrp >= v.price, { message: "MRP must be the printed MRP, not below the price", path: ["mrp"] });

export const GST_RATES = ["0", "5", "12", "18", "28"] as const;

export const productFormSchema = z.object({
  id: z.uuid().optional().or(z.literal("")),
  name: z.string().trim().min(2, "Enter a name").max(160),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes"),
  brandId: z.uuid("Choose a brand"),
  categoryId: z.uuid("Choose a category"),
  summary: optionalText(300),
  description: optionalText(4000),
  highlights: optionalText(1200),
  specs: optionalText(4000),
  material: optionalText(60),
  warrantyMonths: z.coerce.number().int().min(0).max(240),
  widthCm: optionalNumber(1, 9999),
  heightCm: optionalNumber(1, 9999),
  depthCm: optionalNumber(1, 9999),
  weightKg: optionalNumber(0.1, 9999),
  powerWatts: optionalNumber(0, 100000),
  annualKwh: optionalNumber(0, 100000),
  energyStars: optionalNumber(1, 5),
  gstRate: z.enum(GST_RATES),
  hsnCode: z.string().trim().regex(/^[0-9]{4,8}$/, "4 to 8 digits"),
  isLargeItem: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  isDemo: z.boolean().default(false),
  variants: z
    .array(variantFormSchema)
    .min(1, "Add at least one variant")
    .max(20)
    .refine((vs) => new Set(vs.map((v) => v.sku.toUpperCase())).size === vs.length, "SKUs must be unique"),
});
export type ProductFormInput = z.input<typeof productFormSchema>;
export type ProductFormData = z.output<typeof productFormSchema>;

export const stockUpdateSchema = z
  .array(z.object({ variantId: z.uuid(), stock: z.coerce.number().int().min(0).max(100000) }))
  .min(1)
  .max(200);

const isoDateTime = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date" });
      return z.NEVER;
    }
    return d.toISOString();
  });

export const couponFormSchema = z
  .object({
    id: z.uuid().optional().or(z.literal("")),
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,20}$/, "4 to 20 letters or numbers"),
    description: z.string().trim().min(3, "Describe the offer").max(160),
    type: z.enum(["percent", "flat"]),
    value: z.string().trim(),
    minOrder: optionalRupees("the minimum order"),
    maxDiscount: optionalRupees("the maximum discount"),
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    usageLimit: optionalNumber(1, 1_000_000),
    perUserLimit: z.coerce.number().int().min(1).max(100),
    isActive: z.boolean().default(true),
  })
  .transform((c, ctx) => {
    let value: number | null = null;
    if (c.type === "percent") {
      const n = Number(c.value);
      if (Number.isInteger(n) && n >= 1 && n <= 90) value = n;
      else ctx.addIssue({ code: "custom", message: "Percent must be 1 to 90", path: ["value"] });
    } else {
      value = rupeesToPaise(c.value);
      if (!value) ctx.addIssue({ code: "custom", message: "Enter the discount in rupees", path: ["value"] });
    }
    if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) ctx.addIssue({ code: "custom", message: "End must be after start", path: ["endsAt"] });
    return { ...c, value: value ?? 0 };
  });
export type CouponFormInput = z.input<typeof couponFormSchema>;

export const bannerFormSchema = z.object({
  id: z.uuid().optional().or(z.literal("")),
  title: z.string().trim().min(2).max(80),
  subtitle: optionalText(160),
  imageUrl: z
    .string()
    .trim()
    .refine((v) => v.startsWith("/") || /^https:\/\//.test(v), "Use an https:// link or a site path like /images/x.svg"),
  imageAlt: z.string().trim().min(2, "Describe the image").max(160),
  href: z
    .string()
    .trim()
    .refine((v) => v.startsWith("/") && !v.startsWith("//"), "Link to a page on this site, like /c/televisions"),
  ctaLabel: z.string().trim().min(2).max(30),
  sortOrder: z.coerce.number().int().min(0).max(100),
  isActive: z.boolean().default(true),
  startsAt: isoDateTime,
  endsAt: isoDateTime,
});
export type BannerFormInput = z.input<typeof bannerFormSchema>;

export const ORDER_ADMIN_STATUSES = ["packed", "shipped", "out_for_delivery", "delivered", "ready_for_pickup", "picked_up", "returned"] as const;
export const orderStatusUpdateSchema = z.object({
  orderId: z.uuid(),
  status: z.enum(ORDER_ADMIN_STATUSES),
  note: z.string().trim().max(300).optional().default(""),
});

export const returnUpdateSchema = z.object({
  returnId: z.uuid(),
  status: z.enum(["approved", "rejected", "picked_up", "refunded"]),
});

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
