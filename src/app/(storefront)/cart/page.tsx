import Link from "next/link";
import { getCartLinesForUser } from "@/lib/cart";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { updateCartAction } from "@/app/actions/cart";
import { dict } from "@/lib/i18n";
import { MountedBlocks } from "@/lib/cms-mounts";

export const metadata = { title: "سبد خرید" };

export default async function CartPage() {
  const user = await getSessionUser("customer").catch(() => null);
  const lines = await getCartLinesForUser(user?.id ?? null);
  const s = await getSettings();
  const t = dict((s["general.defaultLanguage"] as string) || "fa");
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  });
  const subtotal = lines.reduce((a, l) => a + (l.salePrice ?? l.basePrice) * l.quantity, 0);

  if (lines.length === 0) {
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <p className="mb-4 text-muted">{t.emptyCart}</p>
        <Link href="/shop" className="btn-primary">{t.continueShopping}</Link>
      </div>
    );
  }

  return (
    <>
      <MountedBlocks route="cart" position="top" />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        {lines.map((l) => (
          <div key={l.itemId} className="card flex items-center gap-4 p-3">
            {l.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={l.image} alt={l.name} className="h-20 w-20 rounded-card object-cover" />
            ) : <span className="grid h-20 w-20 place-items-center rounded-card bg-background text-2xl text-muted">+</span>}
            <div className="min-w-0 flex-1">
              <Link href={`/product/${l.slug}`} className="line-clamp-1 font-medium hover:text-primary">{l.name}</Link>
              {l.variantLabel && <p className="text-xs text-muted">{l.variantLabel}</p>}
              <p className="mt-1 text-sm text-muted">
                {money(l.salePrice ?? l.basePrice)} × {l.quantity} = <b className="text-foreground">{money((l.salePrice ?? l.basePrice) * l.quantity)}</b>
              </p>
              {!l.available && <p className="text-xs text-danger">موجودی این کالا کافی نیست — تعداد را کاهش دهید</p>}
            </div>
            <form action={updateCartAction} className="flex items-center gap-1">
              <input type="hidden" name="itemId" value={l.itemId} />
              <label className="sr-only" htmlFor={`q-${l.itemId}`}>{t.quantity}</label>
              <input id={`q-${l.itemId}`} type="number" name="quantity" min={0} max={99} defaultValue={l.quantity} className="input !w-20" />
              <button className="rounded-btn border border-borderc px-2 py-2 text-xs hover:border-primary" aria-label="به‌روزرسانی">✓</button>
            </form>
            <form action={updateCartAction}>
              <input type="hidden" name="itemId" value={l.itemId} />
              <input type="hidden" name="quantity" value="0" />
              <button className="text-muted hover:text-danger" aria-label={t.remove}>✕</button>
            </form>
          </div>
        ))}
      </div>
      <aside className="card h-fit p-5">
        <h2 className="mb-3 font-heading text-lg font-bold">{t.orderSummary}</h2>
        <div className="flex justify-between text-sm"><span>{t.subtotal}</span><b>{money(subtotal)}</b></div>
        <p className="mt-2 text-xs text-muted">تخفیف، هزینه ارسال و مالیات در مرحله پرداخت محاسبه می‌شود.</p>
        <Link href="/checkout" className="btn-primary mt-4 w-full">{t.checkout}</Link>
      </aside>
    </div>
      <MountedBlocks route="cart" position="bottom" />
    </>
  );
}
