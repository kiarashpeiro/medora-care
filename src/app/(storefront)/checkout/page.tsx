import { getCartLinesForUser } from "@/lib/cart";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { quoteShipping, totalWeightGrams } from "@/lib/shipping";
import { startCheckoutAction } from "@/app/actions/checkout";
import { CheckoutForm } from "./CheckoutForm";
import { MountedBlocks } from "@/lib/cms-mounts";
import { redirect } from "next/navigation";

export const metadata = { title: "تسویه حساب" };

export default async function CheckoutPage() {
  const user = await getSessionUser("customer").catch(() => null);
  const lines = await getCartLinesForUser(user?.id ?? null);
  if (lines.length === 0) redirect("/cart");
  const s = await getSettings();

  const defs = (s["checkout.fields"] ?? []) as { name: string; label: string; required: boolean; active: boolean }[];
  const quotes = await quoteShipping({
    province: "تهران",
    totalWeightGrams: totalWeightGrams(lines.map((l) => ({ weightGrams: l.weightGrams, quantity: l.quantity }))),
    orderValue: lines.reduce((a, l) => a + (l.salePrice ?? l.basePrice) * l.quantity, 0),
  });
  const subtotal = lines.reduce((a, l) => a + (l.salePrice ?? l.basePrice) * l.quantity, 0);

  return (
    <>
      <MountedBlocks route="checkout" position="top" />
      <CheckoutForm
        fields={defs.filter((f) => f.active)}
        methods={quotes.map((q) => ({ id: q.methodId, name: q.methodName, cost: q.cost }))}
        lines={lines.map((l) => ({ name: l.name, variantLabel: l.variantLabel, quantity: l.quantity, unit: l.salePrice ?? l.basePrice, slug: l.slug }))}
        subtotal={subtotal}
      moneyOpts={{
        displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
        symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string,
        persianDigits: s["general.persianDigits"] as boolean,
      }}
      manualPayment={String(s["payment.provider"] ?? "sandbox") === "sandbox"}
    />
      <MountedBlocks route="checkout" position="bottom" />
    </>
  );
}
