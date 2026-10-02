import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings, storeName } from "@/lib/settings";
import { getCartLinesForUser } from "@/lib/cart";
import { getSessionUser } from "@/lib/auth";
import { dict } from "@/lib/i18n";
import { logoutAction } from "@/app/actions/auth";
import { LoginModalTrigger } from "./OtpLoginModal";
import { ThemeToggle } from "./ThemeToggle";

export async function Header() {
  const s = await getSettings();
  const name = await storeName();
  const t = dict((s["general.defaultLanguage"] as string) || "fa");
  const user = await getSessionUser("customer");
  const cartLines = await getCartLinesForUser(user?.id ?? null);
  const menu = await prisma.menu.findUnique({ where: { key: "main" }, include: { items: { orderBy: { sortOrder: "asc" } } } });
  const items = (menu?.items ?? []).filter((i) => !i.isHidden);
  const logo = s["theme.logo"] as string;

  return (
    <header className="glass-header sticky top-0 z-40">
      <div className="container-site flex items-center gap-3 py-3">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg font-bold text-primary" aria-label={name}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={name} className="h-9 w-auto" />
          ) : (
            <span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-primary text-white">+</span>
          )}
          <span>{name}</span>
        </Link>

        <nav aria-label={t.shop} className="mx-2 hidden items-center gap-4 md:flex">
          {items.slice(0, 6).map((i) => (
            <Link key={i.id} href={i.href} className="text-sm text-foreground hover:text-primary">{i.label}</Link>
          ))}
        </nav>

        <form action="/shop" className="relative ms-auto hidden max-w-sm flex-1 md:block" role="search">
          <input type="search" name="q" placeholder={t.searchPlaceholder} aria-label={t.search} className="input !pe-10" />
          <button type="submit" aria-label={t.search}
            className="absolute inset-y-0 end-2 my-auto grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-background hover:text-primary">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
            </svg>
          </button>
        </form>

        <div className="ms-auto flex items-center gap-2 md:ms-0">
          <ThemeToggle />
          <Link href="/cart" className="relative rounded-btn p-2 hover:bg-background" aria-label={t.cart}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M6 6h15l-1.5 9h-12z" /><path d="M6 6L5 3H2" /><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /></svg>
            {cartLines.length > 0 && (
              <span className="absolute -top-1 -end-1 grid h-5 w-5 place-items-center rounded-full bg-secondary text-[11px] font-bold text-white">
                {cartLines.reduce((a, l) => a + l.quantity, 0)}
              </span>
            )}
          </Link>
          {user ? (
            <div className="flex items-center gap-2">
              <Link href="/account" className="btn-outline !px-3 !py-1.5">{t.account}</Link>
              <form action={logoutAction}><button className="text-xs text-muted hover:text-danger">{t.logout}</button></form>
            </div>
          ) : (
            <LoginModalTrigger label={t.login} />
          )}
        </div>
      </div>
      {/* mobile search + nav */}
      <div className="container-site pb-2 md:hidden">
        <form action="/shop" className="relative" role="search">
          <input type="search" name="q" placeholder={t.searchPlaceholder} aria-label={t.search} className="input !pe-10" />
          <button type="submit" aria-label={t.search}
            className="absolute inset-y-0 end-2 my-auto grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-background hover:text-primary">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
            </svg>
          </button>
        </form>
        <nav className="mt-2 flex gap-3 overflow-x-auto pb-1 text-sm" aria-label={t.shop}>
          {items.map((i) => (
            <Link key={i.id} href={i.href} className="whitespace-nowrap text-muted hover:text-primary">{i.label}</Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
