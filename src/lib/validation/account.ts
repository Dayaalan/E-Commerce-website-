import { z } from "zod";
import { STATE_NAMES } from "@/config/gst-states";

export const emailSchema = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase().max(254),
  next: z.string().optional(),
});

/** Only allow same-site relative redirects ("/account", not "//evil.com" or "https://..."). */
export function safeNext(next: string | null | undefined, fallback = "/account"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(\+91)?[6-9][0-9]{9}$/, "Enter a valid 10-digit Indian mobile number"));

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name").max(120),
  phone: z.union([z.literal(""), phone]).optional(),
});

export const addressSchema = z.object({
  id: z.uuid().optional(),
  label: z.string().trim().min(1).max(40).default("Home"),
  fullName: z.string().trim().min(2, "Enter the recipient's name").max(120),
  phone,
  line1: z.string().trim().min(3, "Enter house / flat and street").max(200),
  line2: z.string().trim().max(200).optional().default(""),
  landmark: z.string().trim().max(120).optional().default(""),
  city: z.string().trim().min(2, "Enter the town or city").max(80),
  state: z.enum(STATE_NAMES, "Choose a state"),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit pincode"),
  isDefault: z.boolean().default(false),
});

export type AddressInput = z.input<typeof addressSchema>;
export type Address = z.output<typeof addressSchema> & { id: string };
