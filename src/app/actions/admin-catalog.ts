"use server";

/** Admin catalog actions: products, variants, images, categories, inventory. */
import { prisma } from "@/lib/db";
import { requireAdmin, clientIpFromHeaders } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizeIranMobile } from "@/lib/iran";

async function act() {
  const admin = await requireAdmin();
  const h = await headers();
  return { admin, ip: clientIpFromHeaders(h), ua: h.get("user-agent") ?? undefined };
}

function slugify(input: string): string {
  return input.trim().toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "") || `p-${Date.now()}`;
}

// ── Products ────────────────────────────────────────────────────────────────

export async function saveProductAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const slug = slugify(String(formData.get("slug") ?? "") || name);
  const num = (k: string): number | null => {
    const v = String(formData.get(k) ?? "").trim();
    return v === "" ? null : Number(v.replace(/,/g, ""));
  };
  const data = {
    name,
    slug,
    sku: String(formData.get("sku") ?? "").trim() || null,
    barcode: String(formData.get("barcode") ?? "").trim() || null,
    shortDescription: String(formData.get("shortDescription") ?? "") || null,
    description: String(formData.get("description") ?? "") || null,
    brandId: String(formData.get("brandId") ?? "") || null,
    categoryId: String(formData.get("categoryId") ?? "") || null,
    price: Math.max(0, num("price") ?? 0),
    salePrice: num("salePrice") ? num("salePrice") : null,
    taxClass: String(formData.get("taxClass") ?? "") || null,
    weightGrams: num("weightGrams"),
    dimensions: String(formData.get("dimensions") ?? "") || null,
    shippingClass: String(formData.get("shippingClass") ?? "standard"),
    status: String(formData.get("status") ?? "DRAFT"),
    isFeatured: formData.get("isFeatured") === "on",
    allowBackorder: formData.get("allowBackorder") === "on",
    manufacturer: String(formData.get("manufacturer") ?? "") || null,
    modelNumber: String(formData.get("modelNumber") ?? "") || null,
    certifications: String(formData.get("certifications") ?? "") || null,
    registrationNo: String(formData.get("registrationNo") ?? "") || null,
    intendedUse: String(formData.get("intendedUse") ?? "") || null,
    ingredients: String(formData.get("ingredients") ?? "") || null,
    usage: String(formData.get("usage") ?? "") || null,
    precautions: String(formData.get("precautions") ?? "") || null,
    contraindications: String(formData.get("contraindications") ?? "") || null,
    warranty: String(formData.get("warranty") ?? "") || null,
    returnPolicy: String(formData.get("returnPolicy") ?? "") || null,
    downloads: String(formData.get("downloads") ?? "") || null,
    customNotes: String(formData.get("customNotes") ?? "") || null,
    tags: JSON.stringify(String(formData.get("tags") ?? "").split("،").map((t) => t.trim()).filter(Boolean)),
    seoTitle: String(formData.get("seoTitle") ?? "") || null,
    seoDescription: String(formData.get("seoDescription") ?? "") || null,
  };

  const product = id
    ? await prisma.product.update({ where: { id }, data })
    : await prisma.product.create({ data });

  // Base inventory row
  const stock = num("stock") ?? 0;
  const inv = await prisma.inventoryItem.findUnique({ where: { productId_variantId: { productId: product.id, variantId: "" } } });
  if (inv) {
    const delta = stock - inv.quantity;
    await prisma.inventoryItem.update({ where: { id: inv.id }, data: { quantity: stock, lowStockThreshold: num("lowStockThreshold") ?? 5 } });
    if (delta !== 0) await prisma.inventoryMovement.create({ data: { inventoryId: inv.id, delta, reason: "ADJUST", actorId: admin.id } });
  } else {
    const created = await prisma.inventoryItem.create({ data: { productId: product.id, variantId: "", quantity: stock, lowStockThreshold: num("lowStockThreshold") ?? 5 } });
    if (stock !== 0) await prisma.inventoryMovement.create({ data: { inventoryId: created.id, delta: stock, reason: "ADJUST", actorId: admin.id } });
  }

  // Attribute values
  const attributes = await prisma.productAttribute.findMany();
  for (const attr of attributes) {
    const val = String(formData.get(`attr_${attr.id}`) ?? "").trim();
    if (val) {
      await prisma.productAttributeValue.upsert({
        where: { productId_attributeId: { productId: product.id, attributeId: attr.id } },
        create: { productId: product.id, attributeId: attr.id, value: val },
        update: { value: val },
      });
    } else {
      await prisma.productAttributeValue.deleteMany({ where: { productId: product.id, attributeId: attr.id } });
    }
  }

  // Custom product fields
  const defs = await prisma.customFieldDefinition.findMany({ where: { entity: "PRODUCT", isActive: true } });
  for (const def of defs) {
    const val = String(formData.get(`cf_${def.id}`) ?? "").trim();
    if (val) {
      const existing = await prisma.customFieldValue.findFirst({ where: { definitionId: def.id, productId: product.id } });
      if (existing) await prisma.customFieldValue.update({ where: { id: existing.id }, data: { value: val } });
      else await prisma.customFieldValue.create({ data: { definitionId: def.id, productId: product.id, value: val } });
    } else {
      await prisma.customFieldValue.deleteMany({ where: { definitionId: def.id, productId: product.id } });
    }
  }

  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: id ? "product.modified" : "product.created", entity: "product", entityId: product.id, ip, userAgent: ua });
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  redirect(`/admin/products/${product.id}`);
}

