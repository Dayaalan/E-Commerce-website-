import { z } from "zod";

export const visitSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{10,15}$/, "Enter a 10-digit mobile number"),
  date: z.iso.date("Pick a day"),
  slot: z.string().regex(/^([01][0-9]|2[0-3]):[03]0$/, "Pick a time"),
  note: z.string().trim().max(500, "Keep the note under 500 characters").optional().default(""),
  productSlug: z.string().trim().max(200).optional().default(""),
  /** Honeypot: people never see or fill this field. */
  website: z.string().max(0).optional().default(""),
});
export type VisitInput = z.input<typeof visitSchema>;
