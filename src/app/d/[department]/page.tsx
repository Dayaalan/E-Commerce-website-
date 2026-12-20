import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { categoriesFor, departments, getDepartment, type Department } from "@/config/categories";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { BrowseView } from "@/components/catalog/browse-view";
import { ProductGridSkeleton } from "@/components/product/product-grid";
import { parseBrowseParams } from "@/lib/validation/browse";

// Pages read params before streaming; navigations may block briefly (statically generated for known slugs).
export const instant = false;

export function generateStaticParams() {
  return departments.map((d) => ({ department: d.id }));
}

export async function generateMetadata({ params }: PageProps<"/d/[department]">): Promise<Metadata> {
  const dept = getDepartment((await params).department);
  return dept ? { title: dept.name, description: `${dept.blurb}.`, alternates: { canonical: `/d/${dept.id}` } } : {};
}

export default async function DepartmentPage({ params, searchParams }: PageProps<"/d/[department]">) {
  const dept = getDepartment((await params).department);
  if (!dept) notFound();

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs items={[{ label: dept.name }]} />
      <header className="mt-4 mb-8">
        <h1 className="text-3xl font-bold sm:text-4xl">{dept.name}</h1>
        <p className="mt-2 text-muted">{dept.blurb}</p>
      </header>
      <nav aria-label={`${dept.name} categories`} className="mb-12">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categoriesFor(dept.id).map((c) => (
            <li key={c.slug}>
              <Link href={`/c/${c.slug}`} className="group flex flex-col items-center rounded-2xl border bg-surface p-3 text-center shadow-card transition-shadow hover:shadow-lift">
                <Image src={`/images/products/${c.slug}.svg`} alt="" width={160} height={160} className="aspect-square w-full max-w-28 transition-transform duration-300 group-hover:scale-105" />
                <span className="mt-2 text-sm font-semibold text-ink group-hover:text-primary">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <h2 className="mb-6 text-2xl font-bold">All {dept.name.toLowerCase()}</h2>
      <Suspense fallback={<ProductGridSkeleton className="lg:ml-[18rem]" />}>
        <DepartmentResults department={dept.id} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DepartmentResults({ department, searchParams }: { department: Department; searchParams: PageProps<"/d/[department]">["searchParams"] }) {
  const query = parseBrowseParams(await searchParams, { department });
  return <BrowseView query={query} basePath={`/d/${department}`} showSize={department !== "electronics"} />;
}
