import { prisma } from "@/lib/db";
import { adjustInventoryAction } from "@/app/actions/admin-catalog";

export default async function AdminInventory() {
  const items = await prisma.inventoryItem.findMany({
    include: { product: { select: { name: true, slug: true } } },
    orderBy: { quantity: "asc" },
    take: 100,
  });
  const variantIds = items.map((i) => i.variantId).filter((v) => v && v !== "");
  const variants = await prisma.productVariant.findMany({ where: { id: { in: variantIds } } });
  const variantMap = new Map(variants.map((v) => [v.id, v]));

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">انبار</h1>
      <p className="text-sm text-muted">مقادیر دقیق موجودی فقط در پنل مدیر قابل مشاهده است؛ مشتریان تنها وضعیت «موجود/ناموجود» می‌بینند.</p>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-borderc text-xs text-muted">
            <th className="p-3 text-start">کالا</th><th className="p-3 text-start">تنوع</th>
            <th className="p-3 text-start">در انبار</th><th className="p-3 text-start">رزرو شده</th>
            <th className="p-3 text-start">آزاد</th><th className="p-3 text-start">هشدار</th><th className="p-3 text-start">اصلاح</th>
          </tr></thead>
          <tbody className="divide-y divide-borderc">
            {items.map((inv) => (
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
            {items.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted">ردیف انباری وجود ندارد</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
