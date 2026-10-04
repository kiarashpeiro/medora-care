import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getSettings, storeName } from "@/lib/settings";
import { issueCaptcha } from "@/lib/captcha";
import { AdminLoginForm } from "./AdminLoginForm";

export const metadata = { title: "ورود مدیر" };

export default async function AdminLoginPage() {
  const { sid } = issueCaptcha();
  const s = await getSettings();
  const user = await getSessionUser("admin").catch(() => null);
  if (user?.role === "ADMIN") redirect("/admin");
  const name = await storeName();
  return (
    <div className="grid min-h-screen place-items-center bg-background p-6">
      <div className="card w-full max-w-sm p-7">
        <h1 className="mb-5 text-center font-heading text-lg font-bold">ورود مدیر سیستم</h1>
        <AdminLoginForm initialCt={sid} storeName={name} />
      </div>
    </div>
  );
}
