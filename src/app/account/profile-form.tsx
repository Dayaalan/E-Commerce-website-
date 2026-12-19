"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { profileSchema } from "@/lib/validation/account";
import { updateProfile } from "@/lib/actions/account";

type ProfileInput = z.input<typeof profileSchema>;

export function ProfileForm({ defaults }: { defaults: ProfileInput }) {
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const { register, handleSubmit, formState } = useForm<ProfileInput, unknown, z.output<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  });

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      const res = await updateProfile(values);
      setStatus(res.ok ? { ok: true, message: "Saved" } : { ok: false, message: res.message });
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-4">
      <Field id="profile-name" label="Full name" error={formState.errors.fullName?.message}>
        <Input autoComplete="name" {...register("fullName")} />
      </Field>
      <Field id="profile-phone" label="Mobile number" hint="Used for delivery updates" error={formState.errors.phone?.message}>
        <Input type="tel" inputMode="tel" autoComplete="tel" {...register("phone")} />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save details"}
        </Button>
        <p role="status" className={status?.ok ? "text-sm text-success" : "text-sm text-danger"}>
          {status?.message}
        </p>
      </div>
    </form>
  );
}
