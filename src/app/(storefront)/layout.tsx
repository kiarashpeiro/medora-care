import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { issueCaptcha } from "@/lib/captcha";
import { Header } from "@/components/storefront/Header";
import { Footer } from "@/components/storefront/Footer";
import { OtpLoginModal } from "@/components/storefront/OtpLoginModal";
import { getSessionUser } from "@/lib/auth";
import Link from "next/link";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const user = await getSessionUser("customer").catch(() => null);
  const isAdmin = user?.role === "ADMIN";
  const maintenance = s["general.maintenanceMode"] as boolean;
  const announcement = await prisma.banner.findFirst({
    where: { placement: "announcement", isActive: true, OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }] }] },
  });

  // Maintenance mode: admins keep preview access; customers see the notice.
  if (maintenance && !isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center p-8 text-center">
        <div>
          <p className="mb-3 font-heading text-2xl font-bold text-primary">{s["general.storeName"] as string}</p>
          <p className="mb-6 text-muted">{s["general.maintenanceMessage"] as string}</p>
          <Link href="/login" className="text-xs text-muted underline">ورود مدیر</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {announcement && (
        <div className="bg-primary py-2 text-center text-xs font-medium text-white md:text-sm">
          {announcement.title}
        </div>
      )}
      <Header />
      <main className="container-site flex-1 py-6">{children}</main>
      <Footer />
      <OtpLoginModal initialCt={issueCaptcha().sid} />
      <CookieConsent />
    </>
  );
}

import { cookies } from "next/headers";

async function CookieConsent() {
  const jar = await cookies();
  if (jar.get("mc_cookie_ok")) return null;
  return (
    <div role="dialog" aria-label="مدیریت کوکی" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-2xl card p-4 md:flex md:items-center md:gap-4">
      <p className="text-sm leading-6">ما از کوکی‌های ضروری برای عملکرد فروشگاه استفاده می‌کنیم. جزئیات در <Link href="/p/cookie-policy" className="text-primary underline">سیاست کوکی</Link>.</p>
      <form action="/api/cookie-consent" method="post" className="mt-3 md:mt-0 md:ms-auto">
        <button className="btn-primary !py-1.5 !text-xs">تایید می‌کنم</button>
      </form>
    </div>
  );
}
