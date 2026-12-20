import { z } from "zod";

export const serviceRequestSchema = z.object({
  orderItemId: z.uuid(),
  issue: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(1000, "Keep it under 1000 characters"),
  preferredDate: z.union([z.iso.date(), z.literal("")]).optional().default(""),
});
export type ServiceRequestInput = z.input<typeof serviceRequestSchema>;
