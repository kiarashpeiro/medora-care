"use client";

import { useActionState } from "react";
import { changeAdminPasswordAction } from "@/app/actions/auth";
import { Alert, SubmitButton } from "@/components/FormBits";

export function AdminPasswordForm() {
  const [state, action, pending] = useActionState(changeAdminPasswordAction, null);
  return (
    <form action={action} className="card max-w-md space-y-3 p-5">
      <h2 className="font-bold">تغییر رمز عبور مدیر</h2>
      <Alert error={state?.error} success={state?.success} />
      <div><label className="label" htmlFor="current">رمز فعلی</label><input id="current" name="current" type="password" required className="input" dir="ltr" /></div>
      <div><label className="label" htmlFor="password">رمز جدید (حداقل ۸ کاراکتر + بزرگ + کوچک + نماد + رقم)</label><input id="password" name="password" type="password" required className="input" dir="ltr" /></div>
      <SubmitButton label="تغییر رمز" pending={pending} />
      <p className="text-xs text-muted">پس از تغییر، سایر نشست‌های مدیر باطل می‌شود و رخداد در گزارش ثبت می‌گردد.</p>
    </form>
  );
}
