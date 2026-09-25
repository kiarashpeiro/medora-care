"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import { Alert, SubmitButton } from "@/components/FormBits";

export function AdminLoginForm({ storeName }: { storeName: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-4">
      <Alert error={state?.error} />
      <div>
        <label className="label" htmlFor="identifier">ایمیل یا شماره موبایل مدیر</label>
        <input id="identifier" name="identifier" required autoComplete="username" className="input" dir="ltr" />
      </div>
      <div>
        <label className="label" htmlFor="password">رمز عبور</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="input" dir="ltr" />
      </div>
      <SubmitButton label="ورود به پنل مدیریت" pending={pending} />
      <p className="text-center text-xs text-muted">{storeName} — پنل مدیریت</p>
    </form>
  );
}
