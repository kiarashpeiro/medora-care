import { getSettings } from "@/lib/settings";
import { issueCaptcha } from "@/lib/captcha";
import { RegisterForm } from "./RegisterForm";
import { MountedBlocks } from "@/lib/cms-mounts";

export const metadata = { title: "ثبت‌نام" };

export default async function RegisterPage() {
  const { sid } = issueCaptcha();
  const s = await getSettings();
  const fields = (s["customer.fields"] ?? []) as { name: string; label: string; type: string; required: boolean; active: boolean }[];
  return (
    <div className="mx-auto max-w-md py-10">
      <MountedBlocks route="register" position="top" />
      <div className="card p-6">
        <h1 className="mb-5 text-center font-heading text-xl font-bold">ایجاد حساب کاربری</h1>
        <RegisterForm fields={fields.filter((f) => f.active)} initialCt={sid} />
        <p className="mt-4 text-center text-sm">
          حساب دارید؟ <a href="/login" className="text-primary hover:underline">وارد شوید</a>
        </p>
      </div>
      <MountedBlocks route="register" position="bottom" />
    </div>
  );
}
