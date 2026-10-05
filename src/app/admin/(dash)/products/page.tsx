import { prisma } from "@/lib/db";
import Link from "next/link";
import { ConfirmButton } from "../ConfirmButton";
import { deleteProductAction, deleteSampleDataAction, adjustInventoryAction } from "@/app/actions/admin-catalog";
import { getSettings } from "@/lib/settings";

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; tab?: string }> }) {
  const sp = await searchParams;
  const q = sp.q ?? "";
  const tab = sp.tab === "inventory" ? "inventory" : "products";
  const page = Math.max(1, Number(sp.page ?? 1));
  const perPage = 15;
  const where = q ? { OR: [{ name: { contains: q } }, { sku: { contains: q } }] } : {};
  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * perPage, take: perPage,
      include: { inventory: { where: { variantId: "" } }, category: true, variants: { select: { id: true } } },
    }),
  ]);
  const s = await getSettings();
  const sampleCount = await prisma.product.count({ where: { isSample: true } });
  const inventoryItems = tab === "inventory"
    ? await prisma.inventoryItem.findMany({
        include: { product: { select: { name: true, slug: true } } },
        orderBy: { quantity: "asc" }, take: 100,
      })
    : [];
  const variantRows = tab === "inventory" ? await prisma.productVariant.findMany({ where: { id: { in: inventoryItems.map((i) => i.variantId).filter((v) => v && v !== "") } } }) : [];
  const variantMap = new Map(variantRows.map((v) => [v.id, v]));
  const money = (n: number) => `${n.toLocaleString("en-US")} ${s["currency.symbol"] as string}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-xl font-bold">محصولات و انبار</h1>
        <nav className="flex gap-1 rounded-btn border border-borderc p-1 text-sm" aria-label="بخش‌ها">
          <Link href="/admin/products" className={`rounded-btn px-3 py-1.5 ${tab === "products" ? "bg-primary text-white font-medium" : "hover:bg-background"}`}>محصولات</Link>
          <Link href="/admin/products?tab=inventory" className={`rounded-btn px-3 py-1.5 ${tab === "inventory" ? "bg-primary text-white font-medium" : "hover:bg-background"}`}>انبار</Link>
        </nav>
        {tab === "products" && <Link href="/admin/products/new" className="btn-primary !py-1.5 !text-sm">+ محصول جدید</Link>}
        {tab === "products" && sampleCount > 0 && (
          <form action={deleteSampleDataAction}>
            <button className="btn-outline !py-1.5 !text-xs !text-danger">حذف {sampleCount} محصول نمونه</button>
          </form>
        )}
        {tab === "products" && (
          <form className="ms-auto flex gap-2">
            <input name="q" defaultValue={q} placeholder="جستجوی نام یا SKU" className="input !w-56" />
            <button className="btn-outline !py-1.5 !text-sm">جستجو</button>
          </form>
        )}
      </div>

      {tab === "products" && (
      <>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-borderc text-start text-xs text-muted">
            <th className="p-3 text-start">نام</th><th className="p-3 text-start">دسته</th>
            <th className="p-3 text-start">قیمت</th><th className="p-3 text-start">موجودی</th>
            <th className="p-3 text-start">وضعیت</th><th className="p-3"></th>
          </tr></thead>
          <tbody className="divide-y divide-borderc">
            {products.map((p) => {
              const inv = p.inventory[0];
              return (
                <tr key={p.id} className="hover:bg-background">
                  <td className="p-3"><Link href={`/admin/products/${p.id}`} className="font-medium hover:text-primary">{p.name}</Link><span className="block text-xs text-muted" dir="ltr">{p.sku}</span></td>
                  <td className="p-3 text-muted">{p.category?.name ?? "—"}</td>
                  <td className="p-3">{money(p.salePrice ?? p.price)}</td>
                  <td className="p-3"><span className={inv && inv.quantity <= inv.lowStockThreshold ? "text-danger" : ""}>{inv?.quantity ?? 0}</span>{p.variants ? "" : ""}</td>
                  <td className="p-3">
                    <span className={`badge ${p.status === "PUBLISHED" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
                      {p.status === "PUBLISHED" ? "منتشرشده" : "پیش‌نویس"}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/products/${p.id}`} className="text-xs text-primary hover:underline">ویرایش</Link>
                      <form action={deleteProductAction}>
                        <input type="hidden" name="id" value={p.id} />
                        <ConfirmButton label="حذف" confirmMessage="این محصول برای همیشه حذف شود؟" />
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
            {products.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted">محصولی یافت نشد</td></tr>}
          </tbody>
        </table>
      </div>
      {total > perPage && (
        <nav className="flex justify-center gap-2 text-sm">
          {Array.from({ length: Math.ceil(total / perPage) }, (_, i) => i + 1).map((n) => (
            <Link key={n} href={`/admin/products?page=${n}&q=${encodeURIComponent(q)}`}
              className={n === page ? "grid h-8 w-8 place-items-center rounded-btn bg-primary text-white" : "grid h-8 w-8 place-items-center rounded-btn border border-borderc"}>{n}</Link>
          ))}
        </nav>
      )}
      </>
      )}

      {tab === "inventory" && (
      <div className="space-y-4">
        <p className="text-sm text-muted">مقادیر دقیق موجودی فقط در پنل مدیر قابل مشاهده است؛ مشتریان تنها وضعیت «موجود/ناموجود» می‌بینند.</p>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-borderc text-xs text-muted">
              <th className="p-3 text-start">کالا</th><th className="p-3 text-start">تنوع</th>
              <th className="p-3 text-start">در انبار</th><th className="p-3 text-start">رزرو شده</th>
              <th className="p-3 text-start">آزاد</th><th className="p-3 text-start">هشدار</th><th className="p-3 text-start">اصلاح</th>
            </tr></thead>
            <tbody className="divide-y divide-borderc">
              {inventoryItems.map((inv) => (
                <tr key={inv.id}>
                  <td className="p-3">{inv.product.name}</td>
                  <td className="p-3 text-xs text-muted">{(() => { const v = variantMap.get(inv.variantId); return v ? JSON.parse(v.options).map((o: { value: string }) => o.value).join("/") : "پایه"; })()}</td>
                  <td className="p-3">{inv.quantity}</td>
                  <td className="p-3 text-warning">{inv.reserved}</td>
                  <td className={`p-3 ${inv.quantity - inv.reserved <= 0 ? "text-danger" : ""}`}>{inv.quantity - inv.reserved}</td>
                  <td className="p-3 text-muted">{inv.lowStockThreshold}</td>
                  <td className="p-3">
                    <form action={adjustInventoryAction} className="flex items-center gap-1">
                      <input type="hidden" name="inventoryId" value={inv.id} />
                      <input name="delta" type="number" placeholder="±" className="input !w-20 !py-1.5" required />
                      <input name="note" placeholder="دلیل" className="input !w-32 !py-1.5" />
                      <button className="rounded-btn border border-borderc px-2 py-1.5 text-xs hover:border-primary">اعمال</button>
                    </form>
                  </td>
                </tr>
              ))}
              {inventoryItems.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted">ردیف انباری وجود ندارد</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}
