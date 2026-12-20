import Link from "next/link";
import { Phone } from "lucide-react";
import { adminSession } from "@/lib/auth";
import { setVisitHandled } from "@/lib/actions/admin";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/admin/action-button";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Store visits" };
const when = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

export default async function AdminVisits() {
  const { supabase } = await adminSession();
  const since = daysAgo(2);
  const { data: visits } = await supabase
    .from("store_visits")
    .select("id, name, phone, visit_at, note, handled_at, created_at, product:products(name, slug)")
    .gte("visit_at", since)
    .order("visit_at")
    .limit(200);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Store visits</h1>
        <p className="mt-1 text-sm text-muted">Showroom bookings from the last two days onwards. Call each customer to confirm, then mark it handled.</p>
      </div>
      <ul className="space-y-3">
        {(visits ?? []).map((v) => (
          <li key={v.id} className="rounded-2xl border border-border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {when.format(new Date(v.visit_at))}
                  {v.handled_at ? <Badge variant="success">Handled</Badge> : <Badge variant="warning">To confirm</Badge>}
                </p>
                <p className="mt-1">
                  {v.name} ·{" "}
                  <a href={`tel:${v.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                    <Phone className="size-3.5" aria-hidden="true" /> {v.phone}
                  </a>
                </p>
                {v.product && (
                  <p className="mt-1 text-sm">
                    Wants to see{" "}
                    <Link href={`/p/${v.product.slug}`} className="text-primary hover:underline">
                      {v.product.name}
                    </Link>
                  </p>
                )}
                {v.note && <p className="mt-1 text-sm text-muted">“{v.note}”</p>}
              </div>
              <ActionButton size="sm" variant="secondary" action={setVisitHandled.bind(null, v.id, !v.handled_at)}>
                {v.handled_at ? "Mark to confirm" : "Mark handled"}
              </ActionButton>
            </div>
          </li>
        ))}
        {!visits?.length && <li className="rounded-2xl border border-dashed p-10 text-center text-muted">No upcoming visits.</li>}
      </ul>
    </div>
  );
}
