import { saveProductAction } from "@/app/actions/admin-catalog";

export type ProductData = {
  id: string; name: string; slug: string; sku: string | null; barcode: string | null;
  shortDescription: string | null; description: string | null; brandId: string | null; categoryId: string | null;
  price: number; salePrice: number | null; taxClass: string | null; weightGrams: number | null;
  dimensions: string | null; shippingClass: string; status: string; isFeatured: boolean; allowBackorder: boolean;
  stock: number; lowStockThreshold: number;
  manufacturer: string | null; modelNumber: string | null; certifications: string | null; registrationNo: string | null;
  intendedUse: string | null; ingredients: string | null; usage: string | null; precautions: string | null;
  contraindications: string | null; warranty: string | null; returnPolicy: string | null; customNotes: string | null;
  tags: string; downloads: string; seoTitle: string | null; seoDescription: string | null;
};

export function ProductForm({ product, categories, brands, attributes, customFields }: {
  product: ProductData | null;
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
  attributes: { id: string; name: string; value: string }[];
  customFields: { id: string; label: string; type: string; choices: string[]; value: string }[];
}) {
  const p = product;
  const F = ({ name, label, defaultValue, type = "text", required = false, dir, placeholder, step }: {
    name: string; label: string; defaultValue?: string | number | null; type?: string; required?: boolean; dir?: string; placeholder?: string; step?: string;
  }) => (
    <div>
      <label className="label" htmlFor={`pf-${name}`}>{label}</label>
      <input id={`pf-${name}`} name={name} type={type} step={step} required={required} dir={dir} placeholder={placeholder}
        defaultValue={defaultValue ?? ""} className="input" />
    </div>
  );
  const TA = ({ name, label, defaultValue, rows = 3 }: { name: string; label: string; defaultValue?: string | null; rows?: number }) => (
    <div className="sm:col-span-2">
      <label className="label" htmlFor={`pf-${name}`}>{label}</label>
      <textarea id={`pf-${name}`} name={name} rows={rows} defaultValue={defaultValue ?? ""} className="input" />
    </div>
  );

  return (
    <form action={saveProductAction} className="space-y-4">
      {p && <input type="hidden" name="id" value={p.id} />}

      <section className="card space-y-4 p-4">
        <h2 className="font-bold">اطلاعات پایه</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <F name="name" label="نام محصول *" required defaultValue={p?.name} />
          <F name="slug" label="نامک (URL)" defaultValue={p?.slug} dir="ltr" placeholder="خودکار از نام" />
          <F name="sku" label="کد کالا (SKU)" defaultValue={p?.sku} dir="ltr" />
          <F name="barcode" label="بارکد" defaultValue={p?.barcode} dir="ltr" />
          <div>
            <label className="label" htmlFor="pf-categoryId">دسته‌بندی</label>
            <select id="pf-categoryId" name="categoryId" defaultValue={p?.categoryId ?? ""} className="input">
              <option value="">—</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="pf-brandId">برند</label>
            <select id="pf-brandId" name="brandId" defaultValue={p?.brandId ?? ""} className="input">
              <option value="">—</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <TA name="shortDescription" label="توضیح کوتاه" defaultValue={p?.shortDescription} rows={2} />
          <TA name="description" label="توضیح کامل" defaultValue={p?.description} rows={5} />
        </div>
      </section>

      <section className="card space-y-4 p-4">
        <h2 className="font-bold">قیمت، موجودی و ارسال</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <F name="price" label="قیمت (به ریال) *" required type="number" defaultValue={p?.price ?? ""} />
          <F name="salePrice" label="قیمت فروش ویژه" type="number" defaultValue={p?.salePrice ?? ""} />
          <F name="taxClass" label="کلاس مالیاتی" defaultValue={p?.taxClass} dir="ltr" placeholder="خالی = عمومی" />
          <F name="stock" label="موجودی انبار (فقط مدیر می‌بیند)" type="number" defaultValue={p?.stock ?? 0} />
          <F name="lowStockThreshold" label="حد هشدار موجودی" type="number" defaultValue={p?.lowStockThreshold ?? 5} />
          <F name="weightGrams" label="وزن (گرم)" type="number" defaultValue={p?.weightGrams ?? ""} />
          <F name="dimensions" label="ابعاد بسته" defaultValue={p?.dimensions} placeholder="مثلاً 30x20x10" />
          <F name="shippingClass" label="کلاس ارسال" defaultValue={p?.shippingClass ?? "standard"} dir="ltr" />
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="status" value="PUBLISHED" defaultChecked={p?.status === "PUBLISHED"} /> منتشر شود</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="isFeatured" defaultChecked={p?.isFeatured} /> محصول ویژه</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="allowBackorder" defaultChecked={p?.allowBackorder} /> اجازه پیش‌خرید</label>
        </div>
      </section>

      {(attributes.length > 0 || customFields.length > 0) && (
        <section className="card space-y-4 p-4">
          <h2 className="font-bold">ویژگی‌ها و فیلدهای سفارشی</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {attributes.map((a) => <F key={a.id} name={`attr_${a.id}`} label={a.name} defaultValue={a.value} />)}
            {customFields.map((c) => c.type === "select" ? (
              <div key={c.id}>
                <label className="label" htmlFor={`pf-cf-${c.id}`}>{c.label}</label>
                <select id={`pf-cf-${c.id}`} name={`cf_${c.id}`} defaultValue={c.value} className="input">
                  <option value="">—</option>
                  {c.choices.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
                </select>
              </div>
            ) : (
              <F key={c.id} name={`cf_${c.id}`} label={c.label} defaultValue={c.value} type={c.type === "number" ? "number" : "text"} />
            ))}
          </div>
        </section>
      )}

      <section className="card space-y-4 p-4">
        <h2 className="font-bold">اطلاعات پزشکی/قوانینی (اختیاری — فقط در صورت تکمیل نمایش داده می‌شود)</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <F name="manufacturer" label="سازنده" defaultValue={p?.manufacturer} />
          <F name="modelNumber" label="شماره مدل" defaultValue={p?.modelNumber} />
          <F name="certifications" label="گواهی‌ها" defaultValue={p?.certifications} />
          <F name="registrationNo" label="شماره ثبت/مجوز" defaultValue={p?.registrationNo} />
          <TA name="intendedUse" label="کاربرد موردنظر" defaultValue={p?.intendedUse} rows={2} />
          <TA name="ingredients" label="ترکیبات" defaultValue={p?.ingredients} rows={2} />
          <TA name="usage" label="روش استفاده" defaultValue={p?.usage} rows={2} />
          <TA name="precautions" label="هشدارها و احتیاط‌ها" defaultValue={p?.precautions} rows={2} />
          <TA name="contraindications" label="منع مصرف" defaultValue={p?.contraindications} rows={2} />
          <TA name="warranty" label="گارانتی" defaultValue={p?.warranty} rows={2} />
          <TA name="returnPolicy" label="شرایط بازگشت" defaultValue={p?.returnPolicy} rows={2} />
          <TA name="customNotes" label="یادداشت تکمیلی" defaultValue={p?.customNotes} rows={2} />
          <TA name="downloads" label="فایل‌های دانلودی (هر خط: عنوان|آدرس)" defaultValue={p?.downloads} rows={2} />
        </div>
      </section>

      <section className="card space-y-4 p-4">
        <h2 className="font-bold">سئو و برچسب‌ها</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <F name="tags" label="برچسب‌ها (با «،» جدا کنید)" defaultValue={p?.tags} />
          <F name="seoTitle" label="عنوان سئو" defaultValue={p?.seoTitle} />
          <TA name="seoDescription" label="توضیح متا" defaultValue={p?.seoDescription} rows={2} />
        </div>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <button className="btn-primary shadow-lg">{p ? "ذخیره تغییرات" : "ایجاد محصول"}</button>
      </div>
    </form>
  );
}
