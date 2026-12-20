import { adminSession } from "@/lib/auth";
import { deleteBanner } from "@/lib/actions/admin";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/admin/action-button";
import { toLocalInput } from "@/components/admin/datetime";
import { BannerForm } from "./banner-form";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Banners" };

export default async function AdminBanners() {
  const { supabase } = await adminSession();
  const { data: banners } = await supabase.from("banners").select("*").order("sort_order");
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Home page banners</h1>
        <p className="mt-1 text-sm text-muted">Shown on the home page in order. Use honest offers only; no fake countdowns.</p>
      </div>
      <BannerForm />
      <ul className="space-y-3">
        {(banners ?? []).map((b) => (
          <li key={b.id} className="rounded-2xl border border-border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-semibold">
                  {b.title} {b.is_active ? <Badge variant="success">Live</Badge> : <Badge>Off</Badge>}
                </p>
                {b.subtitle && <p className="text-sm text-muted">{b.subtitle}</p>}
                <p className="mt-1 text-xs text-muted">
                  Order {b.sort_order} · links to {b.href} · button &ldquo;{b.cta_label}&rdquo;
                </p>
              </div>
              <ActionButton size="sm" variant="ghost" confirm="Delete this banner?" action={deleteBanner.bind(null, b.id)}>
                Delete
              </ActionButton>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm font-medium text-primary">Edit</summary>
              <BannerForm
                initial={{
                  id: b.id,
                  title: b.title,
                  subtitle: b.subtitle ?? "",
                  imageUrl: b.image_url,
                  imageAlt: b.image_alt,
                  href: b.href,
                  ctaLabel: b.cta_label,
                  sortOrder: b.sort_order,
                  isActive: b.is_active,
                  startsAt: toLocalInput(b.starts_at),
                  endsAt: toLocalInput(b.ends_at),
                }}
              />
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
