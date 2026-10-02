import { prisma } from "@/lib/db";
import { searchProducts } from "@/lib/catalog";
import { ProductCardAsync } from "@/components/storefront/ProductCard";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { dict } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";
import { MountedBlocks } from "@/lib/cms-mounts";

export async function generateMetadata() {
  return buildMetadata({ title: "فروشگاه", path: "/shop" });
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ShopPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const s = await getSettings();
  const t = dict((s["general.defaultLanguage"] as string) || "fa");
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const catId = typeof sp.cat === "string" ? sp.cat : undefined;
  const sort = (typeof sp.sort === "string" ? sp.sort : "newest") as "newest" | "cheapest" | "expensive";
  const page = Number(sp.page ?? 1);

  const { total, pages, products } = await searchProducts({ q, categoryId: catId, sort, page, perPage: 12 });
  const categories = await prisma.category.findMany({ where: { isActive: true, parentId: null }, include: { children: true }, orderBy: { sortOrder: "asc" } });

  const cards = products.map((p) => {
    let free = 0;
    let variantFree = 0;
    for (const [key, v] of p.stockMap) {
      const avail = v.quantity - v.reserved;
      if (key === `${p.id}|`) free = avail; else variantFree += avail;
    }
    return (
      <ProductCardAsync key={p.id} product={{
        id: p.id, slug: p.slug, name: p.name, price: p.price,
        salePrice: p.variants.length === 0 ? p.salePrice ?? null : null,
        image: p.images[0]?.url, quantityOnHand: Math.max(free, variantFree),
        allowBackorder: p.allowBackorder, variantCount: p.variants.length,
      }} />
    );
  });

  const qs = (over: Record<string, string | number>) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (catId) params.set("cat", catId);
    if (sort !== "newest") params.set("sort", sort);
    for (const [k, v] of Object.entries(over)) params.set(k, String(v));
    return `/shop?${params.toString()}`;
  };

  return (
    <>
      <MountedBlocks route="shop" position="top" />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside aria-label={t.filters} className="space-y-4">
        <div className="card p-4">
          <p className="mb-3 font-bold">{t.categories}</p>
          <ul className="space-y-1.5 text-sm">
            <li><Link href={qs({ cat: "" })} className={!catId ? "font-bold text-primary" : "text-muted hover:text-primary"}>{t.all}</Link></li>
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={qs({ cat: c.id })} className={catId === c.id ? "font-bold text-primary" : "text-muted hover:text-primary"}>{c.name}</Link>
                <ul className="ms-3 mt-1 space-y-1">
                  {c.children.filter((ch) => ch.isActive).map((ch) => (
                    <li key={ch.id}><Link href={qs({ cat: ch.id })} className={catId === ch.id ? "font-bold text-primary" : "text-muted hover:text-primary"}>{ch.name}</Link></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="font-heading text-xl font-bold">{t.shop} {q ? `— «${q}»` : ""} <span className="text-sm font-normal text-muted">({total} کالا)</span></h1>
          <div className="ms-auto flex gap-2 text-sm">
            {(["newest", "cheapest", "expensive"] as const).map((k) => (
              <Link key={k} href={qs({ sort: k })} className={sort === k ? "font-bold text-primary" : "text-muted hover:text-primary"}>
                {k === "newest" ? t.newest : k === "cheapest" ? t.cheapest : t.expensive}
              </Link>
            ))}
          </div>
        </div>
        {products.length === 0 ? (
          <p className="card p-10 text-center text-muted">{t.noProducts}</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">{cards}</div>
        )}
        {pages > 1 && (
          <nav className="mt-6 flex justify-center gap-2" aria-label={t.page}>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link key={n} href={qs({ page: n })} aria-current={n === page ? "page" : undefined}
                className={n === page ? "grid h-9 w-9 place-items-center rounded-btn bg-primary text-white" : "grid h-9 w-9 place-items-center rounded-btn border border-borderc text-muted hover:border-primary"}>
                {n}
              </Link>
            ))}
          </nav>
        )}
      </section>
    </div>
      <MountedBlocks route="shop" position="bottom" />
    </>
  );
}
