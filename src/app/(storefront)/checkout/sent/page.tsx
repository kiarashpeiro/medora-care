import { prisma } from "@/lib/db";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";

export const metadata = { title: "درخواست شما ثبت شد" };

/**
 * Confirmation for the no-gateway (manual follow-up) checkout mode: the order
 * details are already in the admin panel; the seller contacts the customer to
 * arrange payment and delivery.
 */
export default async function CheckoutSentPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order: orderNumber } = await searchParams;
  const order = orderNumber
    ? await prisma.order.findUnique({ where: { number: orderNumber }, select: { number: true, total: true, status: true, userId: true } })
    : null;
  const user = await getSessionUser("customer").catch(() => null);
  const owns = order && user && order.userId === user.id;
  const s = await getSettings();
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  });

  return (
    <div className="grid min-h-[60vh] place-items-center p-6">
      <div className="card max-w-md p-8 text-center">
        <p className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-warning/10 text-2xl text-warning">📞</p>
        <h1 className="mb-2 font-heading text-xl font-bold">درخواست خرید شما ثبت شد</h1>
        {order && <p className="mb-1 text-sm" dir="ltr">{order.number}</p>}
        {order && <p className="mb-4 text-sm text-muted">مبلغ سفارش: <b className="text-foreground">{money(order.total)}</b></p>}
        <p className="mb-2 text-sm leading-7">
          اطلاعات سفارش شما برای فروشنده ارسال شد. کارشناسان ما در اسرع وقت برای هماهنگی
          روش پرداخت و ارسال با شما تماس می‌گیرند.
        </p>
        <p className="mb-6 text-xs text-muted">پرداخت در این مرحله انجام نشده است؛ هیچ مبلغی از شما کسر نشده.</p>
        <div className="flex gap-3">
          {owns && <Link href="/account/orders" className="btn-primary flex-1">سفارش‌های من</Link>}
          <Link href="/shop" className={`flex-1 ${owns ? "btn-outline" : "btn-primary"}`}>ادامه خرید</Link>
        </div>
      </div>
    </div>
  );
}
