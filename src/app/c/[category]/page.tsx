import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { categories, getCategory, getDepartment } from "@/config/categories";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { BrowseView } from "@/components/catalog/browse-view";
import { ProductGridSkeleton } from "@/components/product/product-grid";
import { parseBrowseParams } from "@/lib/validation/browse";

// Pages read params before streaming; navigations may block briefly (statically generated for known slugs).
export const instant = false;

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/c/[category]">): Promise<Metadata> {
  const category = getCategory((await params).category);
  if (!category) return {};
  return {
    title: category.name,
    description: category.description,
    alternates: { canonical: `/c/${category.slug}` },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/c/[category]">) {
  const category = getCategory((await params).category);
  if (!category) notFound();
  const department = getDepartment(category.department)!;

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: department.name, href: `/d/${department.id}` }, { label: category.name }]} />
      <header className="mt-4 mb-8 max-w-2xl">
        <h1 className="text-3xl font-bold sm:text-4xl">{category.name}</h1>
        <p className="mt-2 text-muted">{category.description}</p>
      </header>
      <Suspense fallback={<ProductGridSkeleton className="lg:ml-[18rem]" />}>
        <CategoryResults slug={category.slug} showSize={Boolean(category.sizeFilter)} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoryResults({
  slug,
  showSize,
  searchParams,
}: {
  slug: string;
  showSize: boolean;
  searchParams: PageProps<"/c/[category]">["searchParams"];
}) {
  const query = parseBrowseParams(await searchParams, { category: slug });
  return <BrowseView query={query} basePath={`/c/${slug}`} showSize={showSize} />;
}
