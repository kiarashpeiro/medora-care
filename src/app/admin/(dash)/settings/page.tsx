import { getSettings } from "@/lib/settings";
import { saveSettingsAction } from "@/app/actions/admin-ops";
import { UploadField } from "./UploadField";

const KEYS = [
  "general.storeName", "general.storeNameEn", "general.slogan", "general.sloganEn", "general.brandDescription",
  "general.contactPhone", "general.contactMobile", "general.contactEmail", "general.contactAddress", "general.businessHours",
  "general.social", "general.copyright", "general.footerText", "general.legalInfo",
  "general.maintenanceMessage", "general.defaultLanguage", "general.persianDigits",
  "currency.displayUnit", "currency.displayUnitRate", "currency.symbol", "currency.symbolPosition",
];

const THEME_TRIPLETS = ["primary", "primaryDark", "secondary", "accent", "surface", "background", "text", "muted", "border", "success", "warning", "danger", "info"];
const THEME_VALUE_KEYS = ["fontHeading", "fontBody", "fontButtons", "baseFontSize", "headingWeight", "lineHeight", "letterSpacing", "containerWidth", "sectionSpacing", "cardSpacing", "radiusBtn", "radiusCard", "radiusInput", "shadowCard", "buttonStyle", "logo", "logoAlt", "favicon", "enamadImage"];
const THEME_KEYS = [...THEME_TRIPLETS.map((k) => `theme.${k}`), ...THEME_VALUE_KEYS.map((k) => `theme.${k}`)];

