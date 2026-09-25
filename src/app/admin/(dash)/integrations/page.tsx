import { getSettings, smsSettings } from "@/lib/settings";
import { saveSettingsAction } from "@/app/actions/admin-ops";
import { activePaymentProvider } from "@/lib/payments";
import { createSmsProvider } from "@/lib/sms";

const PAY_KEYS = ["payment.provider", "payment.gatewayName", "payment.merchantId", "payment.terminalId", "payment.username", "payment.password", "payment.apiKey", "payment.gatewayUrl", "payment.verifyUrl", "payment.environment"];
const SMS_KEYS = ["sms.provider", "sms.endpoint", "sms.apiKey", "sms.sender", "sms.otpTemplate", "sms.timeoutMs", "sms.retry", "sms.ratePerPhonePerHour", "sms.otpExpiryMinutes", "sms.otpMaxAttempts", "sms.otpResendCooldownSec"];

export default async function AdminIntegrations() {
  const s = await getSettings();
  const payment = await activePaymentProvider();
  const paymentTest = await payment.testConnection();
  const smsProv = createSmsProvider(smsSettings(s));
  const smsTest = await smsProv.testConnection();

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">درگاه پرداخت و پیامک</h1>

      <section className="card p-4 text-sm">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="font-bold">درگاه پرداخت (شاپرک / PSP)</h2>
          <span className={`badge ${paymentTest.ok ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>{paymentTest.message}</span>
        </div>
        <p className="mb-3 rounded-btn bg-background p-3 leading-6 text-xs text-muted">
          شاپرک شبکه تسویه است، نه یک API عمومی. آداپتور دقیق PSP (زرین‌پال، سپ، ملت، …) پس از دریافت اطلاعات پذیرندگی رسمی
          و مستندات ارائه‌دهنده فعال می‌شود. اطلاعات کارت بانکی هرگز به سرور این فروشگاه ارسال نمی‌شود — مشتری به درگاه میزبانِ تأییدشده هدایت می‌گردد.
        </p>
        <form action={saveSettingsAction} className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="__keys" value={PAY_KEYS.join(",")} />
          {PAY_KEYS.map((k) => (
            <div key={k}>
              <label className="label" dir="ltr">{k.replace("payment.", "")}</label>
              <input name={k} defaultValue={String(s[k] ?? "")} className="input" dir="ltr" type={/password|apiKey/i.test(k) ? "password" : "text"} />
            </div>
          ))}
          <div className="sm:col-span-3">
            <button className="btn-primary !py-2 !text-sm">ذخیره تنظیمات پرداخت</button>
          </div>
        </form>
      </section>

      <section className="card p-4 text-sm">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="font-bold">سرویس پیامک</h2>
          <span className={`badge ${smsTest.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{smsTest.message}</span>
        </div>
        <p className="mb-3 rounded-btn bg-background p-3 text-xs text-muted">
          ارائه‌دهندگان پشتیبانی‌شده: SMS.ir، پیام رسان، ملی پیامک و حالت توسعه (کد در سرور ثبت می‌شود و پیامکی ارسال نمی‌گردد).
          برای شروع سریع می‌توانید متغیرهای محیطی را تنظیم کنید؛ مقادیر این فرم مقدم‌اند.
        </p>
        <form action={saveSettingsAction} className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="__keys" value={SMS_KEYS.join(",")} />
          <input type="hidden" name="__type_sms.timeoutMs" value="number" />
          <input type="hidden" name="__type_sms.retry" value="number" />
          <input type="hidden" name="__type_sms.ratePerPhonePerHour" value="number" />
          <input type="hidden" name="__type_sms.otpExpiryMinutes" value="number" />
          <input type="hidden" name="__type_sms.otpMaxAttempts" value="number" />
          <input type="hidden" name="__type_sms.otpResendCooldownSec" value="number" />
          <div>
            <label className="label">ارائه‌دهنده</label>
            <select name="sms.provider" defaultValue={String(s["sms.provider"] ?? "")} className="input">
              <option value="">(از متغیر محیطی)</option>
              <option value="dev">حالت توسعه</option>
              <option value="smsir">SMS.ir</option>
              <option value="payamresan">پیام رسان</option>
              <option value="melipayamak">ملی پیامک</option>
            </select>
          </div>
          {SMS_KEYS.filter((k) => k !== "sms.provider").map((k) => (
            <div key={k}>
              <label className="label" dir="ltr">{k.replace("sms.", "")}</label>
              <input name={k} defaultValue={String(s[k] ?? "")} className="input" dir="ltr" type={k === "sms.apiKey" ? "password" : "text"} />
            </div>
          ))}
          <div className="sm:col-span-3">
            <button className="btn-primary !py-2 !text-sm">ذخیره تنظیمات پیامک</button>
          </div>
        </form>
      </section>
    </div>
  );
}
