import Link from "next/link";
import { adminSession } from "@/lib/auth";
import { setServiceStatus } from "@/lib/actions/admin";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/admin/action-button";
import { SERVICE_NEXT, SERVICE_STATUS_LABEL, serviceTone } from "@/lib/service";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Service requests" };
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function AdminService() {
  const { supabase } = await adminSession();
  const { data: requests } = await supabase
    .from("service_requests")
    .select("id, issue, preferred_date, status, created_at, item:order_items(product_name, variant_name, order:orders(id, order_number, shipping_address))")
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Service requests</h1>
        <p className="mt-1 text-sm text-muted">Repairs and installation help raised from My Appliances. Move each one along as you schedule and finish the visit.</p>
      </div>
      <ul className="space-y-3">
        {(requests ?? []).map((r) => {
          const contact = r.item?.order?.shipping_address as { fullName?: string; phone?: string } | null;
          return (
            <li key={r.id} className="rounded-2xl border border-border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {r.item?.product_name}
                    {r.item?.variant_name && <span className="font-normal text-muted">({r.item.variant_name})</span>}
                    <Badge variant={serviceTone(r.status)}>{SERVICE_STATUS_LABEL[r.status]}</Badge>
                  </p>
                  <p className="mt-1 text-sm">{r.issue}</p>
                  <p className="mt-1 text-xs text-muted">
                    Raised {date.format(new Date(r.created_at))}
                    {r.preferred_date && ` · prefers ${date.format(new Date(`${r.preferred_date}T00:00:00+05:30`))}`}
                    {contact?.fullName && ` · ${contact.fullName}`}
                    {contact?.phone && ` · ${contact.phone}`}
                    {r.item?.order && (
                      <>
                        {" · "}
                        <Link href={`/admin/orders/${r.item.order.id}`} className="text-primary hover:underline">
                          {r.item.order.order_number}
                        </Link>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_NEXT[r.status].map((s) => (
                    <ActionButton key={s} size="sm" variant={s === "cancelled" ? "ghost" : "secondary"} action={setServiceStatus.bind(null, r.id, s)}>
                      {SERVICE_STATUS_LABEL[s]}
                    </ActionButton>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
        {!requests?.length && <li className="rounded-2xl border border-dashed p-10 text-center text-muted">No service requests yet.</li>}
      </ul>
    </div>
  );
}
