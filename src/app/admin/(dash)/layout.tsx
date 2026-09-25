import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { adminLogoutAction } from "@/app/actions/auth";
import { storeName } from "@/lib/settings";
import { backupStatus } from "@/lib/backups";

const NAV = [
  { href: "/admin", label: "پیشخوان", icon: "📊" },
  { href: "/admin/orders", label: "سفارش‌ها", icon: "🧾" },
  { href: "/admin/products", label: "محصولات", icon: "📦" },
  { href: "/admin/categories", label: "دسته‌بندی، برند و ویژگی‌ها", icon: "🗂" },
  { href: "/admin/inventory", label: "انبار", icon: "🏬" },
  { href: "/admin/customers", label: "مشتریان", icon: "👥" },
  { href: "/admin/coupons", label: "کدهای تخفیف", icon: "🏷" },
  { href: "/admin/gift-cards", label: "کارت‌های هدیه", icon: "🎁" },
  { href: "/admin/pages", label: "صفحات و صفحه‌ساز", icon: "🧩" },
  { href: "/admin/menus", label: "منوها", icon: "🧭" },
  { href: "/admin/banners", label: "بنرها", icon: "🖼" },
  { href: "/admin/blog", label: "مجله", icon: "📝" },
  { href: "/admin/shipping", label: "ارسال و مالیات", icon: "🚚" },
  { href: "/admin/notifications", label: "ایمیل و اطلاع‌رسانی", icon: "✉️" },
  { href: "/admin/integrations", label: "درگاه پرداخت و پیامک", icon: "🔌" },
  { href: "/admin/settings", label: "تنظیمات فروشگاه", icon: "⚙️" },
  { href: "/admin/audit-logs", label: "گزارش رخدادها", icon: "🕵️" },
  { href: "/admin/backups", label: "پشتیبان‌گیری", icon: "💾" },
  { href: "/admin/account", label: "حساب مدیر", icon: "🔐" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getSessionUser("admin").catch(() => null);
  if (!admin || admin.role !== "ADMIN") redirect("/admin/login");
  const name = await storeName();
  const backup = await backupStatus();

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-e border-borderc bg-surface p-3 lg:block">
        <p className="mb-4 px-2 font-heading font-bold text-primary">{name}</p>
        <nav aria-label="مدیریت" className="space-y-0.5 text-sm">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="flex items-center gap-2 rounded-btn px-3 py-2 hover:bg-background">
              <span aria-hidden>{n.icon}</span>{n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 rounded-card bg-background p-3 text-xs text-muted">
          <p>آخرین پشتیبان: {backup.lastOk ? backup.lastOk.createdAt.toLocaleDateString("fa-IR") : "—"}</p>
          <p className={backup.ageHours != null && backup.ageHours > 30 ? "text-danger" : ""}>
            {backup.ageHours != null ? `${Math.round(backup.ageHours)} ساعت پیش` : "پشتیبانی ثبت نشده"}
          </p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-borderc bg-surface px-4 py-2.5">
          <span className="lg:hidden font-bold text-primary">{name}</span>
          <div className="ms-auto flex items-center gap-3 text-sm">
            <Link href="/" target="_blank" className="text-muted hover:text-primary">مشاهده سایت ↗</Link>
            <span className="text-muted">{admin.email ?? admin.phone}</span>
            <form action={adminLogoutAction}><button className="text-danger hover:underline">خروج</button></form>
          </div>
        </header>
        <nav aria-label="مدیریت موبایل" className="flex gap-1 overflow-x-auto border-b border-borderc bg-surface px-2 py-1.5 text-xs lg:hidden">
          {NAV.map((n) => <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-btn px-2 py-1 hover:bg-background">{n.label}</Link>)}
        </nav>
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
