import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { saveSettingsAction } from "@/app/actions/admin-ops";
import { saveTemplateAction } from "@/app/actions/admin-cms";

const KEYS = [
  "email.smtpHost", "email.smtpPort", "email.smtpSecure", "email.smtpUser", "email.smtpPass",
  "email.fromName", "email.fromEmail", "email.replyTo",
  "email.orderConfirmationEnabled", "email.dailyReportEnabled", "email.dailyReportTime", "email.dailyReportRecipient",
  "turnstile.siteKey", "turnstile.secretKey",
];

export default async function AdminNotifications() {
  const s = await getSettings();
  const templates = await prisma.notificationTemplate.findMany();

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">ایمیل و اطلاع‌رسانی</h1>

      <form action={saveSettingsAction} className="card space-y-3 p-4">
        <input type="hidden" name="__keys" value={KEYS.join(",")} />
        <input type="hidden" name="__type_email.smtpPort" value="number" />
        <input type="hidden" name="__type_email.smtpSecure" value="bool" />
        <input type="hidden" name="__type_email.orderConfirmationEnabled" value="bool" />
        <input type="hidden" name="__type_email.dailyReportEnabled" value="bool" />
        <h2 className="font-bold">Cloudflare Turnstile (تأیید انسانی)</h2>
        <p className="text-xs text-muted">کلیدها را از داشبورد Cloudflare ← Turnstile بگیرید. تا وقتی Secret خالی باشد، کپچا روی فرم‌های ورود غیرفعال است.</p>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <Field k="turnstile.siteKey" label="Site Key" value={s} dir="ltr" />
          <Field k="turnstile.secretKey" label="Secret Key" value={s} dir="ltr" type="password" />
        </div>

        <h2 className="font-bold">تنظیمات SMTP</h2>
        <p className="text-xs text-muted">اگر SMTP پیکربندی نشود، ایمیل‌ها به‌جای ارسال در پوشه dev-emails ذخیره می‌شوند. رمز عبور هرگز به مرورگر ارسال نمی‌شود.</p>
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <Field k="email.smtpHost" label="SMTP Host" value={s} dir="ltr" />
          <Field k="email.smtpPort" label="پورت" value={s} type="number" />
          <Field k="email.fromName" label="نام فرستنده" value={s} />
          <Field k="email.fromEmail" label="ایمیل فرستنده" value={s} dir="ltr" />
          <Field k="email.smtpUser" label="نام کاربری" value={s} dir="ltr" />
          <Field k="email.smtpPass" label="رمز/App Password" value={s} dir="ltr" type="password" />
          <Field k="email.replyTo" label="Reply-To" value={s} dir="ltr" />
          <Field k="email.dailyReportTime" label="ساعت گزارش روزانه (به وقت تهران)" value={s} dir="ltr" placeholder="23:30" />
          <Field k="email.dailyReportRecipient" label="گیرنده گزارش روزانه" value={s} dir="ltr" />
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <Check k="email.smtpSecure" label="TLS/SSL" s={s} />
          <Check k="email.orderConfirmationEnabled" label="ایمیل تایید سفارش" s={s} />
          <Check k="email.dailyReportEnabled" label="گزارش فروش روزانه" s={s} />
        </div>
        <button className="btn-primary !py-2 !text-sm">ذخیره تنظیمات ایمیل</button>
      </form>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-bold">قالب‌های اعلان</h2>
        <p className="text-xs text-muted">متن قالب‌ها ساده است (بدون HTML). متغیرهای داخل {"{{...}}"} توسط سایت جایگزین می‌شوند؛ لیست محصولات، مبالغ و کد پیگیری هم همیشه به‌صورت خودکار توسط سایت به ایمیل اضافه می‌شود.</p>
        {templates.map((t) => (
          <form key={t.id} action={saveTemplateAction} className="card space-y-2 p-4 text-sm">
            <input type="hidden" name="key" value={t.key} />
            <div className="flex items-center justify-between">
              <b dir="ltr">{t.key}</b>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isEnabled" defaultChecked={t.isEnabled} /> فعال</label>
            </div>
            <div><label className="label">موضوع</label><input name="subject" defaultValue={t.subject} className="input" /></div>
            <div>
              <label className="label">متن پیام (متنی)</label>
              <textarea name="body" rows={5} defaultValue={t.body} className="input" />
              <p className="mt-1 text-[11px] text-muted">
                {t.key === "order_confirmation"
                  ? "فقط متن دلخواه شما را بنویسید (متغیرها: {{customerName}} {{orderNumber}}) — لیست محصولات خریداری‌شده، مبالغ، کد پیگیری و نشانی را سایت خودش به ایمیل اضافه می‌کند. این ایمیل پس از تایید/پرداخت سفارش برای مشتری ارسال می‌شود."
                  : t.key === "daily_sales_report"
                    ? "این متن به‌عنوان متن ایمیل مدیر ارسال می‌شود (متغیر: {{reportDate}}) — فایل CSV گزارش کامل فروش آن روز خودکار ضمیمه می‌شود."
                    : "متن پیام (متنی) — متغیرها: {{storeName}}"}
              </p>
            </div>
            <button className="btn-outline !py-1.5 !text-xs">ذخیره قالب</button>
          </form>
        ))}
        {templates.length === 0 && <p className="card p-4 text-center text-sm text-muted">قالبی ثبت نشده — قالب‌ها با مقادیر پیش‌فرض کار می‌کنند.</p>}
      </section>
    </div>
  );
}

function Field({ k, label, value, dir, type = "text", placeholder }: { k: string; label: string; value: Record<string, unknown>; dir?: string; type?: string; placeholder?: string }) {
  return (
    <div>
      <label className="label" htmlFor={`sf-${k}`}>{label}</label>
      <input id={`sf-${k}`} name={k} type={type} dir={dir} placeholder={placeholder} defaultValue={String(value[k] ?? "")} className="input" />
    </div>
  );
}
function Check({ k, label, s }: { k: string; label: string; s: Record<string, unknown> }) {
  return <label className="flex items-center gap-2"><input type="checkbox" name={k} defaultChecked={Boolean(s[k])} /> {label}</label>;
}
