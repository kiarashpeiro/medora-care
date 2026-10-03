"use client";

import { useActionState, useState } from "react";
import { forgotPasswordAction, resetPasswordAction } from "@/app/actions/auth";
import { Alert, SubmitButton } from "@/components/FormBits";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import Link from "next/link";

export function ForgotForm({ siteKey }: { siteKey?: string }) {
  const [state, action, pending] = useActionState(forgotPasswordAction, null);
  const [token, setToken] = useState("");
  const [formTs] = useState(() => Date.now());
  const [rState, rAction, rPending] = useActionState(resetPasswordAction, null);
  const showReset = state?.pendingReset;

  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <Alert error={state?.error} success={state?.success} />
        <div>
          <label className="label" htmlFor="phone">شماره موبایل ثبت‌شده</label>
          <input id="phone" name="phone" required inputMode="tel" placeholder="09xxxxxxxxx" className="input" dir="ltr" defaultValue={showReset ? state?.phone : ""} />
        </div>
        {!showReset && <TurnstileWidget siteKey={siteKey ?? ""} onToken={(t) => setToken(t)} />}
        {!showReset && <input type="hidden" name="cf-turnstile-response" value={token} />}
        <input type="text" name="website" value="" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <input type="hidden" name="ts" value={formTs} />
        {!showReset && <SubmitButton label="ارسال کد بازیابی" pending={pending} />}
      </form>

      {showReset && (
        <form action={rAction} className="space-y-4 border-t border-borderc pt-4">
          <input type="hidden" name="phone" value={rState?.phone ?? state?.phone ?? ""} />
          <Alert error={rState?.error} success={rState?.success} />
          <div>
            <label className="label" htmlFor="code">کد پیامک‌شده</label>
            <input id="code" name="code" required inputMode="numeric" maxLength={6} className="input text-center tracking-[.5em]" dir="ltr" />
          </div>
          <div>
            <label className="label" htmlFor="password">رمز عبور جدید</label>
            <input id="password" name="password" type="password" required autoComplete="new-password" className="input" dir="ltr" />
          </div>
          <SubmitButton label="تغییر رمز عبور" pending={rPending} />
          <p className="text-center text-sm"><Link href="/login" className="text-primary hover:underline">ورود</Link></p>
        </form>
      )}
    </div>
  );
}
