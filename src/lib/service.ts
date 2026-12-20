import type { Database } from "@/types/database";

export type ServiceStatus = Database["public"]["Enums"]["service_status"];

export const SERVICE_STATUS_LABEL: Record<ServiceStatus, string> = {
  open: "Received",
  scheduled: "Visit scheduled",
  in_progress: "Being repaired",
  resolved: "Resolved",
  cancelled: "Cancelled",
};

/** Where a service request can move next (admin buttons). */
export const SERVICE_NEXT: Record<ServiceStatus, ServiceStatus[]> = {
  open: ["scheduled", "cancelled"],
  scheduled: ["in_progress", "resolved", "cancelled"],
  in_progress: ["resolved"],
  resolved: [],
  cancelled: [],
};

export const serviceTone = (s: ServiceStatus): "success" | "warning" | "primary" | "neutral" =>
  s === "resolved" ? "success" : s === "cancelled" ? "neutral" : s === "open" ? "warning" : "primary";
