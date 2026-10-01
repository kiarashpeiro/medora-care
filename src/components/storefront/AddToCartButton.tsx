"use client";

/** Add-to-cart with in-place feedback: idle → adding → ✓ added. Keeps the
 *  customer in context instead of navigating to /cart. */
import { useState, useTransition } from "react";
import { addToCartAction } from "@/app/actions/cart";

export function AddToCartButton({
  productId,
  quantity = 1,
  label,
  className = "rounded-btn bg-primary px-3 py-2 text-xs font-bold text-white hover:bg-primary-dark",
}: {
  productId: string;
  quantity?: number;
  label: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [pending, startTransition] = useTransition();

  const add = () => {
    setState("busy");
    const fd = new FormData();
    fd.set("productId", productId);
    fd.set("quantity", String(quantity));
    startTransition(async () => {
      await addToCartAction(fd);
      setState("done");
      setTimeout(() => setState("idle"), 2000);
    });
  };

  return (
    <button type="button" onClick={add} disabled={state === "busy" || pending} aria-label={label}
      className={`${className} transition-all active:scale-[.97] disabled:opacity-70 ${
        state === "done" ? "!bg-success" : ""
      }`}>
      {state === "busy" ? "…" : state === "done" ? "✓ افزوده شد" : label}
    </button>
  );
}
