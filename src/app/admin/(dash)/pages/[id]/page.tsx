import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { safeJson } from "@/lib/shipping";
import { getSettings } from "@/lib/settings";
import { pageThemeFor } from "@/lib/page-theme";
import { PageBuilder } from "./PageBuilder";
import { PageMetaForm } from "./PageMetaForm";
import { PageThemeEditor } from "./PageThemeEditor";

export default async function PageEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const page = await prisma.cmsPage.findUnique({
    where: { id },
    include: { versions: { orderBy: { createdAt: "desc" }, take: 10 } },
  });
  if (!page) notFound();
  const s = await getSettings();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-xl font-bold">صفحه‌ساز: {page.title}</h1>
        <span className={`badge ${page.status === "PUBLISHED" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>{page.status === "PUBLISHED" ? "نسخه منتشرشده فعال است" : "فقط پیش‌نویس"}</span>
      </div>

      <PageBuilder pageId={page.id} slug={page.slug} initialBlocks={safeJson(page.draftBlocks, [])} />

      <div className="grid gap-4 lg:grid-cols-2">
        <PageMetaForm page={{ id: page.id, title: page.title, seoTitle: page.seoTitle, seoDescription: page.seoDescription, mountRoute: page.mountRoute, mountPosition: page.mountPosition }} />
        <PageThemeEditor pageId={page.id} initialTheme={pageThemeFor(s, page.slug)} />
      </div>

      <section className="card p-4 text-sm">
        <h2 className="mb-2 font-bold">نسخه‌ها ({page.versions.length})</h2>
        <ul className="space-y-1.5">
          {page.versions.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2 rounded-btn bg-background px-3 py-1.5">
              <span className="text-xs">{v.createdAt.toLocaleString("fa-IR")}{v.note ? ` — ${v.note}` : ""}</span>
              <span className="text-xs text-muted" dir="ltr">{v.blocks.length} بایت</span>
            </li>
          ))}
          {page.versions.length === 0 && <li className="text-muted">نسخه‌ای ثبت نشده</li>}
        </ul>
        <p className="mt-2 text-xs text-muted">بازگردانی نسخه: در صفحه‌ساز نسخه دلخواه را انتخاب و ذخیره کنید (هر ذخیره، یک نسخه جدید می‌سازد و قابل بازگشت است). ذخیره‌های خودکارِ پیش‌نمایش زنده نسخه ثبت نمی‌کنند.</p>
      </section>
    </div>
  );
}
