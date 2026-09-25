import { prisma } from "@/lib/db";
import { saveMenuItemAction, deleteMenuItemAction } from "@/app/actions/admin-cms";

export default async function AdminMenus() {
  const menus = await prisma.menu.findMany({ include: { items: { orderBy: { sortOrder: "asc" } } } });

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">منوها</h1>
      {menus.map((menu) => {
        const roots = menu.items.filter((i) => !i.parentId);
        return (
          <section key={menu.id} className="card p-4">
            <h2 className="mb-3 font-bold">{menu.name} <span className="text-xs text-muted" dir="ltr">{menu.key}</span></h2>
            <ul className="mb-3 space-y-1 text-sm">
              {roots.map((i) => (
                <li key={i.id} className="rounded-btn bg-background px-3 py-2">
                  <span className={i.isHidden ? "text-muted line-through" : ""}>{i.label}</span> <span className="text-xs text-muted" dir="ltr">{i.href}</span>
                  {menu.items.filter((ch) => ch.parentId === i.id).map((ch) => (
                    <span key={ch.id} className="ms-3 text-xs">↳ {ch.label}</span>
                  ))}
                  <form action={deleteMenuItemAction} className="inline">
                    <input type="hidden" name="id" value={i.id} />
                    <button className="ms-2 text-xs text-danger">حذف</button>
                  </form>
                </li>
              ))}
              {roots.length === 0 && <li className="text-muted">آیتمی ندارد</li>}
            </ul>
            <form action={saveMenuItemAction} className="flex flex-wrap items-end gap-2 text-sm">
              <input type="hidden" name="menuKey" value={menu.key} />
              <div><label className="label">عنوان *</label><input name="label" required className="input !w-40" /></div>
              <div><label className="label">آدرس *</label><input name="href" required placeholder="/shop یا https://" className="input !w-48" dir="ltr" /></div>
              <div>
                <label className="label">والد</label>
                <select name="parentId" className="input !w-36">
                  <option value="">—</option>
                  {roots.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
                </select>
              </div>
              <div><label className="label">ترتیب</label><input name="sortOrder" type="number" defaultValue={0} className="input !w-20" /></div>
              <button className="btn-primary !py-2 !text-sm">افزودن آیتم</button>
            </form>
          </section>
        );
      })}
    </div>
  );
}
