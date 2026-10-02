/**
 * Renders page-builder blocks server-side. Customer-facing production renderer:
 * hidden blocks are skipped, custom HTML is sanitized (no script execution).
 */
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { searchProducts, availabilityFor } from "@/lib/catalog";
import { ProductCardAsync, Price } from "@/components/storefront/ProductCard";
import { dict } from "@/lib/i18n";
import Link from "next/link";
import type { Block, BlockStyle } from "@/lib/blocks";
import DOMPurify from "isomorphic-dompurify";

function styleToClass(style?: BlockStyle): string {
  const parts: string[] = [];
  if (style?.paddingY != null) parts.push(`py-[${style.paddingY}px]`);
  if (style?.hiddenMobile) parts.push("hidden md:block");
  if (style?.hiddenDesktop) parts.push("md:hidden");
  return parts.join(" ");
}
function styleToCss(style?: BlockStyle): Record<string, string> {
  const css: Record<string, string> = {};
  if (style?.bgColor) css.background = style.bgColor;
  if (style?.textColor) css.color = style.textColor;
  return css;
}

export async function BlockRenderer({ blocks, preview = false }: { blocks: Block[]; preview?: boolean }) {
  const nodes: React.ReactNode[] = [];
  for (const block of blocks) {
    if (block.style?.hidden && !preview) continue;
    nodes.push(await renderBlock(block, preview));
  }
  return <>{nodes}</>;
}

