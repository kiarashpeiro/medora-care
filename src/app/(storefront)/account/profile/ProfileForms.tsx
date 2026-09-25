"use client";

import { useActionState } from "react";
import { updateProfileAction, changePasswordAction } from "@/app/actions/auth";
import { Alert, SubmitButton } from "@/components/FormBits";

type Field = { name: string; label: string; type: string; required: boolean };

export function ProfileForms({ fields, values, phone }: { fields: Field[]; values: Record<string, string>; phone?: string | null }) {
  const [pState, pAction, pPending] = useActionState(updateProfileAction, null);
  const [wState, wAction, wPending] = useActionState(changePasswordAction, null);
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form action={pAction} className="card space-y-3 p-5">
        <h2 className="font-heading font-bold">اطلاعات حساب</h2>
        <Alert error={pState?.error} success={pState?.success} />
        <div><label className="label" htmlFor="firstName">نام</label><input id="firstName" name="firstName" defaultValue={values.firstName ?? ""} className="input" /></div>
        <div><label className="label" htmlFor="lastName">نام خانوادگی</label><input id="lastName" name="lastName" defaultValue={values.lastName ?? ""} className="input" /></div>
        <div>
          <label className="label" htmlFor="email">ایمیل</label>
          <input id="email" name="email" type="email" defaultValue={values.email ?? ""} className="input" dir="ltr" />
        </div>
        {fields.filter((f) => f.name !== "email").map((f) => (
          <div key={f.name}>
            <label className="label" htmlFor={f.name}>{f.label}{f.required ? " *" : ""}</label>
            <input id={f.name} name={f.name} type="text" required={f.required} defaultValue={values[f.name] ?? ""} className="input" />
          </div>
        ))}
        <p className="text-xs text-muted">موبایل: {phone} (تایید شده ✓)</p>
        <SubmitButton label="ذخیره پروفایل" pending={pPending} />
      </form>
      <form action={wAction} className="card space-y-3 p-5">
        <h2 className="font-heading font-bold">تغییر رمز عبور</h2>
        <Alert error={wState?.error} success={wState?.success} />
        <div><label className="label" htmlFor="current">رمز فعلی</label><input id="current" name="current" type="password" required className="input" dir="ltr" /></div>
        <div><label className="label" htmlFor="password">رمز جدید</label><input id="password" name="password" type="password" required className="input" dir="ltr" /></div>
        <SubmitButton label="تغییر رمز" pending={wPending} />
      </form>
    </div>
  );
}
