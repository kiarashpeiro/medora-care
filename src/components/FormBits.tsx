"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";

export type State = { error?: string; success?: string; pendingVerify?: boolean; pendingReset?: boolean; phone?: string };

/** Small helper: shows error/success banners inside forms. */
export function Alert({ error, success }: { error?: string; success?: string }) {
  if (!error && !success) return null;
  return (
    <p role={error ? "alert" : "status"} className={`rounded-btn p-3 text-sm ${error ? "bg-danger/10 text-danger" : "bg-success/10 text-success"}`}>
      {error ?? success}
    </p>
  );
}

export function SubmitButton({ label, pending }: { label: string; pending?: boolean }) {
  return <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "…" : label}</button>;
}

/** Drop-in submit button with automatic pending state for any <form action={serverAction}>. */
export function PendingSubmit({ label, className = "btn-primary", pendingLabel = "…" }: { label: string; className?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={`${className} disabled:opacity-60`}>{pending ? pendingLabel : label}</button>;
}
