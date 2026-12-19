import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { BrowseView } from "@/components/catalog/browse-view";
import { ProductGridSkeleton } from "@/components/product/product-grid";
import { parseBrowseParams } from "@/lib/validation/browse";

export const metadata: Metadata = {
  title: "Search",
  robots: { index: false, follow: true },
};

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: "Search" }]} />
      <Suspense fallback={<><h1 className="mt-4 mb-8 text-3xl font-bold">Search</h1><ProductGridSkeleton /></>}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchResults({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const query = parseBrowseParams(await searchParams);
  return (
    <>
      <header className="mt-4 mb-8">
        <h1 className="text-3xl font-bold sm:text-4xl">{query.q ? <>Results for &ldquo;{query.q}&rdquo;</> : "All products"}</h1>
        {query.q && <p className="mt-2 text-sm text-muted">We also match close spellings, so &ldquo;frige&rdquo; finds fridges.</p>}
      </header>
      <BrowseView query={query} basePath="/search" showSize />
    </>
  );
}
