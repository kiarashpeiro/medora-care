import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { AdminPasswordForm } from "./AdminPasswordForm";

export default async function AdminAccount() {
  const admin = await getSessionUser("admin");
  if (!admin) return null;
  const sessions = await prisma.session.findMany({
    where: { userId: admin.id, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">حساب مدیر</h1>
      <div className="card max-w-md p-5 text-sm">
        <p className="font-bold">{admin.email ?? admin.phone}</p>
        <p className="mt-1 text-muted">نقش: مدیر سیستم (تک‌کاربر) — نقش‌های بیشتر در آینده از لایه مجوز اضافه می‌شود.</p>
        <p className="mt-1 text-muted">تعداد نشست فعال: {sessions.length}</p>
      </div>
      <AdminPasswordForm />
    </div>
  );
}
