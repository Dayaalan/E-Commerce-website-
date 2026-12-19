"use client";

import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { sendMagicLink, type SignInState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SignInForm({ next, configured }: { next: string; configured: boolean }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(sendMagicLink, { status: "idle" });

  if (state.status === "sent") {
    return (
      <div className="rounded-2xl border bg-mist p-6 text-center" role="status">
        <MailCheck className="mx-auto size-10 text-primary" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-semibold">Check your email</h2>
        <p className="mt-2 text-sm text-muted">
          We sent a sign-in link to <strong className="text-ink">{state.email}</strong>. Open it on this device to continue.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">Email address</label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="you@example.com"
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={state.status === "error" ? "email-error" : undefined}
        />
        {state.status === "error" && (
          <p id="email-error" className="mt-1.5 text-sm text-danger">{state.message}</p>
        )}
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending || !configured}>
        {pending ? "Sending link..." : "Email me a sign-in link"}
      </Button>
      {!configured && (
        <p className="text-sm text-muted">Sign-in is disabled in this preview because Supabase keys are not set.</p>
      )}
    </form>
  );
}
