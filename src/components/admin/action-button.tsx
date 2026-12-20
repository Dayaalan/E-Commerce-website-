"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { AdminResult } from "@/lib/actions/admin";

/** Runs a server action on click, refreshes the page and shows the result next to the button. */
export function ActionButton({
  action,
  confirm,
  children,
  ...props
}: Omit<ButtonProps, "onClick" | "action"> & { action: () => Promise<AdminResult>; confirm?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<AdminResult | null>(null);
  const [asking, setAsking] = useState(false);

  const run = () =>
    start(async () => {
      const res = await action();
      setMsg(res);
      setAsking(false);
      router.refresh();
    });

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {asking ? (
        <>
          <span className="text-sm">{confirm}</span>
          <Button size="sm" variant="danger" disabled={pending} onClick={run}>
            {pending ? "Working…" : "Yes"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>
            No
          </Button>
        </>
      ) : (
        <Button {...props} disabled={pending || props.disabled} onClick={() => (confirm ? setAsking(true) : run())}>
          {pending ? "Working…" : children}
        </Button>
      )}
      {msg && !msg.ok && (
        <span role="alert" className="text-sm text-danger">
          {msg.message}
        </span>
      )}
      {msg?.ok && msg.message && (
        <span role="status" className="text-sm text-success">
          {msg.message}
        </span>
      )}
    </span>
  );
}
