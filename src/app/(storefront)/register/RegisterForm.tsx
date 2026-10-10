"use client";

import { useActionState } from "react";
import { registerAction, verifyPhoneAction, resendOtpAction } from "@/app/actions/auth";
import { Alert, SubmitButton } from "@/components/FormBits";
import { CaptchaChallenge } from "@/components/CaptchaChallenge";
import Link from "next/link";

type Field = { name: string; label: string; type: string; required: boolean };

export function RegisterForm({ fields, initialCt }: { fields: Field[]; initialCt: string }) {
  const [state, action, pending] = useActionState(registerAction, null);
  const formTs = Date.now();
  const [vState, vAction, vPending] = useActionState(verifyPhoneAction, null);
  const [rState, rAction, rPending] = useActionState(resendOtpAction, null);

  if (state?.pendingVerify || vState?.pendingVerify) {
    const phone = vState?.phone ?? state?.phone;
    return (
      <div className="space-y-4">
        <Alert error={vState?.error} success={vState?.success ?? rState?.success} />
        <p className="text-sm text-muted">کد تایید به شماره <b dir="ltr">{phone}</b> پیامک شد. <Link href="/login" className="text-primary">وارد شوید</Link> پس از تایید.</p>
        <form action={vAction} className="space-y-3">
          <input type="hidden" name="phone" value={phone ?? ""} />
          <div>
            <label className="label" htmlFor="code">کد تایید</label>
            <input id="code" name="code" inputMode="numeric" pattern="\d{6}" required maxLength={6} className="input text-center tracking-[.5em]" dir="ltr" />
          </div>
          <SubmitButton label="تایید شماره" pending={vPending} />
        </form>
        <form action={rAction}>
          <input type="hidden" name="phone" value={phone ?? ""} />
          <button className="text-xs text-muted hover:text-primary">ارسال مجدد کد</button>
        </form>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <Alert error={state?.error} success={state?.success} />
      <div>
        <label className="label" htmlFor="phone">شماره موبایل *</label>
        <input id="phone" name="phone" required inputMode="tel" placeholder="09xxxxxxxxx" className="input" dir="ltr" />
      </div>
      {fields.filter((f) => f.name !== "email").map((f) => (
        <div key={f.name}>
          <label className="label" htmlFor={f.name}>{f.label}{f.required ? " *" : ""}</label>
          <input id={f.name} name={f.name} type={f.type === "number" ? "number" : "text"} required={f.required} className="input" />
        </div>
      ))}
      {fields.some((f) => f.name === "email") && (
        <div>
          <label className="label" htmlFor="email">ایمیل</label>
          <input id="email" name="email" type="email" className="input" dir="ltr" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="password">رمز عبور *</label>
        <input id="password" name="password" type="password" required autoComplete="new-password" className="input" dir="ltr" />
        <p className="mt-1 text-xs text-muted">حداقل ۸ کاراکتر شامل حروف بزرگ و کوچک انگلیسی، رقم و نماد</p>
      </div>
      <CaptchaChallenge initialCt={initialCt} refreshKey={state} />
        <input type="text" name="website" value="" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <input type="hidden" name="ts" value={formTs} />
        <SubmitButton label="ثبت‌نام" pending={pending} />
    </form>
  );
}
