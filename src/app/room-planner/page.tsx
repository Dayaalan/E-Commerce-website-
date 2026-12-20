import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { RoomPlanner, type PlannerProduct } from "@/components/planner/room-planner";
import { Skeleton } from "@/components/ui/skeleton";
import { baseQuery, browseProducts } from "@/lib/catalog";
import { isPlannable } from "@/lib/room";

export const metadata: Metadata = {
  title: "Room planner",
  description: "Plan your room with our furniture and appliances at their real sizes before you buy.",
  alternates: { canonical: "/room-planner" },
};

async function products(): Promise<PlannerProduct[]> {
  const [furniture, appliances] = await Promise.all([
    browseProducts(baseQuery({ department: "furniture", pageSize: 100 })),
    browseProducts(baseQuery({ department: "appliances", pageSize: 100 })),
  ]);
  return [...furniture.items, ...appliances.items]
    .filter(isPlannable)
    .map((p) => ({ id: p.id, slug: p.slug, name: p.name, categoryName: p.categoryName, w: p.widthCm!, d: p.depthCm!, pricePaise: p.pricePaise }));
}

export default async function RoomPlannerPage({ searchParams }: PageProps<"/room-planner">) {
  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: "Room planner" }]} />
      <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Room planner</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Enter your room size and arrange our furniture and appliances at their real sizes. Everything is saved on this device only.
      </p>
      <Suspense fallback={<Skeleton className="mt-8 h-[32rem]" />}>
        <Planner searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Planner({ searchParams }: { searchParams: PageProps<"/room-planner">["searchParams"] }) {
  const [list, params] = await Promise.all([products(), searchParams]);
  const add = typeof params.add === "string" ? params.add : undefined;
  return <RoomPlanner products={list} addSlug={add} />;
}
