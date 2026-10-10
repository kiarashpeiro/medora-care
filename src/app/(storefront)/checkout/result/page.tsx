import { prisma } from "@/lib/db";
import { finalizeOrderPayment, markPaymentFailed } from "@/lib/payments";
import { sendOrderConfirmation } from "@/lib/notifications";
import { sendSms } from "@/lib/sms";
import Link from "next/link";

export const metadata = { title: "نتیجه پرداخت" };

/**
 * Payment callback. The frontend "success" is never trusted: verification
 * happens server-side against the provider and is idempotent (replayed
 * callbacks cannot double-settle or double-deduct stock).
 */
export default async function CheckoutResultPage({
  searchParams,
}: {
  searchParams: Promise<{ authority?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const authority = sp.authority ?? "";
  const attempt = await prisma.paymentAttempt.findUnique({ where: { authority }, include: { order: { include: { items: true } } } });

  if (!attempt) {
    return <Result ok={false} title="تراکنش یافت نشد" message="اطلاعات پرداخت معتبر نیست." />;
  }
  const order = attempt.order;

  if (attempt.status === "VERIFIED") {
    // Idempotent re-entry (page refresh) — show success without re-verifying.
    return <Result ok title={`سفارش ${order.number} ثبت شد`} message="پرداخت شما با موفقیت انجام شده است." orderId={order.id} />;
  }

  if (sp.status !== "OK") {
    await markPaymentFailed(order.id, authority, "cancelled_or_failed");
    return <Result ok={false} title="پرداخت ناموفق" message="پرداخت انجام نشد یا لغو شد. می‌توانید دوباره تلاش کنید." />;
  }

  const provider = (await import("@/lib/payments")).activePaymentProvider;
  const p = await provider();
  if (p.key !== attempt.provider) {
    await markPaymentFailed(order.id, authority, "provider_mismatch");
    return <Result ok={false} title="تایید پرداخت ناموفق بود" message="درگاه این تراکنش دیگر فعال نیست. در صورت کسر وجه با پشتیبانی تماس بگیرید." />;
  }
  const verification = await p.verifyPayment({ authority, status: sp.status });
  if (!verification.ok) {
    await markPaymentFailed(order.id, authority, verification.error);
    return <Result ok={false} title="تایید پرداخت ناموفق بود" message="تراکنش تایید نشد. مبلغی از شما کسر نشده است." />;
  }

  const result = await finalizeOrderPayment(order.id, authority, verification.ref, { verifiedAt: new Date() });
  if (!result.ok && result.error === "ORDER_NOT_PAYABLE") {
    return <Result ok={false} title="سفارش قبلاً لغو شده بود" message={`پرداخت شما (کد پیگیری ${verification.ref}) دریافت شد اما سفارش ${order.number} پیش‌تر لغو شده بود. همکاران ما برای بازپرداخت با شما تماس می‌گیرند.`} />;
  }
  if (!result.ok && !result.duplicate) {
    return <Result ok={false} title="خطا در ثبت سفارش" message="پرداخت تایید شد اما ثبت نهایی با خطا مواجه شد. با پشتیبانی تماس بگیرید." />;
  }
  if (!result.duplicate) {
    await sendOrderConfirmation(order.id).catch(() => {});
    if (order.customerPhone) await sendSms(order.customerPhone, { kind: "orderNotification", orderNumber: order.number });
  }
  return <Result ok title={`سفارش ${order.number} ثبت شد`} message="پرداخت با موفقیت تایید شد. ایمیل تایید برای شما ارسال گردید." orderId={order.id} />;
}

function Result({ ok, title, message, orderId }: { ok: boolean; title: string; message: string; orderId?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center p-6">
      <div className="card max-w-md p-8 text-center">
        <p className={`mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full text-2xl ${ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
          {ok ? "✓" : "✕"}
        </p>
        <h1 className="mb-2 font-heading text-xl font-bold">{title}</h1>
        <p className="mb-6 text-sm text-muted">{message}</p>
        <div className="flex gap-3">
          {orderId && <Link href={`/account/orders/${orderId}`} className="btn-primary flex-1">مشاهده سفارش</Link>}
          <Link href="/shop" className="btn-outline flex-1">ادامه خرید</Link>
        </div>
      </div>
    </div>
  );
}
