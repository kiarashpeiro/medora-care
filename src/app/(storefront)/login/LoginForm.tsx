"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { Alert, SubmitButton } from "@/components/FormBits";
import { TurnstileWidget } from "@/components/TurnstileWidget";

export function LoginForm({ siteKey }: { siteKey?: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  const [token, setToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const formTs = Date.now();
  return (
    <div className="card p-6">
      <h1 className="mb-5 text-center font-heading text-xl font-bold">ورود به حساب</h1>
      <form action={action} className="space-y-4">
        <Alert error={state?.error} success={state?.success} />
        <div>
          <label className="label" htmlFor="identifier">شماره موبایل یا ایمیل</label>
          <input id="identifier" name="identifier" required autoComplete="username" className="input" dir="ltr" />
        </div>
        <div>
          <label className="label" htmlFor="password">رمز عبور</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="input" dir="ltr" />
        </div>
        <TurnstileWidget siteKey={siteKey ?? ""} onToken={(t) => setToken(t)} resetSignal={resetSignal} />
        <input type="hidden" name="cf-turnstile-response" value={token} />
        <input type="text" name="website" value="" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <input type="hidden" name="ts" value={formTs} />
        <SubmitButton label="ورود" pending={pending} />
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <Link href="/register" className="text-primary hover:underline">ثبت‌نام</Link>
        <Link href="/forgot-password" className="text-muted hover:text-primary">فراموشی رمز عبور</Link>
      </div>
    </div>
  );
}
