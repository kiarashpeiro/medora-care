"use client";

import { useActionState } from "react";
import Link from "next/link";
import { startCheckoutAction } from "@/app/actions/checkout";

type Field = { name: string; label: string; required: boolean };
type Line = { name: string; variantLabel?: string; quantity: number; unit: number; slug: string };

import { formatMoney } from "@/lib/money";

export function CheckoutForm({ fields, methods, lines, subtotal, moneyOpts, manualPayment = false }: {
  fields: Field[];
  methods: { id: string; name: string; cost: number }[];
  lines: Line[];
  subtotal: number;
  moneyOpts: Parameters<typeof formatMoney>[1];
  manualPayment?: boolean;
}) {
  const money = (n: number) => formatMoney(n, moneyOpts);
  const [state, action, pending] = useActionState(startCheckoutAction, null);

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <fieldset className="card p-5">
          <legend className="mb-3 font-heading font-bold">اطلاعات ارسال</legend>
          {state?.error && <p role="alert" className="mb-3 rounded-btn bg-danger/10 p-3 text-sm text-danger">{state.error}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.name} className={f.name === "address" ? "sm:col-span-2" : ""}>
                <label className="label" htmlFor={`f-${f.name}`}>{f.label}{f.required ? " *" : ""}</label>
                {f.name === "address" ? (
                  <textarea id={`f-${f.name}`} name={f.name} required={f.required} rows={3} className="input" />
                ) : f.name === "province" ? (
                  <ProvinceSelect id={`f-${f.name}`} />
                ) : (
                  <input
                    id={`f-${f.name}`} name={f.name} required={f.required}
                    inputMode={["phone", "recipientPhone", "postalCode", "nationalId"].includes(f.name) ? "numeric" : undefined}
                    className="input" dir={["phone", "recipientPhone", "postalCode", "nationalId", "email"].includes(f.name) ? "ltr" : undefined}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="mt-3">
            <label className="label" htmlFor="customerNote">توضیحات سفارش (اختیاری)</label>
            <textarea id="customerNote" name="customerNote" rows={2} className="input" />
          </div>
        </fieldset>

        <fieldset className="card p-5">
          <legend className="mb-3 font-heading font-bold">روش ارسال</legend>
          <div className="space-y-2">
            {methods.map((m, i) => (
              <label key={m.id} className="flex cursor-pointer items-center gap-3 rounded-btn border border-borderc p-3 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:checked]:font-medium hover:border-primary">
                <input type="radio" name="shippingMethodId" value={m.id} defaultChecked={i === 0} required className="h-4 w-4 accent-primary" />
                <span className="flex-1">{m.name}</span>
                <b className="text-sm text-primary">{m.cost === 0 ? "رایگان" : money(m.cost)}</b>
              </label>
            ))}
            {methods.length === 0 && <p className="text-sm text-danger">روش ارسالی برای این آدرس یافت نشد.</p>}
          </div>
        </fieldset>
      </div>

      <aside className="card h-fit p-5 lg:sticky lg:top-24">
        <h2 className="mb-3 font-heading text-lg font-bold">خلاصه سفارش</h2>
        <ul className="space-y-2 border-b border-borderc pb-3 text-sm">
          {lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="line-clamp-1">{l.name}{l.variantLabel ? ` (${l.variantLabel})` : ""} × {l.quantity}</span>
              <span className="shrink-0">{money(l.unit * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-2 py-3 text-sm">
          <div className="flex justify-between"><span>جمع سبد</span><b>{money(subtotal)}</b></div>
          <div>
            <label className="label" htmlFor="couponCode">کد تخفیف</label>
            <input id="couponCode" name="couponCode" className="input" dir="ltr" placeholder="در صورت وجود" />
          </div>
          <div>
            <label className="label" htmlFor="giftCardCode">کارت هدیه / کد هدیه</label>
            <input id="giftCardCode" name="giftCardCode" className="input" dir="ltr" placeholder="در صورت وجود" />
          </div>
          <p className="text-xs text-muted">{manualPayment
            ? "پس از ثبت درخواست، کارشناسان ما برای هماهنگی پرداخت و ارسال با شما تماس می‌گیرند."
            : "مالیات و پرداخت نهایی در درگاه محاسبه و تایید می‌شود."}</p>
        </div>
        <button type="submit" disabled={pending} className="btn-primary w-full !py-3 text-base disabled:opacity-60">
          {pending ? (manualPayment ? "در حال ثبت…" : "در حال انتقال به درگاه…") : (manualPayment ? "ثبت درخواست خرید" : "پرداخت و ثبت سفارش")}
        </button>
        <p className="mt-2 text-center text-xs text-muted"><Link href="/cart" className="hover:text-primary">بازگشت به سبد خرید</Link></p>
      </aside>
    </form>
  );
}

import { IRAN_PROVINCES } from "@/lib/iran";
function ProvinceSelect({ id }: { id: string }) {
  return (
    <select id={id} name="province" required className="input">
      {IRAN_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
    </select>
  );
}
