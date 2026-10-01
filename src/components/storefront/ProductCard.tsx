import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { availabilityFor } from "@/lib/catalog";
import { dict } from "@/lib/i18n";
import { AddToCartButton } from "./AddToCartButton";

export async function Price({ minor, salePrice, size = "md" }: { minor: number; salePrice?: number | null; size?: "sm" | "md" | "lg" }) {
  const s = await getSettings();
  const shown = salePrice ?? minor;
  const text = formatMoney(shown, {
    displayUnit: s["currency.displayUnit"] as string,
    rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string,
    position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  });
  const cls = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-lg";
  return (
    <span className={`font-bold text-primary ${cls}`}>
      {text}
      {salePrice != null && salePrice < minor && (
        <del className="ms-2 text-xs font-normal text-muted line-through">
          {formatMoney(minor, { displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number, symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string, persianDigits: s["general.persianDigits"] as boolean })}
        </del>
      )}
    </span>
  );
}

export async function ProductCardAsync({ product }: { product: {
  id: string; slug: string; name: string; price: number; salePrice: number | null;
  image?: string | null; quantityOnHand: number; allowBackorder: boolean; variantCount: number;
} }) {
  const s = await getSettings();
  const t = dict((s["general.defaultLanguage"] as string) || "fa");
  const labels = s["inventory.labels"] as Record<string, string>;
  const avail = availabilityFor(product.quantityOnHand, 0, product.allowBackorder, labels);
  const inStock = avail.status === "available" || avail.status === "preOrder";
  return (
    <div className="card group flex flex-col overflow-hidden">
      <Link href={`/product/${product.slug}`} className="relative block aspect-square overflow-hidden bg-background" aria-label={product.name}>
        {product.salePrice != null && product.salePrice < product.price && (
          <span className="absolute top-2 start-2 z-10 rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white">
            ٪{Math.round((1 - product.salePrice / product.price) * 100)}
          </span>
        )}
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image} alt={product.name} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
        ) : (
          <span className="grid h-full place-items-center text-4xl text-muted">+</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <Link href={`/product/${product.slug}`} className="text-sm font-medium leading-6 hover:text-primary">{product.name}</Link>
        <span className={`badge w-fit ${inStock ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{avail.label}</span>
        <div className="mt-auto flex items-center justify-between gap-2">
          <Price minor={product.price} salePrice={product.salePrice} size="sm" />
          {inStock && product.variantCount <= 1 && (
            <AddToCartButton productId={product.id} label={t.addToCart} />
          )}
        </div>
      </div>
    </div>
  );
}
