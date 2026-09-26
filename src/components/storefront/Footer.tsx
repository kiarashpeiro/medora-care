import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings, storeName } from "@/lib/settings";

export async function Footer() {
  const s = await getSettings();
  const name = await storeName();
  const menus = await prisma.menu.findMany({ where: { key: { in: ["footer", "secondary"] } }, include: { items: { where: { isHidden: false }, orderBy: { sortOrder: "asc" } } } });
  const social = (s["general.social"] ?? {}) as Record<string, string>;
  return (
    <footer className="mt-16 border-t border-borderc bg-surface">
      <div className="container-site grid gap-8 py-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="mb-2 font-heading text-lg font-bold text-primary">{name}</p>
          <p className="max-w-md text-sm leading-7 text-muted">{s["general.brandDescription"] as string}</p>
          <p className="mt-3 text-sm text-muted">{s["general.footerText"] as string}</p>
          <div className="mt-3 flex gap-3 text-sm">
            {Object.entries(social).filter(([, v]) => v).map(([k, v]) => (
              <a key={k} href={v} rel="noopener noreferrer nofollow" target="_blank" className="text-primary hover:underline">{k}</a>
            ))}
          </div>
        </div>
        {menus.map((m) => (
          <nav key={m.id} aria-label={m.name}>
            <p className="mb-3 font-bold">{m.name}</p>
            <ul className="space-y-2 text-sm text-muted">
              {m.items.map((i) => (
                <li key={i.id}><Link href={i.href} className="hover:text-primary">{i.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      {/* Trust seal (Enamad) — rendered only after the admin uploads the badge. */}
      {Boolean(s["theme.enamadImage"]) && (
        <div className="border-t border-borderc py-6">
          <div className="container-site flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s["theme.enamadImage"] as string} alt="نماد اعتماد الکترونیکی" className="h-28 w-auto rounded-card object-contain" loading="lazy" />
          </div>
        </div>
      )}
      <div className="border-t border-borderc py-4 text-center text-xs text-muted">
        <p>{s["general.copyright"] as string}</p>
        {(s["general.legalInfo"] as string) ? <p className="mt-1">{s["general.legalInfo"] as string}</p> : null}
      </div>
    </footer>
  );
}
