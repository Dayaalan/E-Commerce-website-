import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { Skeleton } from "@/components/ui/skeleton";

// Admin pages are per-request (session + live data); navigations may block.
export const instant = false;

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

async function AdminGate({ children }: { children: React.ReactNode }) {
  await connection();
  await requireAdmin();
  return <>{children}</>;
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-10 lg:py-10">
      <aside className="lg:sticky lg:top-[calc(var(--header-height)+4rem)] lg:self-start">
        <p className="mb-2 hidden px-3 text-xs font-semibold tracking-wider text-muted uppercase lg:block">Shop admin</p>
        <Suspense fallback={<AdminNav static />}>
          <AdminNav />
        </Suspense>
      </aside>
      <div className="min-w-0">
        <Suspense fallback={<Skeleton className="h-96" />}>
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </div>
    </div>
  );
}
