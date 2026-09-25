import { prisma } from "@/lib/db";
import Link from "next/link";
import { createPageAction, deletePageAction } from "@/app/actions/admin-cms";
import { mountRouteLabel } from "@/lib/cms-mounts";

export default async function AdminPages() {
  const pages = await prisma.cmsPage.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="font-heading text-xl font-bold">صفحات ({pages.length})</h1>
      </div>
      <form action={createPageAction} className="card flex flex-wrap items-end gap-2 p-4 text-sm">
        <div><label className="label">عنوان صفحه *</label><input name="title" required className="input !w-56" /></div>
        <div><label className="label">نامک (URL)</label><input name="slug" className="input !w-48" dir="ltr" placeholder="خودکار" /></div>
        <button className="btn-primary !py-2 !text-sm">ایجاد صفحه</button>
      </form>
      <div className="card divide-y divide-borderc">
        {pages.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <Link href={`/admin/pages/${p.id}`} className="flex-1 font-medium hover:text-primary">
              {p.title} <span className="text-xs text-muted" dir="ltr">/{p.slug === "home" ? "" : `p/${p.slug}`}</span>
            </Link>
            {p.mountRoute && (
              <span className="badge bg-primary/10 text-primary">
                سوار بر: {mountRouteLabel(p.mountRoute)} — {p.mountPosition === "top" ? "بالای صفحه" : "پایین صفحه"}
              </span>
            )}
            <span className={`badge ${p.status === "PUBLISHED" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>{p.status === "PUBLISHED" ? "منتشرشده" : "پیش‌نویس"}</span>
            <span className="text-xs text-muted">ویرایش {p.updatedAt.toLocaleDateString("fa-IR")}</span>
            {p.isSystem ? <span className="badge bg-info/10 text-info">سیستمی</span> : (
              <form action={deletePageAction}>
                <input type="hidden" name="id" value={p.id} />
                <button className="text-xs text-danger hover:underline">حذف</button>
              </form>
            )}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">صفحه «home» صفحه اصلی سایت است. هر صفحه را می‌توان مستقل نگه داشت یا روی صفحات سیستم (فروشگاه، مجله، محصول و…) سوار کرد تا چیدمان آن‌ها هم از همین‌جا قابل تغییر باشد — بعد از انتشار فعال می‌شود. پیش‌نویس‌ها تا لحظه انتشار روی سایت عمومی اثری ندارند.</p>
    </div>
  );
}