export async function deleteProductAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  await prisma.product.delete({ where: { id } });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "product.deleted", entity: "product", entityId: id, ip, userAgent: ua });
  revalidatePath("/admin/products");
}

export async function deleteSampleDataAction() {
  const { admin, ip, ua } = await act();
  const deleted = await prisma.product.deleteMany({ where: { isSample: true } });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "sample_data.deleted", after: { count: deleted.count }, ip, userAgent: ua });
  revalidatePath("/admin/products");
}

export async function addVariantAction(formData: FormData) {
  const { admin } = await act();
  const productId = String(formData.get("productId") ?? "");
  const options = String(formData.get("options") ?? "").split("،").map((s) => s.trim()).filter(Boolean).map((v) => ({ name: "گزینه", value: v }));
  const price = String(formData.get("price") ?? "").trim();
  const stock = Number(String(formData.get("stock") ?? "0")) || 0;
  const variant = await prisma.productVariant.create({
    data: {
      productId,
      sku: String(formData.get("sku") ?? "").trim() || null,
      price: price ? Number(price) : null,
      options: JSON.stringify(options),
      status: "ACTIVE",
    },
  });
  const inv = await prisma.inventoryItem.create({ data: { productId, variantId: variant.id, quantity: stock } });
  if (stock !== 0) await prisma.inventoryMovement.create({ data: { inventoryId: inv.id, delta: stock, reason: "ADJUST", actorId: admin.id } });
  revalidatePath(`/admin/products/${productId}`);
}

export async function deleteVariantAction(formData: FormData) {
  await act();
  await prisma.productVariant.delete({ where: { id: String(formData.get("id") ?? "") } });
}

export async function addProductImageAction(formData: FormData) {
  await act();
  const productId = String(formData.get("productId") ?? "");
  await prisma.productImage.create({
    data: { productId, url: String(formData.get("url") ?? ""), alt: String(formData.get("alt") ?? "") || null, sortOrder: Number(formData.get("sortOrder") ?? 0) || 0 },
  });
  revalidatePath(`/admin/products/${productId}`);
}

export async function deleteProductImageAction(formData: FormData) {
  await act();
  await prisma.productImage.delete({ where: { id: String(formData.get("id") ?? "") } });
}

// ── Categories / brands / attributes / filters ──────────────────────────────

export async function saveCategoryAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const data = {
    name,
    slug: slugify(String(formData.get("slug") ?? "") || name),
    parentId: String(formData.get("parentId") ?? "") || null,
    description: String(formData.get("description") ?? "") || null,
    image: String(formData.get("image") ?? "") || null,
    sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
    isActive: formData.get("isActive") !== null ? formData.get("isActive") === "on" : true,
    seoTitle: String(formData.get("seoTitle") ?? "") || null,
    seoDescription: String(formData.get("seoDescription") ?? "") || null,
  };
  let cat;
  try {
    cat = id ? await prisma.category.update({ where: { id }, data }) : await prisma.category.create({ data });
  } catch (e: unknown) {
    // Duplicate slug → uniquify once instead of a 500 for the admin.
    if ((e as { code?: string })?.code === "P2002") {
      const retryData = { ...data, slug: `${data.slug}-${Date.now().toString(36).slice(-4)}` };
      cat = id ? await prisma.category.update({ where: { id }, data: retryData }) : await prisma.category.create({ data: retryData });
    } else throw e;
  }
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: id ? "category.modified" : "category.created", entity: "category", entityId: cat.id, ip, userAgent: ua });
  revalidatePath("/admin/categories");
}

export async function deleteCategoryAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  await prisma.category.delete({ where: { id } });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "category.deleted", entity: "category", entityId: id, ip, userAgent: ua });
  revalidatePath("/admin/categories");
}

