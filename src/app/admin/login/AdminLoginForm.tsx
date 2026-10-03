"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import { useState } from "react";
import { Alert, SubmitButton } from "@/components/FormBits";
import { TurnstileWidget } from "@/components/TurnstileWidget";

export function AdminLoginForm({ storeName, siteKey }: { storeName: string; siteKey?: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  const [token, setToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const formTs = Date.now();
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
      <TurnstileWidget siteKey={siteKey ?? ""} onToken={(t) => setToken(t)} resetSignal={resetSignal} />
      <input type="hidden" name="cf-turnstile-response" value={token} />
      <input type="text" name="website" value="" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <input type="hidden" name="ts" value={formTs} />
      <SubmitButton label="ورود به پنل مدیریت" pending={pending} />
      <p className="text-center text-xs text-muted">{storeName} — پنل مدیریت</p>
    </form>
  );
}
