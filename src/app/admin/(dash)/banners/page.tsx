import { prisma } from "@/lib/db";
import { saveBannerAction, deleteBannerAction } from "@/app/actions/admin-cms";

export default async function AdminBanners() {
  const banners = await prisma.banner.findMany({ orderBy: { sortOrder: "asc" } });
  const placements: Record<string, string> = {
    home_hero: "هیرو صفحه اصلی", promo: "بنر تبلیغاتی", category: "دسته‌بندی", announcement: "نوار اعلان بالای سایت",
  };
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">بنرها و اعلان‌ها ({banners.length})</h1>
      <div className="grid gap-3 lg:grid-cols-2">
        {banners.map((b) => (
          <form key={b.id} action={saveBannerAction} className="card space-y-2 p-4 text-sm">
            <input type="hidden" name="id" value={b.id} />
            <div className="flex items-center justify-between">
              <b>{b.title}</b>
              <span className="badge bg-primary/10 text-primary">{placements[b.placement] ?? b.placement}</span>
            </div>
            <input name="title" defaultValue={b.title} className="input" placeholder="عنوان" />
            <input name="subtitle" defaultValue={b.subtitle ?? ""} className="input" placeholder="زیرعنوان" />
            <input name="image" defaultValue={b.image ?? ""} className="input" dir="ltr" placeholder="آدرس تصویر" />
            <div className="grid grid-cols-2 gap-2">
              <input name="link" defaultValue={b.link ?? ""} className="input" dir="ltr" placeholder="لینک" />
              <input name="buttonLabel" defaultValue={b.buttonLabel ?? ""} className="input" placeholder="متن دکمه" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select name="placement" defaultValue={b.placement} className="input">
                {Object.entries(placements).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select name="device" defaultValue={b.device} className="input">
                <option value="all">همه دستگاه‌ها</option><option value="mobile">فقط موبایل</option><option value="desktop">فقط دسکتاپ</option>
              </select>
              <input name="sortOrder" type="number" defaultValue={b.sortOrder} className="input" />
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" defaultChecked={b.isActive} /> فعال</label>
              <button className="btn-outline !py-1.5 !text-xs">ذخیره</button>
            </div>
          </form>
        ))}
      </div>
      <form action={saveBannerAction} className="card space-y-2 p-4 text-sm">
        <h2 className="font-bold">+ بنر جدید</h2>
        <input name="title" required placeholder="عنوان *" className="input" />
        <input name="image" placeholder="آدرس تصویر" className="input" dir="ltr" />
        <div className="grid grid-cols-3 gap-2">
          <select name="placement" className="input">{Object.entries(placements).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <input name="link" placeholder="لینک" className="input" dir="ltr" />
          <input name="buttonLabel" placeholder="متن دکمه" className="input" />
        </div>
        <button className="btn-primary !py-2 !text-sm">ایجاد بنر</button>
      </form>
      <div className="text-xs text-muted">
        <p>حذف بنر:</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {banners.map((b) => (
            <form key={b.id} action={deleteBannerAction}>
              <input type="hidden" name="id" value={b.id} />
              <button className="rounded-btn border border-borderc px-2 py-1 hover:border-danger hover:text-danger">✕ {b.title}</button>
            </form>
          ))}
        </div>
      </div>
    </div>
  );
}
