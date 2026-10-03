import { getSettings } from "@/lib/settings";
import { ForgotForm } from "./ForgotForm";

export const metadata = { title: "فراموشی رمز عبور" };

export default async function ForgotPasswordPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-md py-10">
      <div className="card p-6">
        <h1 className="mb-5 text-center font-heading text-xl font-bold">بازیابی رمز عبور</h1>
        <ForgotForm siteKey={String(s["turnstile.siteKey"] ?? "")} />
      </div>
    </div>
  );
}
