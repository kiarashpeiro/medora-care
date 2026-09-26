import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/** CSV with UTF-8 BOM (Excel opens Persian correctly) + quoted/escaped fields. */
function csvResponse(filename: string, rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
  return new NextResponse(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}

const today = () => new Date().toISOString().slice(0, 10);

/** Admin-only report downloads: ?type=customers|audit-logs (respects the page's filters). */
export async function GET(request: Request) {
  const admin = await getSessionUser("admin");
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  const type = new URL(request.url).searchParams.get("type");

  if (type === "customers") {
    const q = new URL(request.url).searchParams.get("q")?.trim() || "";
    const where = q
      ? { role: "CUSTOMER", OR: [{ phone: { contains: q } }, { email: { contains: q } }, { firstName: { contains: q } }, { lastName: { contains: q } }] }
      : { role: "CUSTOMER" };
    const customers = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { orders: true } } },
    });
    const rows: (string | number)[][] = [
      ["نام", "نام خانوادگی", "موبایل", "ایمیل", "موبایل تایید شده", "فعال", "تعداد سفارش", "تاریخ عضویت"],
    ];
    for (const c of customers) {
      rows.push([
        c.firstName ?? "", c.lastName ?? "", c.phone ?? "", c.email ?? "",
        c.isPhoneVerified ? "بله" : "خیر", c.isActive ? "بله" : "خیر",
        c._count.orders, c.createdAt.toLocaleDateString("fa-IR"),
      ]);
    }
    return csvResponse(`customers-${today()}.csv`, rows);
  }

  if (type === "audit-logs") {
    const action = new URL(request.url).searchParams.get("action")?.trim() || "";
    const where = action ? { action: { contains: action } } : {};
    const logs = await prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 10000 });
    const rows: (string | number)[][] = [["زمان", "عامل", "رخداد", "موجودیت", "شناسه", "IP", "جزئیات"]];
    for (const l of logs) {
      rows.push([
        l.createdAt.toISOString(), l.actorLabel, l.action, l.entity ?? "", l.entityId ?? "",
        l.ip ?? "", l.after ?? l.before ?? "",
      ]);
    }
    return csvResponse(`audit-logs-${today()}.csv`, rows);
  }

  return NextResponse.json({ ok: false, error: "UNKNOWN_TYPE" }, { status: 400 });
}
