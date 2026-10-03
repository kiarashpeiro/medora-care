import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { availabilityFor, getStockMap } from "@/lib/catalog";
import { Price, ProductCardAsync } from "@/components/storefront/ProductCard";
import { addToCartAction } from "@/app/actions/cart";
import { dict } from "@/lib/i18n";
import { headers } from "next/headers";
import { buildMetadata, productStructuredData, breadcrumbStructuredData, siteUrl } from "@/lib/seo";
import { MountedBlocks } from "@/lib/cms-mounts";
import { ProductGallery } from "@/components/storefront/ProductGallery";
import { decodedSlugParam as productSlugFromParams } from "@/lib/slug";
import { safeJson } from "@/lib/shipping";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await prisma.product.findUnique({ where: { slug: await productSlugFromParams(params) } });
  if (!p) return {};
  return buildMetadata({ title: p.seoTitle ?? p.name, description: p.seoDescription ?? p.shortDescription, path: `/product/${p.slug}` });
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await prisma.product.findUnique({
    where: { slug: await productSlugFromParams(params) },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      brand: true,
      category: { include: { parent: true } },
      variants: { select: { id: true, price: true, salePrice: true, status: true, options: true, weightGrams: true, sku: true } },
      inventory: { where: { variantId: "" } },
      attributeValues: { include: { attribute: true } },
      customValues: { include: { definition: true } },
    },
  });
  if (!p || p.status !== "PUBLISHED") notFound();

  const s = await getSettings();
  const t = dict((s["general.defaultLanguage"] as string) || "fa");
  const labels = s["inventory.labels"] as Record<string, string>;
  const money = (n: number) => `${n.toLocaleString("en-US")} ${(s["currency.symbol"] as string)}`;

  const hasVariants = p.variants.length > 0;
  const inv = p.inventory[0];
  const stock = await getStockMap([p.id]);
  let variantFree = 0;
  for (const [key, v] of stock) if (key !== `${p.id}|`) variantFree += v.quantity - v.reserved;
  const free = hasVariants ? variantFree : (inv ? inv.quantity - inv.reserved : 0);
  const avail = availabilityFor(free, 0, p.allowBackorder, labels);
  const inStock = avail.status === "available" || avail.status === "preOrder";

  const specs: [string, string][] = [];
  if (p.brand) specs.push([t.brand, p.brand.name]);
  if (p.sku) specs.push([t.sku, p.sku]);
  if (p.manufacturer) specs.push([t.manufacturer, p.manufacturer]);
  if (p.modelNumber) specs.push(["مدل", p.modelNumber]);
  if (p.weightGrams) specs.push(["وزن", `${p.weightGrams} گرم`]);
  if (p.dimensions) specs.push(["ابعاد", p.dimensions]);
  for (const av of p.attributeValues) if (av.attribute.isPublic) specs.push([av.attribute.name, av.value]);
  for (const cv of p.customValues) if (cv.definition.isPublic) specs.push([cv.definition.label, cv.value]);

  const downloads = safeJson<{ label: string; url: string }[]>(p.downloads, []);
  const structured = [
    productStructuredData({
      name: p.name, description: p.shortDescription, slug: p.slug,
      images: p.images.map((i) => i.url),
      price: p.salePrice ?? p.price, currency: s["currency.code"] as string,
      availability: inStock ? "InStock" : "OutOfStock",
      brand: p.brand?.name, sku: p.sku,
    }),
    breadcrumbStructuredData([
      { name: "خانه", url: siteUrl() },
      ...(p.category ? [{ name: p.category.name, url: `${siteUrl()}/category/${p.category.slug}` }] : []),
      { name: p.name, url: `${siteUrl()}/product/${p.slug}` },
    ]),
  ];

  let related = await prisma.product.findMany({
    where: { status: "PUBLISHED", categoryId: p.categoryId, id: { not: p.id } },
    take: 4, include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, inventory: { where: { variantId: "" } }, variants: { select: { id: true } } },
  });
  if (related.length === 0) {
    related = await prisma.product.findMany({
      where: { status: "PUBLISHED", id: { not: p.id } },
      take: 4, orderBy: { createdAt: "desc" },
      include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, inventory: { where: { variantId: "" } }, variants: { select: { id: true } } },
    });
  }
  const relatedStock = await getStockMap(related.map((r) => r.id));
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <div>
      <MountedBlocks route="product" position="top" />
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(structured) }} />
      <nav aria-label="breadcrumb" className="mb-4 text-sm text-muted">
        <Link href="/" className="hover:text-primary">خانه</Link> /{" "}
        {p.category && <Link href={`/category/${p.category.slug}`} className="hover:text-primary">{p.category.name}</Link>} /{" "}
        <span className="text-foreground">{p.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Gallery */}
        <ProductGallery
          images={p.images.map((img) => ({ url: img.url, alt: img.alt ?? "" }))}
          name={p.name}
        />

        {/* Buy box */}
        <div>
          <h1 className="font-heading text-2xl font-bold">{p.name}</h1>
          {p.shortDescription && <p className="mt-2 leading-7 text-muted">{p.shortDescription}</p>}
          <div className="mt-4 flex items-center gap-3">
            <span className={`badge ${inStock ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{avail.label}</span>
            {p.brand && <Link href={`/shop?q=${encodeURIComponent(p.brand.name)}`} className="text-sm text-primary hover:underline">{p.brand.name}</Link>}
          </div>

          <div className="mt-4">
            <Price minor={p.price} salePrice={p.salePrice} size="lg" />
          </div>

          {/* Variations */}
          {hasVariants && (
            <form action={addToCartAction} className="mt-6 space-y-3">
              <input type="hidden" name="productId" value={p.id} />
              <fieldset>
                <legend className="label">{t.products} / گزینه‌ها</legend>
                <div className="flex flex-wrap gap-2">
                  {p.variants.filter((v) => v.status === "ACTIVE").map((v) => {
                    const vInv = stock.get(`${p.id}|${v.id}`);
                    const vFree = vInv ? vInv.quantity - vInv.reserved : 0;
                    const label = safeJson<{ value: string }[]>(v.options, []).map((o) => o.value).join(" / ");
                    const disabled = vFree <= 0 && !p.allowBackorder;
                    const extra = v.price != null ? ` — ${money(v.price)}` : "";
                    return (
                      <label key={v.id} className={`cursor-pointer rounded-btn border px-3 py-2 text-sm transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:checked]:font-medium ${disabled ? "opacity-40" : "hover:border-primary"} border-borderc`}>
                        <input type="radio" name="variantId" value={v.id} disabled={disabled} required className="me-2" />
                        {label}{extra}{vFree <= 0 && !p.allowBackorder ? ` (${labels.outOfStock})` : ""}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <div className="flex items-center gap-3">
                <label className="label !mb-0" htmlFor="qty">{t.quantity}</label>
                <input id="qty" type="number" name="quantity" min={1} max={99} defaultValue={1} className="input !w-24" />
              </div>
              <button className="btn-primary w-full" disabled={!inStock}>{t.addToCart}</button>
            </form>
          )}
          {!hasVariants && (
            <form action={addToCartAction} className="mt-6 flex items-end gap-3">
              <input type="hidden" name="productId" value={p.id} />
              <div>
                <label className="label" htmlFor="qty">{t.quantity}</label>
                <input id="qty" type="number" name="quantity" min={1} max={99} defaultValue={1} className="input !w-24" />
              </div>
              <button className="btn-primary flex-1" disabled={!inStock}>{t.addToCart}</button>
            </form>
          )}

          {/* Specs — only non-empty sections render */}
          {specs.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-3 font-heading text-lg font-bold">{t.productDetails}</h2>
              <dl className="card divide-y divide-borderc text-sm">
                {specs.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
                    <dt className="text-muted">{k}</dt><dd className="text-start font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Long content sections — only when data exists */}
      <div className="mt-10 space-y-6">
        {p.description && <Section title={t.description} html={`<div>${p.description}</div>`} />}
        {p.intendedUse && <Section title="کاربرد" text={p.intendedUse} />}
        {p.ingredients && <Section title={t.ingredients} text={p.ingredients} />}
        {p.usage && <Section title={t.usage} text={p.usage} />}
        {p.precautions && <Section title={t.warnings} text={p.precautions} tone="warn" />}
        {p.contraindications && <Section title={t.contraindications} text={p.contraindications} tone="danger" />}
        {p.warranty && <Section title={t.warranty} text={p.warranty} />}
        {p.returnPolicy && <Section title={t.returns} text={p.returnPolicy} />}
        {p.customNotes && <Section title="توضیحات تکمیلی" text={p.customNotes} />}
        {downloads.length > 0 && (
          <Section title={t.downloads}>
            <ul className="list-disc space-y-1 ps-5 text-sm">
              {downloads.map((d) => <li key={d.url}><a href={d.url} className="text-primary hover:underline" download>{d.label}</a></li>)}
            </ul>
          </Section>
        )}
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 font-heading text-xl font-bold">{t.relatedProducts}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {related.map((r) => (
              <ProductCardAsync key={r.id} product={{
                id: r.id, slug: r.slug, name: r.name, price: r.price, salePrice: r.salePrice ?? null,
                image: r.images[0]?.url, quantityOnHand: (() => { const b = relatedStock.get(`${r.id}|`); return (b?.quantity ?? 0) - (b?.reserved ?? 0); })(),
                allowBackorder: r.allowBackorder, variantCount: r.variants.length,
              }} />
            ))}
          </div>
        </section>
      )}
      <MountedBlocks route="product" position="bottom" />
    </div>
  );
}

function Section({ title, text, html, tone, children }: { title: string; text?: string; html?: string; tone?: "warn" | "danger"; children?: React.ReactNode }) {
  const toneCls = tone === "danger" ? "border-s-4 border-danger bg-danger/5" : tone === "warn" ? "border-s-4 border-warning bg-warning/5" : "";
  return (
    <section className={`card p-5 ${toneCls}`}>
      <h2 className="mb-2 font-heading text-lg font-bold">{title}</h2>
      {children ?? (html ? (
        <div className="leading-8 text-foreground/90" dangerouslySetInnerHTML={{ __html: html.replace(/<script[\s\S]*?<\/script>/gi, "") }} />
      ) : (
        <p className="whitespace-pre-line leading-8 text-foreground/90">{text}</p>
      ))}
    </section>
  );
}
