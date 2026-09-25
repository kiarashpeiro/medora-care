import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { saveProductAction, addVariantAction, deleteVariantAction, addProductImageAction, deleteProductImageAction } from "@/app/actions/admin-catalog";
import Link from "next/link";
import { safeJson } from "@/lib/shipping";
import { ProductForm, type ProductData } from "./ProductForm";
import { ImageUploader } from "./ImageUploader";

export default async function ProductEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isNew = id === "new";
  const [product, categories, brands, attributes, defs] = await Promise.all([
    isNew ? null : prisma.product.findUnique({
      where: { id },
      include: {
        inventory: { where: { variantId: "" } },
        variants: true,
        images: { orderBy: { sortOrder: "asc" } },
        attributeValues: true,
        customValues: true,
      },
    }),
    prisma.category.findMany({ include: { parent: true }, orderBy: { sortOrder: "asc" } }),
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
    prisma.productAttribute.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.customFieldDefinition.findMany({ where: { entity: "PRODUCT", isActive: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  if (!isNew && !product) notFound();

  const inv = product?.inventory.find((i) => i.variantId === "");
  const variantStock = new Map(product ? product.inventory.filter((i) => i.variantId !== "").map((i) => [i.variantId, i.quantity]) : []);
  const attrValues = Object.fromEntries((product?.attributeValues ?? []).map((v) => [v.attributeId, v.value]));
  const cfValues = Object.fromEntries((product?.customValues ?? []).map((v) => [v.definitionId, v.value]));
  const tags = safeJson<string[]>(product?.tags, []).join("، ");
  const downloads = safeJson<{ label: string; url: string }[]>(product?.downloads, []).map((d) => `${d.label}|${d.url}`).join("\n");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/admin/products" className="text-sm text-muted hover:text-primary">← محصولات</Link>
        <h1 className="font-heading text-xl font-bold">{isNew ? "محصول جدید" : product!.name}</h1>
      </div>

      <ProductForm
        product={product ? ({
          id: product.id, name: product.name, slug: product.slug, sku: product.sku, barcode: product.barcode,
          shortDescription: product.shortDescription, description: product.description, brandId: product.brandId,
          categoryId: product.categoryId, price: product.price, salePrice: product.salePrice, taxClass: product.taxClass,
          weightGrams: product.weightGrams, dimensions: product.dimensions, shippingClass: product.shippingClass,
          status: product.status, isFeatured: product.isFeatured, allowBackorder: product.allowBackorder,
          stock: inv?.quantity ?? 0, lowStockThreshold: inv?.lowStockThreshold ?? 5,
          manufacturer: product.manufacturer, modelNumber: product.modelNumber, certifications: product.certifications,
          registrationNo: product.registrationNo, intendedUse: product.intendedUse, ingredients: product.ingredients,
          usage: product.usage, precautions: product.precautions, contraindications: product.contraindications,
          warranty: product.warranty, returnPolicy: product.returnPolicy, customNotes: product.customNotes,
          tags, downloads,
          seoTitle: product.seoTitle, seoDescription: product.seoDescription,
        } as ProductData) : null}
        categories={categories.map((c) => ({ id: c.id, name: c.parent ? `${c.parent.name} → ${c.name}` : c.name }))}
        brands={brands.map((b) => ({ id: b.id, name: b.name }))}
        attributes={attributes.map((a) => ({ id: a.id, name: a.name, value: attrValues[a.id] ?? "" }))}
        customFields={defs.map((d) => ({ id: d.id, label: d.label, type: d.fieldType, choices: safeJson<string[]>(d.choices, []), value: cfValues[d.id] ?? "" }))}
      />

      {!isNew && (
        <>
          {/* Variants */}
          <section className="card p-4">
            <h2 className="mb-3 font-bold">تنوع‌های محصول</h2>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-borderc text-xs text-muted"><th className="p-2 text-start">گزینه‌ها</th><th className="p-2 text-start">SKU</th><th className="p-2 text-start">قیمت</th><th className="p-2 text-start">موجودی</th><th className="p-2"></th></tr></thead>
              <tbody className="divide-y divide-borderc">
                {product!.variants.map((v) => (
                  <tr key={v.id}>
                    <td className="p-2">{safeJson<{ value: string }[]>(v.options, []).map((o) => o.value).join(" / ")}</td>
                    <td className="p-2" dir="ltr">{v.sku ?? "—"}</td>
                    <td className="p-2">{v.price ? v.price.toLocaleString("en-US") : "پیش‌فرض"}</td>
                    <td className="p-2">{variantStock.get(v.id) ?? 0}</td>
                    <td className="p-2"><form action={deleteVariantAction}><input type="hidden" name="id" value={v.id} /><button className="text-xs text-danger">حذف</button></form></td>
                  </tr>
                ))}
                {product!.variants.length === 0 && <tr><td colSpan={5} className="p-3 text-center text-muted">تنوعی ثبت نشده</td></tr>}
              </tbody>
            </table>
            <form action={addVariantAction} className="mt-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="productId" value={product!.id} />
              <div><label className="label">گزینه‌ها (با «،» جدا کنید)</label><input name="options" required placeholder="قرمز، بزرگ" className="input !w-52" /></div>
              <div><label className="label">SKU</label><input name="sku" className="input !w-32" dir="ltr" /></div>
              <div><label className="label">قیمت (اختیاری)</label><input name="price" type="number" className="input !w-32" /></div>
              <div><label className="label">موجودی</label><input name="stock" type="number" defaultValue={0} className="input !w-24" /></div>
              <button className="btn-primary !py-2 !text-sm">افزودن تنوع</button>
            </form>
          </section>

          {/* Images */}
          <section className="card p-4">
            <h2 className="mb-3 font-bold">تصاویر</h2>
            <div className="mb-3 flex flex-wrap gap-3">
              {product!.images.map((img) => (
                <div key={img.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.alt ?? ""} className="h-20 w-20 rounded-card object-cover" />
                  <form action={deleteProductImageAction} className="absolute -top-2 -end-2">
                    <input type="hidden" name="id" value={img.id} />
                    <button className="grid h-6 w-6 place-items-center rounded-full bg-danger text-xs text-white" aria-label="حذف تصویر">✕</button>
                  </form>
                </div>
              ))}
              {product!.images.length === 0 && <p className="text-sm text-muted">تصویری ثبت نشده</p>}
            </div>
            <form action={addProductImageAction} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="productId" value={product!.id} />
              <div><label className="label">آدرس تصویر</label><input name="url" required placeholder="/media/... یا https://" className="input !w-72" dir="ltr" /></div>
              <div><label className="label">متن جایگزین (alt)</label><input name="alt" className="input !w-48" /></div>
              <div><label className="label">ترتیب</label><input name="sortOrder" type="number" defaultValue={0} className="input !w-20" /></div>
              <button className="btn-primary !py-2 !text-sm">افزودن تصویر</button>
            </form>
            <div className="mt-3 border-t border-borderc pt-3">
              <ImageUploader productId={product!.id} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
