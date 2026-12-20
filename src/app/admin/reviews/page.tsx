import Link from "next/link";
import { Star } from "lucide-react";
import { adminSession } from "@/lib/auth";
import { setReviewPublished } from "@/lib/actions/admin";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/admin/action-button";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Reviews" };
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function AdminReviews() {
  const { supabase } = await adminSession();
  const { data: reviews } = await supabase
    .from("reviews")
    .select("id, rating, title, body, author_name, is_published, created_at, product:products(id, name, slug)")
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reviews</h1>
        <p className="mt-1 text-sm text-muted">Only customers who received the product can review it. Hide abusive or off-topic reviews; never edit what customers wrote.</p>
      </div>
      <ul className="space-y-3">
        {(reviews ?? []).map((r) => (
          <li key={r.id} className="rounded-2xl border border-border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2">
                  <span className="flex" aria-label={`${r.rating} out of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className={n <= r.rating ? "size-4 fill-warning text-warning" : "size-4 text-border-strong"} aria-hidden="true" />
                    ))}
                  </span>
                  {r.is_published ? <Badge variant="success">Published</Badge> : <Badge>Hidden</Badge>}
                </p>
                {r.title && <p className="mt-1 font-semibold">{r.title}</p>}
                {r.body && <p className="mt-1 text-sm">{r.body}</p>}
                <p className="mt-1 text-xs text-muted">
                  {r.author_name} on{" "}
                  <Link href={`/admin/products/${r.product?.id}`} className="text-primary hover:underline">
                    {r.product?.name}
                  </Link>{" "}
                  · {date.format(new Date(r.created_at))}
                </p>
              </div>
              <ActionButton size="sm" variant="secondary" action={setReviewPublished.bind(null, r.id, !r.is_published)}>
                {r.is_published ? "Hide" : "Publish"}
              </ActionButton>
            </div>
          </li>
        ))}
        {!reviews?.length && <li className="rounded-2xl border border-dashed p-10 text-center text-muted">No reviews yet.</li>}
      </ul>
    </div>
  );
}
