import { prisma } from "@/lib/db";
import { saveCategoryAction, deleteCategoryAction, saveBrandAction, saveAttributeAction, deleteAttributeAction, saveCustomFieldAction, deleteCustomFieldAction } from "@/app/actions/admin-catalog";
import { safeJson } from "@/lib/shipping";
import { Fragment } from "react";
import { ConfirmButton } from "../ConfirmButton";

export default async function AdminCategories() {
  const [categories, brands, attributes, customFields] = await Promise.all([
    prisma.category.findMany({ include: { parent: true, _count: { select: { products: true } } }, orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }] }),
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
    prisma.productAttribute.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { values: true } } } }),
    prisma.customFieldDefinition.findMany({ orderBy: [{ entity: "asc" }, { sortOrder: "asc" }] }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">دسته‌بندی‌ها، برندها و ویژگی‌ها</h1>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-3 font-bold">دسته‌بندی‌ها ({categories.length})</h2>
          <div className="mb-4 space-y-1.5 text-sm">
            {categories.map((c) => (
              <div key={c.id} className="rounded-btn bg-background px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span>{c.parent ? `↳ ${c.name}` : <b>{c.name}</b>} <span className="text-xs text-muted">({c._count.products} کالا)</span> {!c.isActive && <span className="badge bg-warning/10 text-warning">غیرفعال</span>}</span>
                  <form action={deleteCategoryAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <ConfirmButton label="حذف" confirmMessage="این دسته و محصولات وابسته به آن قطع می‌شوند. مطمئنید؟" />
                  </form>
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs text-primary">✎ ویرایش دسته</summary>
                  <form action={saveCategoryAction} className="mt-2 grid gap-2 border-t border-borderc pt-2">
                    <input type="hidden" name="id" value={c.id} />
                    <div className="grid grid-cols-2 gap-2">
                      <input name="name" required defaultValue={c.name} placeholder="نام دسته *" className="input" />
                      <input name="slug" defaultValue={c.slug} placeholder="نامک (خالی = از نام)" className="input" dir="ltr" />
                    </div>
                    <select name="parentId" defaultValue={c.parentId ?? ""} className="input">
                      <option value="">دسته والد (اختیاری)</option>
                      {categories.filter((p) => !p.parentId && p.id !== c.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <input name="image" defaultValue={c.image ?? ""} placeholder="آدرس تصویر" className="input" dir="ltr" />
                    <textarea name="description" defaultValue={c.description ?? ""} placeholder="توضیح" rows={2} className="input" />
                    <div className="grid grid-cols-2 gap-2">
                      <input name="sortOrder" type="number" defaultValue={c.sortOrder} placeholder="ترتیب" className="input" />
                      <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" defaultChecked={c.isActive} /> فعال</label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input name="seoTitle" defaultValue={c.seoTitle ?? ""} placeholder="عنوان سئو" className="input" />
                      <input name="seoDescription" defaultValue={c.seoDescription ?? ""} placeholder="توضیح سئو" className="input" />
                    </div>
                    <button className="btn-primary !py-2 !text-sm">ذخیره تغییرات</button>
                  </form>
                </details>
              </div>
            ))}
            {categories.length === 0 && <p className="py-3 text-center text-muted">دسته‌ای ثبت نشده</p>}
          </div>
          <details>
            <summary className="cursor-pointer text-sm font-bold text-primary">+ افزودن دسته‌بندی</summary>
            <form action={saveCategoryAction} className="mt-3 grid gap-2 text-sm">
              <input name="name" required placeholder="نام دسته *" className="input" />
              <input name="slug" placeholder="نامک (اختیاری)" className="input" dir="ltr" />
              <select name="parentId" className="input">
                <option value="">دسته والد (اختیاری)</option>
                {categories.filter((c) => !c.parentId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input name="image" placeholder="آدرس تصویر" className="input" dir="ltr" />
              <textarea name="description" placeholder="توضیح" rows={2} className="input" />
              <input name="sortOrder" type="number" placeholder="ترتیب" className="input" />
              <button className="btn-primary !py-2 !text-sm">ذخیره دسته</button>
            </form>
          </details>
        </div>

        <div className="card p-4">
          <h2 className="mb-3 font-bold">برندها ({brands.length})</h2>
          <ul className="mb-4 space-y-1.5 text-sm">
            {brands.map((b) => (
              <li key={b.id} className="rounded-btn bg-background px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span>{b.name} <span className="text-xs text-muted" dir="ltr">{b.slug}</span></span>
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs text-primary">✎ ویرایش برند</summary>
                  <form action={saveBrandAction} className="mt-2 grid grid-cols-2 gap-2 border-t border-borderc pt-2">
                    <input type="hidden" name="id" value={b.id} />
                    <input name="name" required defaultValue={b.name} placeholder="نام برند *" className="input" />
                    <input name="slug" defaultValue={b.slug} placeholder="نامک (خالی = از نام)" className="input" dir="ltr" />
                    <button className="btn-primary !py-2 !text-sm">ذخیره تغییرات</button>
                  </form>
                </details>
              </li>
            ))}
            {brands.length === 0 && <li className="py-3 text-center text-muted">برندی ثبت نشده</li>}
          </ul>
          <form action={saveBrandAction} className="flex gap-2 text-sm">
            <input name="name" required placeholder="نام برند *" className="input" />
            <button className="btn-outline !py-2 !text-sm">افزودن</button>
          </form>
        </div>
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-bold">ویژگی‌های محصول (پایه فیلترها و تنوع‌ها)</h2>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-borderc text-xs text-muted"><th className="p-2 text-start">نام</th><th className="p-2 text-start">فیلتر</th><th className="p-2 text-start">جستجو</th><th className="p-2 text-start">مقادیر ثبت‌شده</th><th className="p-2"></th></tr></thead>
          <tbody className="divide-y divide-borderc">
            {attributes.map((a) => (
              <Fragment key={a.id}>
                <tr>
                  <td className="p-2">{a.name} <span className="text-xs text-muted" dir="ltr">{a.slug}</span></td>
                  <td className="p-2">{a.isFilterable ? "✓" : "—"}</td>
                  <td className="p-2">{a.isSearchable ? "✓" : "—"}</td>
                  <td className="p-2 text-xs text-muted">{safeJson<string[]>(a.choices, []).join("، ") || "—"}</td>
                  <td className="p-2"><form action={deleteAttributeAction}><input type="hidden" name="id" value={a.id} /><ConfirmButton label="حذف" confirmMessage="این ویژگی حذف شود؟" /></form></td>
                </tr>
                <tr>
                  <td colSpan={5} className="p-0">
                    <details>
                      <summary className="cursor-pointer px-2 py-1.5 text-xs text-primary">✎ ویرایش ویژگی</summary>
                      <form action={saveAttributeAction} className="flex flex-wrap items-end gap-2 border-t border-borderc p-2">
                        <input type="hidden" name="id" value={a.id} />
                        <div><label className="label">نام *</label><input name="name" required defaultValue={a.name} className="input !w-40" /></div>
                        <div><label className="label">نوع</label><select name="fieldType" defaultValue={a.fieldType} className="input !w-28"><option value="text">متن</option><option value="select">انتخابی</option><option value="number">عدد</option></select></div>
                        <div><label className="label">گزینه‌ها</label><input name="choices" defaultValue={safeJson<string[]>(a.choices, []).join("، ")} placeholder="قرمز، آبی، سبز" className="input !w-52" /></div>
                        <label className="flex items-center gap-1 pb-2.5 text-xs"><input type="checkbox" name="isFilterable" defaultChecked={a.isFilterable} /> فیلتر</label>
                        <label className="flex items-center gap-1 pb-2.5 text-xs"><input type="checkbox" name="isSearchable" defaultChecked={a.isSearchable} /> جستجو</label>
                        <label className="flex items-center gap-1 pb-2.5 text-xs"><input type="checkbox" name="isPublic" defaultChecked={a.isPublic} /> عمومی</label>
                        <button className="btn-primary !py-2 !text-sm">ذخیره تغییرات</button>
                      </form>
                    </details>
                  </td>
                </tr>
              </Fragment>
            ))}
            {attributes.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-muted">ویژگی‌ای ثبت نشده</td></tr>}
          </tbody>
        </table>
        <form action={saveAttributeAction} className="mt-3 flex flex-wrap items-end gap-2 text-sm">
          <div><label className="label">نام ویژگی *</label><input name="name" required placeholder="رنگ، سایز، مدل…" className="input !w-40" /></div>
          <div><label className="label">نوع</label><select name="fieldType" className="input !w-28"><option value="text">متن</option><option value="select">انتخابی</option><option value="number">عدد</option></select></div>
          <div><label className="label">گزینه‌ها (برای انتخابی)</label><input name="choices" placeholder="قرمز، آبی، سبز" className="input !w-52" /></div>
          <label className="flex items-center gap-1 pb-2.5 text-xs"><input type="checkbox" name="isFilterable" defaultChecked /> فیلتر</label>
          <label className="flex items-center gap-1 pb-2.5 text-xs"><input type="checkbox" name="isSearchable" /> جستجو</label>
          <button className="btn-primary !py-2 !text-sm">افزودن ویژگی</button>
        </form>
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-bold">فیلدهای سفارشی (محصول / مشتری / تسویه)</h2>
        <div className="mb-3 space-y-1.5 text-sm">
          {customFields.map((f) => (
            <div key={f.id} className="flex items-center justify-between rounded-btn bg-background px-3 py-2">
              <span><b>{f.label}</b> <span className="text-xs text-muted" dir="ltr">{f.entity}/{f.name}</span> {f.isRequired && <span className="text-xs text-danger">الزامی</span>}</span>
              <form action={deleteCustomFieldAction}>
                <input type="hidden" name="id" value={f.id} />
                <ConfirmButton label="حذف" confirmMessage="این ویژگی حذف شود؟" />
              </form>
            </div>
          ))}
          {customFields.length === 0 && <p className="text-muted">فیلدی ثبت نشده</p>}
        </div>
        <form action={saveCustomFieldAction} className="flex flex-wrap items-end gap-2 text-sm">
          <div><label className="label">موجودیت</label><select name="entity" className="input !w-32"><option value="PRODUCT">محصول</option><option value="CUSTOMER">مشتری</option><option value="CHECKOUT">تسویه</option></select></div>
          <div><label className="label">نام دستگاه *</label><input name="name" required placeholder="ingredients_fa" className="input !w-36" dir="ltr" /></div>
          <div><label className="label">برچسب *</label><input name="label" required placeholder="برچسب نمایشی" className="input !w-40" /></div>
          <div><label className="label">نوع</label><select name="fieldType" className="input !w-28"><option value="text">متن</option><option value="textarea">متن بلند</option><option value="number">عدد</option><option value="select">انتخابی</option><option value="checkbox">چک‌باکس</option></select></div>
          <div><label className="label">گزینه‌ها</label><input name="choices" className="input !w-44" /></div>
          <label className="flex items-center gap-1 pb-2.5 text-xs"><input type="checkbox" name="isRequired" /> الزامی</label>
          <button className="btn-primary !py-2 !text-sm">افزودن فیلد</button>
        </form>
      </section>
    </div>
  );
}