export async function saveBrandAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const data = { name, slug: slugify(String(formData.get("slug") ?? "") || name) };
  try {
    if (id) await prisma.brand.update({ where: { id }, data });
    else await prisma.brand.create({ data });
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "P2002") {
      const retryData = { ...data, slug: `${data.slug}-${Date.now().toString(36).slice(-4)}` };
      if (id) await prisma.brand.update({ where: { id }, data: retryData });
      else await prisma.brand.create({ data: retryData });
    } else throw e;
  }
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: id ? "brand.modified" : "brand.created", entity: "brand", entityId: id || "new", ip, userAgent: ua });
  revalidatePath("/admin/categories");
}

export async function saveAttributeAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  const data = {
    name: String(formData.get("name") ?? "").trim(),
    fieldType: String(formData.get("fieldType") ?? "text"),
    choices: JSON.stringify(String(formData.get("choices") ?? "").split("،").map((c) => c.trim()).filter(Boolean)),
    isFilterable: formData.get("isFilterable") === "on",
    isSearchable: formData.get("isSearchable") === "on",
    isPublic: formData.get("isPublic") !== null ? formData.get("isPublic") === "on" : true,
  };
  if (!data.name) return;
  try {
    if (id) await prisma.productAttribute.update({ where: { id }, data });
    else await prisma.productAttribute.create({ data: { ...data, slug: slugify(data.name) } });
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "P2002") {
      const slug = `${slugify(data.name)}-${Date.now().toString(36).slice(-4)}`;
      if (id) await prisma.productAttribute.update({ where: { id }, data: { ...data, slug } });
      else await prisma.productAttribute.create({ data: { ...data, slug } });
    } else throw e;
  }
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: id ? "attribute.modified" : "attribute.created", entity: "attribute", entityId: id || "new", ip, userAgent: ua });
  revalidatePath("/admin/attributes");
}

export async function deleteAttributeAction(formData: FormData) {
  await act();
  await prisma.productAttribute.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/attributes");
}

export async function saveCustomFieldAction(formData: FormData) {
  await act();
  const id = String(formData.get("id") ?? "");
  const data = {
    entity: String(formData.get("entity") ?? "PRODUCT"),
    name: String(formData.get("name") ?? "").trim().replace(/\s+/g, "_"),
    label: String(formData.get("label") ?? "").trim(),
    fieldType: String(formData.get("fieldType") ?? "text"),
    choices: JSON.stringify(String(formData.get("choices") ?? "").split("،").map((c) => c.trim()).filter(Boolean)),
    isRequired: formData.get("isRequired") === "on",
    isPublic: formData.get("isPublic") !== null ? formData.get("isPublic") === "on" : true,
    isSearchable: formData.get("isSearchable") === "on",
    isFilterable: formData.get("isFilterable") === "on",
    sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
    isActive: formData.get("isActive") !== null ? formData.get("isActive") === "on" : true,
  };
  if (!data.name || !data.label) return;
  if (id) await prisma.customFieldDefinition.update({ where: { id }, data });
  else await prisma.customFieldDefinition.create({ data }).catch(() => {});
  revalidatePath("/admin/custom-fields");
}

export async function deleteCustomFieldAction(formData: FormData) {
  await act();
  await prisma.customFieldDefinition.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/custom-fields");
}

// ── Inventory adjustments ───────────────────────────────────────────────────

export async function adjustInventoryAction(formData: FormData) {
  const { admin } = await act();
  const inventoryId = String(formData.get("inventoryId") ?? "");
  const delta = Number(String(formData.get("delta") ?? "0"));
  const note = String(formData.get("note") ?? "").slice(0, 200);
  if (!inventoryId || !delta) return;
  const inv = await prisma.inventoryItem.findUnique({ where: { id: inventoryId } });
  if (!inv) return;
  const next = Math.max(0, inv.quantity + delta);
  await prisma.$transaction([
    prisma.inventoryItem.update({ where: { id: inv.id }, data: { quantity: next } }),
    prisma.inventoryMovement.create({ data: { inventoryId: inv.id, delta: next - inv.quantity, reason: "ADJUST", actorId: admin.id, note } }),
  ]);
  revalidatePath("/admin/inventory");
}

export async function updateCustomerAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  const phone = normalizeIranMobile(String(formData.get("phone") ?? ""));
  await prisma.user.update({
    where: { id },
    data: {
      firstName: String(formData.get("firstName") ?? "") || null,
      lastName: String(formData.get("lastName") ?? "") || null,
      email: String(formData.get("email") ?? "") || null,
      phone: phone ?? undefined,
      isActive: formData.get("isActive") === "on",
    },
  });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "customer.modified", entity: "user", entityId: id, ip, userAgent: ua });
  revalidatePath("/admin/customers");
}