export default async function AdminSettings() {
  const s = await getSettings();
  const social = (s["general.social"] ?? {}) as Record<string, string>;

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">تنظیمات فروشگاه</h1>

      <form action={saveSettingsAction} className="card space-y-4 p-4">
        <input type="hidden" name="__keys" value={[...KEYS, ...THEME_KEYS].join(",")} />
        <input type="hidden" name="__type_general.persianDigits" value="bool" />
        <input type="hidden" name="__type_currency.displayUnitRate" value="number" />
        <input type="hidden" name="__type_general.social" value="json" />
        <input type="hidden" name="__type_theme.baseFontSize" value="number" />
        <input type="hidden" name="__type_theme.headingWeight" value="number" />
        <input type="hidden" name="__type_theme.lineHeight" value="number" />
        <input type="hidden" name="__type_theme.letterSpacing" value="number" />
        <input type="hidden" name="__type_theme.containerWidth" value="number" />
        <input type="hidden" name="__type_theme.sectionSpacing" value="number" />
        <input type="hidden" name="__type_theme.cardSpacing" value="number" />

        <h2 className="font-bold">هویت برند (قابل تغییر بدون کدنویسی)</h2>
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <Field k="general.storeName" label="نام فروشگاه" s={s} />
          <Field k="general.storeNameEn" label="نام انگلیسی" s={s} dir="ltr" />
          <Field k="general.slogan" label="شعار" s={s} />
          <Field k="general.sloganEn" label="شعار انگلیسی" s={s} dir="ltr" />
          <Field k="general.copyright" label="متن کپی‌رایت" s={s} />
          <Field k="general.legalInfo" label="اطلاعات قانونی/ثبتی" s={s} />
          <Wide k="general.brandDescription" label="درباره فروشگاه" s={s} />
          <Wide k="general.footerText" label="متن فوتر" s={s} />
          <div>
            <label className="label" htmlFor="social">شبکه‌های اجتماعی (JSON)</label>
            <input id="social" name="general.social" defaultValue={JSON.stringify(social)} className="input" dir="ltr" placeholder='{"instagram":"https://..."}' />
          </div>
        </div>

        <h2 className="font-bold">اطلاعات تماس</h2>
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <Field k="general.contactPhone" label="تلفن" s={s} dir="ltr" />
          <Field k="general.contactMobile" label="موبایل" s={s} dir="ltr" />
          <Field k="general.contactEmail" label="ایمیل" s={s} dir="ltr" />
          <Field k="general.contactAddress" label="نشانی" s={s} />
          <Field k="general.businessHours" label="ساعات کاری" s={s} />
        </div>

        <h2 className="font-bold">زبان و ارز</h2>
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <label className="label">زبان پیش‌فرض</label>
            <select name="general.defaultLanguage" defaultValue={String(s["general.defaultLanguage"])} className="input">
              <option value="fa">فارسی (RTL)</option>
              <option value="en">English (LTR)</option>
            </select>
          </div>
          <div>
            <label className="label">واحد نمایش ارز</label>
            <select name="currency.displayUnit" defaultValue={String(s["currency.displayUnit"])} className="input">
              <option value="toman">تومان</option>
              <option value="rial">ریال</option>
            </select>
          </div>
          <Field k="currency.displayUnitRate" label="نرخ تبدیل (۱۰ برای تومان)" s={s} type="number" />
          <Field k="currency.symbol" label="نماد ارز" s={s} />
          <div>
            <label className="label">موقعیت نماد</label>
            <select name="currency.symbolPosition" defaultValue={String(s["currency.symbolPosition"])} className="input">
              <option value="after">بعد از عدد</option>
              <option value="before">قبل از عدد</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="general.persianDigits" defaultChecked={Boolean(s["general.persianDigits"])} /> اعداد فارسی</label>
        </div>

        <h2 className="font-bold">پوسته و ظاهر</h2>
        <p className="text-xs text-muted">رنگ‌ها به‌صورت سه‌عدد RGB وارد شوند (مثال: <code dir="ltr">12 108 116</code>). همه مقادیر از طریق CSS Variables اعمال می‌شوند.</p>
        <div className="grid gap-3 text-sm sm:grid-cols-4">
          {THEME_TRIPLETS.map((k) => (
            <div key={k}>
              <label className="label" htmlFor={`t-${k}`} dir="ltr">{k}</label>
              <input id={`t-${k}`} name={`theme.${k}`} defaultValue={String(s[`theme.${k}`])} className="input" dir="ltr" />
            </div>
          ))}
          {["fontHeading", "fontBody", "fontButtons"].map((k) => (
            <div key={k}>
              <label className="label" htmlFor={`t-${k}`} dir="ltr">{k}</label>
              <input id={`t-${k}`} name={`theme.${k}`} defaultValue={String(s[`theme.${k}`])} className="input" dir="ltr" />
            </div>
          ))}
          <Field k="theme.baseFontSize" label="اندازه پایه فونت" s={s} type="number" />
          <Field k="theme.headingWeight" label="وزن تیترها" s={s} type="number" />
          <Field k="theme.lineHeight" label="ارتفاع خط" s={s} type="number" />
          <Field k="theme.containerWidth" label="عرض کانتینر" s={s} type="number" />
          <Field k="theme.radiusBtn" label="گردی دکمه" s={s} dir="ltr" />
          <Field k="theme.radiusCard" label="گردی کارت" s={s} dir="ltr" />
          <Field k="theme.radiusInput" label="گردی ورودی" s={s} dir="ltr" />
          <Field k="theme.logo" label="آدرس لوگو" s={s} dir="ltr" />
          <Field k="theme.favicon" label="آدرس فاوآیکن" s={s} dir="ltr" />
          <Field k="theme.shadowCard" label="سایه کارت" s={s} dir="ltr" />
        </div>

        <UploadField name="theme.enamadImage" label="نماد اعتماد (ای‌نماد) — در فوتر نمایش داده می‌شود؛ خالی = مخفی" initial={String(s["theme.enamadImage"] ?? "")} />

        <h2 className="font-bold">حالت تعمیر</h2>
        <Wide k="general.maintenanceMessage" label="پیام حالت تعمیر" s={s} />

        <div className="sticky bottom-4 flex justify-end">
          <button className="btn-primary shadow-lg">ذخیره همه تنظیمات</button>
        </div>
      </form>
    </div>
  );
}

function Field({ k, label, s, dir, type = "text" }: { k: string; label: string; s: Record<string, unknown>; dir?: string; type?: string }) {
  return (
    <div>
      <label className="label" htmlFor={`sf-${k}`}>{label}</label>
      <input id={`sf-${k}`} name={k} type={type} dir={dir} defaultValue={String(s[k] ?? "")} className="input" />
    </div>
  );
}
function Wide({ k, label, s }: { k: string; label: string; s: Record<string, unknown> }) {
  return (
    <div className="sm:col-span-3">
      <label className="label" htmlFor={`sf-${k}`}>{label}</label>
      <input id={`sf-${k}`} name={k} defaultValue={String(s[k] ?? "")} className="input" />
    </div>
  );
}
