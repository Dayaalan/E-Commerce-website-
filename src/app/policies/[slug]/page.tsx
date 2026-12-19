import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPolicy, policyPages } from "@/config/policies";
import { shop } from "@/config/shop";

export function generateStaticParams() {
  return policyPages.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const policy = getPolicy((await params).slug);
  return policy ? { title: policy.title, description: policy.summary } : {};
}

export default async function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  const policy = getPolicy((await params).slug);
  if (!policy) notFound();

  return (
    <article className="container-page max-w-3xl py-12 sm:py-16">
      <p className="text-sm font-semibold text-primary">Policies</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{policy.title}</h1>
      <p className="mt-3 text-lg text-muted">{policy.summary}</p>
      <div className="mt-10 space-y-8">
        {policy.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-xl font-semibold">{s.heading}</h2>
            {s.body.map((para) => (
              <p key={para} className="mt-3 leading-7 text-ink/85">{para}</p>
            ))}
          </section>
        ))}
      </div>
      <p className="mt-12 rounded-xl bg-mist p-4 text-sm text-muted">
        Questions? Email <a className="font-medium text-primary" href={`mailto:${shop.email}`}>{shop.email}</a> or call {shop.phone}.
      </p>
    </article>
  );
}
