"use client";

/** Admin sidebar links with active-page highlighting. */
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNavLink({ href, icon, label }: { href: string; icon: string; label: string }) {
  const pathname = usePathname();
  const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2 rounded-btn px-3 py-2 transition-colors ${
        active ? "bg-primary/10 font-medium text-primary" : "hover:bg-background"
      }`}>
      <span aria-hidden>{icon}</span>{label}
    </Link>
  );
}
