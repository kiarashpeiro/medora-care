"use server";

/** Admin orders, promotions, ops (orders/coupons/giftcards/backups/maintenance). */
import { prisma } from "@/lib/db";
import { requireAdmin, clientIpFromHeaders } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { changeOrderStatus } from "@/lib/checkout";
import { redirect } from "next/navigation";
import { runBackup } from "@/lib/backups";
import { setSetting, setSettings } from "@/lib/settings";

async function act() {
  const admin = await requireAdmin();
  const h = await headers();
  return { admin, ip: clientIpFromHeaders(h), ua: h.get("user-agent") ?? undefined };
}

const CRITICAL_ACTIONS = new Set([
  "order.status_changed", "backup.restored", "security.settings_changed",
  "payment.settings_changed", "sms.settings_changed", "site.published",
]);

export async function updateOrderAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("adminNote") ?? "") || null;
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return;

  let statusError: string | null = null;
  if (status && status !== order.status) {
    const res = await changeOrderStatus(id, status, admin.email ?? "admin");
    if (!res.ok) {
      statusError = res.error === "OUT_OF_STOCK" ? `OUT_OF_STOCK:${res.detail ?? ""}` : res.error;
    } else if (res.changed) {
      await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "order.status_changed", entity: "order", entityId: id, before: { status: order.status }, after: { status }, ip, userAgent: ua });
      // Purchase confirmed by the admin → email the customer (sent only once).
      if (status === "PAID" && !order.paidAt) {
        const { sendOrderConfirmation } = await import("@/lib/notifications");
        await sendOrderConfirmation(id).catch((e) => console.error("[order] confirmation email failed", e));
      }
    }
  }
  if (adminNote !== null && adminNote !== (order.adminNote ?? null)) {
    await prisma.order.update({ where: { id }, data: { adminNote } });
    await prisma.orderEvent.create({ data: { orderId: id, type: "NOTE", message: "یادداشت داخلی به‌روزرسانی شد", actor: admin.email ?? "admin" } });
  }
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  if (statusError) redirect(`/admin/orders/${id}?statusError=${encodeURIComponent(statusError)}`);
}

export async function saveCouponAction(formData: FormData) {
  await act();
  const id = String(formData.get("id") ?? "");
  const dat = (s: string) => (s ? new Date(s) : null);
  const scope = JSON.stringify({
    productIds: String(formData.get("productIds") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    categoryIds: String(formData.get("categoryIds") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  });
  const data = {
    code: String(formData.get("code") ?? "").trim().toUpperCase(),
    type: String(formData.get("type") ?? "PERCENT"),
    value: Number(String(formData.get("value") ?? "0")) || 0,
    minOrder: Number(String(formData.get("minOrder") ?? "0")) || 0,
    maxDiscount: Number(String(formData.get("maxDiscount") ?? "")) || null,
    startsAt: dat(String(formData.get("startsAt") ?? "")),
    endsAt: dat(String(formData.get("endsAt") ?? "")),
    maxUses: Number(String(formData.get("maxUses") ?? "")) || null,
    perCustomer: Number(String(formData.get("perCustomer") ?? "")) || null,
    isActive: formData.get("isActive") !== null ? formData.get("isActive") === "on" : true,
    scope,
  };
  if (!data.code) return;
  if (id) await prisma.coupon.update({ where: { id }, data });
  else await prisma.coupon.create({ data });
  revalidatePath("/admin/coupons");
}

export async function deleteCouponAction(formData: FormData) {
  await act();
  await prisma.coupon.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/coupons");
}

export async function saveGiftCardAction(formData: FormData) {
  await act();
  const id = String(formData.get("id") ?? "");
  const code = String(formData.get("code") ?? "").trim().toUpperCase() || `GC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const amount = Number(String(formData.get("initialAmount") ?? "0")) || 0;
  const expiresAt = String(formData.get("expiresAt") ?? "") ? new Date(String(formData.get("expiresAt"))) : null;
  if (id) {
    await prisma.giftCard.update({
      where: { id },
      data: { isActive: formData.get("isActive") === "on", expiresAt, note: String(formData.get("note") ?? "") || null },
    });
  } else {
    await prisma.giftCard.create({ data: { code, initialAmount: amount, balance: amount, expiresAt } });
  }
  revalidatePath("/admin/gift-cards");
}

export async function createManualBackupAction() {
  const { admin, ip, ua } = await act();
  const res = await runBackup("manual by admin");
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: res.ok ? "backup.created" : "backup.failed", entity: "backup", after: res, ip, userAgent: ua });
  revalidatePath("/admin/backups");
}

export async function toggleMaintenanceAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const enable = formData.get("enable") === "1";
  await setSetting("general.maintenanceMode", enable);
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "security.settings_changed", entity: "maintenance", after: { enable }, ip, userAgent: ua });
  revalidatePath("/admin/settings/general");
}

export async function saveSettingsAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const keys = String(formData.get("__keys") ?? "").split(",").filter(Boolean);
  const patch: Record<string, unknown> = {};
  for (const key of keys) {
    const raw = String(formData.get(key) ?? "");
    const typeHint = String(formData.get(`__type_${key}`) ?? "string");
    if (typeHint === "bool") patch[key] = formData.get(key) !== null && formData.get(key) !== "";
    else if (typeHint === "number") patch[key] = Number(raw) || 0;
    else if (typeHint === "json") { try { patch[key] = JSON.parse(raw); } catch { /* keep previous */ } }
    else patch[key] = raw;
  }
  await setSettings(patch);
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "settings.changed", after: patch, ip, userAgent: ua });
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
}
