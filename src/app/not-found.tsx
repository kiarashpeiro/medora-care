import Link from "next/link";
import { Header } from "@/components/storefront/Header";
import { Footer } from "@/components/storefront/Footer";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="container-site flex flex-1 items-center justify-center py-16 text-center">
        <div>
          <p className="mb-2 font-heading text-6xl font-bold text-primary">۴۰۴</p>
          <h1 className="mb-3 font-heading text-xl font-bold">صفحه پیدا نشد</h1>
          <p className="mb-6 max-w-md text-sm leading-7 text-muted">
            صفحه‌ای که به‌دنبال آن هستید وجود ندارد یا حذف شده است. می‌توانید از فروشگاه، ادامه مسیر را دنبال کنید.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/" className="btn-primary">صفحه اصلی</Link>
            <Link href="/shop" className="btn-outline">فروشگاه</Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
