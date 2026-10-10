import { formatMoney } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { notFound } from "next/navigation";
import { sandboxAllowed } from "@/lib/payments";

export const metadata = { title: "درگاه پرداخت (شبیه‌سازی)" };

/**
 * SANDBOX ONLY — local development simulation of a hosted payment gateway.
 * A real deployment replaces this with the PSP's hosted gateway page once
 * official credentials are configured. No card data ever passes through.
 */
export default async function PaymentSimulatePage({
  searchParams,
}: {
  searchParams: Promise<{ authority?: string; amount?: string; order?: string }>;
}) {
  if (!sandboxAllowed()) notFound();
  const sp = await searchParams;
  const s = await getSettings();
  const amount = formatMoney(Number(sp.amount ?? 0), {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  });
  return (
    <div className="grid min-h-[60vh] place-items-center p-6">
      <div className="card max-w-md p-8 text-center">
        <p className="badge mb-4 bg-warning/10 text-warning">محیط آزمایشی — درگاه واقعی با اعتبار رسمی PSP فعال می‌شود</p>
        <h1 className="mb-2 font-heading text-xl font-bold">درگاه پرداخت</h1>
        <p className="mb-1 text-sm text-muted">سفارش: {sp.order}</p>
        <p className="mb-6 text-2xl font-bold text-primary">{amount}</p>
        <div className="flex gap-3">
          <a href={`/checkout/result?authority=${encodeURIComponent(sp.authority ?? "")}&status=OK`} className="btn-primary flex-1">پرداخت موفق (شبیه‌سازی)</a>
          <a href={`/checkout/result?authority=${encodeURIComponent(sp.authority ?? "")}&status=NOK`} className="btn-outline flex-1">انصراف</a>
        </div>
      </div>
    </div>
  );
}
