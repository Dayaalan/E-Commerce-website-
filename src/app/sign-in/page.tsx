import type { Metadata } from "next";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { safeNext } from "@/lib/validation/account";
import { SignInForm } from "./sign-in-form";
import { shop } from "@/config/shop";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <div className="container-page flex justify-center py-12 sm:py-20">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-bold">Sign in</h1>
        <p className="mt-2 text-muted">
          No password needed. We&apos;ll email you a secure link. New to {shop.shortName}? The same link creates your account.
        </p>
        <div className="mt-8">
          <Suspense fallback={<SignInForm next="/account" configured={isSupabaseConfigured()} />}>
            <SignInFormWithParams searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-8 text-xs leading-5 text-muted">
          Your cart and wishlist from this device are saved to your account when you sign in.
        </p>
      </div>
    </div>
  );
}

async function SignInFormWithParams({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : undefined);
  return (
    <>
      {params.error === "link" && (
        <p role="alert" className="mb-4 rounded-lg bg-danger/10 p-3 text-sm text-danger">
          That sign-in link has expired or was already used. Request a new one below.
        </p>
      )}
      <SignInForm next={next} configured={isSupabaseConfigured()} />
    </>
  );
}