async function renderBlock(block: Block, preview: boolean): Promise<React.ReactNode> {
  const s = await getSettings();
  const t = dict((s["general.defaultLanguage"] as string) || "fa");
  const cls = styleToClass(block.style);
  const css = styleToCss(block.style);

  switch (block.type) {
    case "hero": {
      const p = block.props;
      return (
        <section key={block.id} className={`hero-glow relative overflow-hidden rounded-card ${cls}`} style={css}>
          <div className="grid min-h-[280px] place-items-center bg-gradient-to-bl from-primary/10 via-transparent to-secondary/10 p-8 text-center md:min-h-[380px]">
            {p.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" aria-hidden />
            ) : null}
            <div className="relative">
              <h1 className="mb-3 font-heading text-3xl font-bold md:text-4xl">{p.title}</h1>
              {p.subtitle && <p className="mb-5 text-muted md:text-lg">{p.subtitle}</p>}
              {p.ctaLabel && (
                <Link href={p.ctaHref ?? "/shop"} className="btn-primary">{p.ctaLabel}</Link>
              )}
            </div>
          </div>
        </section>
      );
    }
    case "heading": {
      const Tag = `h${block.props.level ?? 2}` as "h1" | "h2" | "h3";
      const align = block.props.align === "center" ? "text-center" : block.props.align === "end" ? "text-end" : "text-start";
      return <Tag key={block.id} className={`mb-4 font-heading font-bold ${align} ${cls}`} style={css}>{block.props.text}</Tag>;
    }
    case "text": {
      return <div key={block.id} className={`leading-8 text-foreground/90 ${cls}`} style={css} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.props.html) }} />;
    }
    case "image": {
      return (
        <div key={block.id} className={cls} style={css}>
          <Link href={block.props.href ?? "#"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={block.props.src} alt={block.props.alt ?? ""} loading="lazy" className={`mx-auto block w-full object-contain ${block.props.rounded ? "rounded-card" : ""}`} style={{ maxWidth: block.props.maxWidth ? `${block.props.maxWidth}px` : undefined }} />
          </Link>
        </div>
      );
    }
    case "video":
      return (
        <div key={block.id} className={cls} style={css}>
          <video src={block.props.src} poster={block.props.poster} controls className="w-full rounded-card" preload="metadata" />
        </div>
      );
    case "button":
      return (
        <div key={block.id} className={cls} style={css}>
          <Link href={block.props.href} className={block.props.variant === "outline" ? "btn-outline" : "btn-primary"}>{block.props.label}</Link>
        </div>
      );
    case "productGrid": {
      const p = block.props;
      const query: Parameters<typeof searchProducts>[0] = { perPage: p.limit };
      if (p.source === "featured") query.filters = {}; // featured flag below
      const cats = p.categorySlug ? await prisma.category.findUnique({ where: { slug: p.categorySlug } }) : null;
      if (cats) query.categoryId = cats.id;
      const featuredInclude = { images: { take: 1, orderBy: { sortOrder: "asc" as const } }, inventory: { where: { variantId: "" } }, variants: { select: { id: true } } } as const;
      type GridProduct = { id: string; slug: string; name: string; price: number; salePrice: number | null; allowBackorder: boolean; images: { url: string }[]; inventory: { quantity: number; reserved: number }[]; variants: { id: string }[] };
      let products: GridProduct[];
      if (p.source === "featured") {
        products = await prisma.product.findMany({ where: { status: "PUBLISHED", isFeatured: true }, take: p.limit, include: featuredInclude, orderBy: { createdAt: "desc" } });
      } else if (p.source === "manual" && p.productIds?.length) {
        products = await prisma.product.findMany({ where: { status: "PUBLISHED", id: { in: p.productIds } }, take: p.limit, include: featuredInclude });
      } else {
        products = (await searchProducts(query)).products as unknown as GridProduct[];
      }
      const cards = products.map((prod) => {
        const inv = prod.inventory[0];
        const labels = s["inventory.labels"] as Record<string, string>;
        const avail = availabilityFor(inv?.quantity ?? 0, inv?.reserved ?? 0, prod.allowBackorder, labels);
        return (
          <ProductCardAsync key={prod.id} product={{
            id: prod.id, slug: prod.slug, name: prod.name, price: prod.price,
            salePrice: prod.variants.length === 0 ? prod.salePrice ?? null : null,
            image: prod.images[0]?.url, quantityOnHand: (inv?.quantity ?? 0) - (inv?.reserved ?? 0),
            allowBackorder: prod.allowBackorder, variantCount: prod.variants.length,
          }} />
        );
      });
      return (
        <section key={block.id} className={`section-spacing ${cls}`} style={css}>
          {p.title && <div className="mb-4 flex items-center justify-between"><h2 className="font-heading text-xl font-bold">{p.title}</h2><Link href="/shop" className="text-sm text-primary hover:underline">{t.viewAll}</Link></div>}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{cards}</div>
        </section>
      );
    }
    case "productCarousel": {
      const products = await prisma.product.findMany({
        where: { status: "PUBLISHED", isFeatured: block.props.source === "featured" },
        take: block.props.limit,
        orderBy: { createdAt: "desc" },
        include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, inventory: { where: { variantId: "" } }, variants: { select: { id: true } } },
      });
      return (
        <section key={block.id} className={`section-spacing ${cls}`} style={css}>
          {block.props.title && <h2 className="mb-4 font-heading text-xl font-bold">{block.props.title}</h2>}
          <div className="flex gap-4 overflow-x-auto pb-2">
            {products.map((prod) => (
              <div key={prod.id} className="w-44 shrink-0 sm:w-52">
                <ProductCardAsync product={{ id: prod.id, slug: prod.slug, name: prod.name, price: prod.price, salePrice: prod.salePrice ?? null, image: prod.images[0]?.url, quantityOnHand: (prod.inventory[0]?.quantity ?? 0) - (prod.inventory[0]?.reserved ?? 0), allowBackorder: prod.allowBackorder, variantCount: prod.variants.length }} />
              </div>
            ))}
          </div>
        </section>
      );
    }
    case "categoryGrid": {
      const cats = await prisma.category.findMany({
        where: { isActive: true, parentId: block.props.parentSlug ? (await prisma.category.findUnique({ where: { slug: block.props.parentSlug } }))?.id ?? null : null },
        take: block.props.limit,
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { products: true } } },
      });
      return (
        <section key={block.id} className={`section-spacing ${cls}`} style={css}>
          {block.props.title && <h2 className="mb-4 font-heading text-xl font-bold">{block.props.title}</h2>}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {cats.map((c) => (
              <Link key={c.id} href={`/category/${c.slug}`} className="card flex flex-col items-center gap-2 p-5 text-center hover:border-primary">
                {c.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt={c.name} className="h-16 w-16 rounded-full object-cover" loading="lazy" />
                ) : (
                  <span className="grid h-16 w-16 place-items-center rounded-full bg-primary/10 text-2xl text-primary">+</span>
                )}
                <span className="font-medium">{c.name}</span>
                <span className="text-xs text-muted">{t.products}</span>
              </Link>
            ))}
          </div>
        </section>
      );
    }
    case "banner": {
      const b = block.props.bannerId ? await prisma.banner.findUnique({ where: { id: block.props.bannerId } }) : null;
      const title = b?.title ?? block.props.title;
      const image = b?.image ?? block.props.image;
      const href = b?.link ?? block.props.href ?? "#";
      return (
        <section key={block.id} className={`section-spacing ${cls}`} style={css}>
          <Link href={href} className="card relative block overflow-hidden">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt={title ?? ""} className="h-40 w-full object-cover md:h-56" loading="lazy" />
            ) : <div className="h-40 bg-primary/5 md:h-56" />}
            <div className="absolute inset-0 grid place-items-center bg-black/25 p-4 text-center text-white">
              <div>
                <p className="text-lg font-bold md:text-2xl">{title}</p>
                {(b?.subtitle ?? block.props.subtitle) && <p className="mt-1 text-sm">{b?.subtitle ?? block.props.subtitle}</p>}
                {(b?.buttonLabel ?? block.props.buttonLabel) && <span className="btn-primary mt-3 !bg-white !text-primary">{b?.buttonLabel ?? block.props.buttonLabel}</span>}
              </div>
            </div>
          </Link>
        </section>
      );
    }
    case "iconText": {
      const cols = block.props.columns ?? 4;
      return (
        <section key={block.id} className={`section-spacing icon-grid grid grid-cols-2 gap-4 ${cls}`} style={{ ...css, "--icon-cols": cols } as React.CSSProperties}>
          {block.props.items.map((it, i) => (
            <div key={i} className="card flex items-center gap-3 p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-lg text-primary" aria-hidden>{it.icon}</span>
              <div><p className="font-medium">{it.title}</p>{it.text && <p className="text-xs text-muted">{it.text}</p>}</div>
            </div>
          ))}
        </section>
      );
    }
    case "faq":
      return (
        <section key={block.id} className={`section-spacing ${cls}`} style={css}>
          {block.props.title && <h2 className="mb-4 font-heading text-xl font-bold">{block.props.title}</h2>}
          <div className="space-y-2">
            {block.props.items.map((it, i) => (
              <details key={i} className="card p-4">
                <summary className="cursor-pointer font-medium">{it.q}</summary>
                <p className="mt-2 text-sm leading-7 text-muted">{it.a}</p>
              </details>
            ))}
          </div>
        </section>
      );
    case "blogList": {
      const posts = await prisma.blogPost.findMany({
        where: { status: "PUBLISHED", category: block.props.category || undefined },
        take: block.props.limit,
        orderBy: { publishAt: "desc" },
      });
      return (
        <section key={block.id} className={`section-spacing ${cls}`} style={css}>
          {block.props.title && <div className="mb-4 flex items-center justify-between"><h2 className="font-heading text-xl font-bold">{block.props.title}</h2><Link href="/blog" className="text-sm text-primary hover:underline">{t.viewAll}</Link></div>}
          {posts.length === 0 ? (
            <p className="card p-8 text-center text-sm text-muted">به‌زودی مقالات تخصصی سلامت اینجا منتشر می‌شود.</p>
          ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {posts.map((p) => (
              <Link key={p.id} href={`/blog/${p.slug}`} className="card overflow-hidden hover:border-primary">
                {p.coverImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.coverImage} alt={p.title} className="h-36 w-full object-cover" loading="lazy" />
                )}
                <div className="p-4">
                  <p className="font-medium leading-7">{p.title}</p>
                  {p.excerpt && <p className="mt-1 line-clamp-2 text-xs text-muted">{p.excerpt}</p>}
                </div>
              </Link>
            ))}
          </div>
          )}
        </section>
      );
    }
    case "contactSection": {
      const phone = s["general.contactPhone"] as string;
      const email = s["general.contactEmail"] as string;
      const address = s["general.contactAddress"] as string;
      const hours = s["general.businessHours"] as string;
      return (
        <section key={block.id} className={`section-spacing grid gap-6 md:grid-cols-2 ${cls}`} style={css}>
          <div className="card p-6">
            <h2 className="mb-4 font-heading text-xl font-bold">{block.props.title ?? t.contact}</h2>
            <ul className="space-y-2 text-sm text-muted">
              <li>📞 {phone}</li>
              <li>✉️ {email}</li>
              <li>📍 {address}</li>
              {hours && <li>🕘 {hours}</li>}
            </ul>
          </div>
          {block.props.showForm !== false && <ContactForm />}
        </section>
      );
    }
    case "newsletter": {
      return (
        <section key={block.id} className={`section-spacing card p-6 text-center ${cls}`} style={css}>
          <h2 className="font-heading text-xl font-bold">{block.props.title ?? "خبرنامه"}</h2>
          {block.props.text && <p className="mt-1 text-sm text-muted">{block.props.text}</p>}
          <form className="mx-auto mt-4 flex max-w-md gap-2">
            <input type="email" name="email" required className="input" placeholder="ایمیل شما" aria-label="ایمیل" />
            <button className="btn-primary shrink-0">{t.submit}</button>
          </form>
        </section>
      );
    }
    case "html":
      return <div key={block.id} className={cls} style={css} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.props.html, { FORBID_TAGS: ["script", "iframe", "object", "embed", "form"], FORBID_ATTR: ["onerror", "onload", "onclick"] }) }} />;
    case "spacer":
      return <div key={block.id} style={{ height: block.props.height }} aria-hidden className={cls} />;
    case "divider":
      return <hr key={block.id} className={`border-borderc ${cls}`} style={css} />;
    case "columns": {
      const ratio = block.props.ratio ?? "1-1-1";
      const gridCols = ratio === "1-1" ? "md:grid-cols-2" : ratio === "1-2" ? "md:grid-cols-[1fr_2fr]" : ratio === "2-1" ? "md:grid-cols-[2fr_1fr]" : "md:grid-cols-3";
      return (
        <div key={block.id} className={`grid gap-4 ${gridCols} ${cls}`} style={css}>
          {await Promise.all(block.props.blocks.map((b) => renderBlock(b, preview)))}
        </div>
      );
    }
    case "container": {
      return (
        <div key={block.id} className={`card p-5 ${cls}`} style={css}>
          {await Promise.all(block.props.blocks.map((b) => renderBlock(b, preview)))}
        </div>
      );
    }
  }
}

import { submitContactAction } from "@/app/actions/contact";

function ContactForm() {
  return (
    <form action={submitContactAction} className="card space-y-3 p-6">
      <p className="font-bold">فرم تماس</p>
      <div><label className="label" htmlFor="cf-name">نام</label><input id="cf-name" name="name" required className="input" /></div>
      <div><label className="label" htmlFor="cf-phone">شماره تماس</label><input id="cf-phone" name="phone" required className="input" dir="ltr" /></div>
      <div><label className="label" htmlFor="cf-message">پیام</label><textarea id="cf-message" name="message" required rows={4} className="input" /></div>
      <button className="btn-primary w-full">ارسال پیام</button>
    </form>
  );
}
