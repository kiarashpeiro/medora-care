import { getSettings } from "@/lib/settings";
import { issueCaptcha } from "@/lib/captcha";
import { ForgotForm } from "./ForgotForm";

export const metadata = { title: "فراموشی رمز عبور" };

export default async function ForgotPasswordPage() {
  const { sid } = issueCaptcha();
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-md py-10">
      <div className="card p-6">
        <h1 className="mb-5 text-center font-heading text-xl font-bold">بازیابی رمز عبور</h1>
        <ForgotForm initialCt={sid} />
      </div>
    </div>
  );
}
