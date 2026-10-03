/**
 * Central settings registry. All admin-configurable configuration lives here,
 * namespaced by category. Business rules and visible content are changed via
 * these settings instead of code. Values are JSON; typed accessors below.
 */
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export const SETTING_DEFAULTS = {
  // General / branding (working brand "Medora Care" — fully changeable)
  "general.storeName": "Medora Care",
  "general.storeNameEn": "Medora Care",
  "general.slogan": "سلامتی شما، تخصص ما",
  "general.sloganEn": "Your health, our expertise",
  "general.brandDescription": "فروشگاه تخصصی محصولات پزشکی، فیزیوتراپی و آرایشی بهداشتی",
  "general.contactPhone": "021-00000000",
  "general.contactMobile": "09120000000",
  "general.contactEmail": "info@example.ir",
  "general.contactAddress": "تهران، ایران",
  "general.businessHours": "شنبه تا پنجشنبه، ۹ تا ۱۸",
  "general.social": {}, // {instagram, telegram, whatsapp, ...}
  "general.copyright": "© ۱۴۰۴ کلیه حقوق محفوظ است",
  "general.footerText": "فروشگاه آنلاین محصولات پزشکی و فیزیوتراپی",
  "general.legalInfo": "", // registration/business number etc.
  "general.maintenanceMode": false,
  "general.maintenanceMessage": "سایت در حال بروزرسانی است. به زودی بازمی‌گردیم.",
  "general.defaultLanguage": "fa",
  "general.enabledLanguages": ["fa", "en"],
  "general.persianDigits": true,
  "general.calendar": "persian", // persian | gregorian

  // Currency — integer minor units internally (never floats)
  "currency.code": "IRR",
  "currency.minorUnitName": "ریال",
  "currency.displayUnit": "toman", // toman | rial — display only
  "currency.displayUnitRate": 10, // minor units per display unit
  "currency.symbol": "تومان",
  "currency.symbolPosition": "after", // before | after

  // Theme tokens
  "theme.primary": "12 108 116", // rgb triplets (Tailwind alpha-friendly)
  "theme.primaryDark": "8 74 80",
  "theme.secondary": "249 115 108",
  "theme.accent": "240 146 60",
  "theme.surface": "255 255 255",
  "theme.background": "249 250 246",
  "theme.text": "23 42 46",
  "theme.muted": "96 110 110", // AA-friendly muted text on light backgrounds
  "theme.border": "229 233 230",
  "theme.success": "20 132 92",
  "theme.warning": "161 98 7",
  "theme.danger": "200 30 60",
  "theme.info": "2 112 186",
  "theme.fontHeading": "Vazirmatn",
  "theme.fontBody": "Vazirmatn",
  "theme.fontButtons": "Vazirmatn",
  "theme.baseFontSize": 15,
  "theme.headingWeight": 700,
  "theme.lineHeight": 1.8,
  "theme.letterSpacing": 0,
  "theme.containerWidth": 1280,
  "theme.sectionSpacing": 64,
  "theme.cardSpacing": 16,
  "theme.radiusBtn": "12px",
  "theme.radiusCard": "16px",
  "theme.radiusInput": "10px",
  "theme.shadowCard": "0 1px 2px rgba(12,42,44,.06), 0 6px 20px -6px rgba(12,42,44,.08)",
  "theme.buttonStyle": "solid", // solid | outline
  "theme.logo": "",
  "theme.logoAlt": "",
  "theme.favicon": "",
  "theme.enamadImage": "", // trust-seal badge (e.g. Enamad) — hidden from customers until set
  "theme.pageOverrides": {}, // {pageSlug: {tokens…}}

  // Customer accounts — configurable registration fields
  "customer.fields": [
    { name: "firstName", label: "نام", type: "text", required: true, active: true },
    { name: "lastName", label: "نام خانوادگی", type: "text", required: true, active: true },
    { name: "email", label: "ایمیل", type: "email", required: false, active: true },
    { name: "companyName", label: "نام شرکت/کلینیک (B2B)", type: "text", required: false, active: true },
  ],
  "customer.passwordMinLength": 8,
  "customer.passwordRequireUpper": true,
  "customer.passwordRequireLower": true,
  "customer.passwordRequireSymbol": true,
  "customer.passwordRequireNumber": true,

  // Checkout — configurable fields
  "checkout.fields": [
    { name: "firstName", label: "نام", required: true, active: true },
    { name: "lastName", label: "نام خانوادگی", required: true, active: true },
    { name: "phone", label: "شماره تماس", required: true, active: true },
    { name: "email", label: "ایمیل", required: false, active: true },
    { name: "province", label: "استان", required: true, active: true },
    { name: "city", label: "شهر", required: true, active: true },
    { name: "address", label: "نشانی کامل", required: true, active: true },
    { name: "postalCode", label: "کد پستی", required: true, active: true },
    { name: "recipientName", label: "نام گیرنده", required: false, active: true },
    { name: "recipientPhone", label: "تلفن گیرنده", required: false, active: true },
    { name: "companyName", label: "نام شرکت/کلینیک", required: false, active: true },
    { name: "nationalId", label: "شناسه ملی/کد اقتصادی (فاکتور رسمی)", required: false, active: true },
  ],

  // Inventory — customer-facing availability labels
  "inventory.labels": {
    available: "موجود",
    outOfStock: "ناموجود",
    temporarilyUnavailable: "موقتاً ناموجود",
    preOrder: "پیش‌خرید",
  },
  "inventory.allowBackorder": false,
  "inventory.reservationMinutes": 60,

  // SMS
  "sms.provider": "", // set at runtime: dev | smsir | payamresan | melipayamak
  "sms.endpoint": "",
  "sms.apiKey": "", // stored encrypted at rest; never sent to the browser
  "sms.sender": "",
  "sms.otpTemplate": "",
  "sms.timeoutMs": 10000,
  "sms.retry": 2,
  "sms.ratePerPhonePerHour": 5,
  "sms.otpExpiryMinutes": 2, // one-time codes valid for 2 minutes
  "sms.otpMaxAttempts": 5,
  "sms.otpResendCooldownSec": 60,

  // Email
  "email.smtpHost": "", "email.smtpPort": 587, "email.smtpSecure": false,
  "email.smtpUser": "", "email.smtpPass": "", "email.fromName": "",
  "email.fromEmail": "", "email.replyTo": "",
  "email.orderConfirmationEnabled": true,
  "email.dailyReportEnabled": true,
  "email.dailyReportTime": "23:30", // Asia/Tehran
  "email.dailyReportRecipient": "", // falls back to admin email
  "turnstile.siteKey": "", // Cloudflare Turnstile widget — empty = captcha off
  "turnstile.secretKey": "",
  "email.dailyReportFormat": "html",

  // Payments
  "payment.provider": "sandbox", // sandbox | <psp adapter key>
  "payment.gatewayName": "",
  "payment.merchantId": "", "payment.terminalId": "",
  "payment.username": "", "payment.password": "", "payment.apiKey": "",
  "payment.gatewayUrl": "", "payment.verifyUrl": "", "payment.callbackUrl": "",
  "payment.environment": "sandbox",

  // Shipping
  "shipping.defaultMethodName": "پست پیشتاز",
  "shipping.freeOver": 0, // 0 = disabled (minor units)
  "shipping.handlingFee": 0,

  // Taxes
  "tax.enabled": false,
  "tax.defaultRateBp": 0, // basis points; 1000 = 10%

  // SEO
  "seo.titleTemplate": "%s | %s", // {title} | {store}
  "seo.defaultTitle": "فروشگاه محصولات پزشکی و فیزیوتراپی",
  "seo.defaultDescription": "خرید آنلاین محصولات پزشکی، فیزیوتراپی، توانبخشی و آرایشی بهداشتی",
  "seo.ogImage": "",
  "seo.robots": "index,follow",

  // Analytics (IDs configurable; never payment data)
  "analytics.enabled": false,
  "analytics.id": "",
  "analytics.marketingPixels": {},

  // Security
  "security.adminMfaEnabled": false,
  "security.stepUpEnabled": true,
  "security.reAuthMinutes": 15,
  "security.sessionDays": 14,
  "security.adminSessionHours": 8,
  "security.maxLoginAttempts": 10,
  "security.loginLockMinutes": 15,

  // Backups
  "backup.enabled": true,
  "backup.time": "03:00", // Asia/Tehran
  "backup.retentionDays": 7,
  "backup.encrypt": false,
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type SettingsMap = Record<string, unknown>;

type Cache = { data: SettingsMap; at: number };
const g = globalThis as unknown as { __settingsCache?: Cache };

export function invalidateSettingsCache() {
  g.__settingsCache = undefined;
}

/** Load all settings (defaults merged with DB overrides). Cached briefly. */
export async function getSettings(): Promise<SettingsMap> {
  const cached = g.__settingsCache;
  if (cached && Date.now() - cached.at < 3000) return cached.data;
  const map: SettingsMap = { ...(SETTING_DEFAULTS as unknown as SettingsMap) };
  try {
    const rows = await prisma.setting.findMany();
    for (const row of rows) {
      try { map[row.key] = JSON.parse(row.value); } catch { map[row.key] = row.value; }
    }
  } catch {
    // DB not ready (e.g. first boot before migrate) — defaults only
  }
  g.__settingsCache = { data: map, at: Date.now() };
  return map;
}

export async function getSetting<T>(key: SettingKey): Promise<T> {
  const s = await getSettings();
  return s[key] as T;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: JSON.stringify(value ?? null) },
    update: { value: JSON.stringify(value ?? null) },
  });
  invalidateSettingsCache();
}

export async function setSettings(entries: Record<string, unknown>): Promise<void> {
  for (const [k, v] of Object.entries(entries)) await setSetting(k, v);
}

/** Convenience getters used across the app. */
export async function storeName(): Promise<string> {
  return getSetting<string>("general.storeName");
}

/** Env fallback for settings left empty (SMS/Email/payment env-first config). */
export function settingOrEnv(value: string, envVal: string): string {
  return value && value.trim() ? value : envVal;
}

export function paymentSettings(all: SettingsMap) {
  return {
    provider: (all["payment.provider"] as string) || env.PAYMENT_PROVIDER,
    gatewayName: all["payment.gatewayName"] as string,
    merchantId: (all["payment.merchantId"] as string) || env.PAYMENT_MERCHANT_ID,
    terminalId: (all["payment.terminalId"] as string) || env.PAYMENT_TERMINAL_ID,
    username: (all["payment.username"] as string) || env.PAYMENT_USERNAME,
    password: (all["payment.password"] as string) || env.PAYMENT_PASSWORD,
    apiKey: (all["payment.apiKey"] as string) || env.PAYMENT_API_KEY,
    gatewayUrl: (all["payment.gatewayUrl"] as string) || env.PAYMENT_GATEWAY_URL,
    verifyUrl: (all["payment.verifyUrl"] as string) || env.PAYMENT_VERIFY_URL,
    environment: all["payment.environment"] as string,
  };
}

export function smsSettings(all: SettingsMap) {
  return {
    provider: (all["sms.provider"] as string) || env.SMS_PROVIDER || "dev",
    endpoint: all["sms.endpoint"] as string,
    apiKey: (all["sms.apiKey"] as string) || env.SMS_IR_API_KEY,
    sender: (all["sms.sender"] as string) || env.MELIPAYAMAK_SENDER,
    otpTemplate: (all["sms.otpTemplate"] as string) || env.SMS_IR_TEMPLATE_ID,
    timeoutMs: all["sms.timeoutMs"] as number,
    retry: all["sms.retry"] as number,
    ratePerPhonePerHour: all["sms.ratePerPhonePerHour"] as number,
    otpExpiryMinutes: all["sms.otpExpiryMinutes"] as number,
    otpMaxAttempts: all["sms.otpMaxAttempts"] as number,
    otpResendCooldownSec: all["sms.otpResendCooldownSec"] as number,
  };
}

export function emailSettings(all: SettingsMap) {
  return {
    host: (all["email.smtpHost"] as string) || env.SMTP_HOST,
    port: Number(all["email.smtpPort"] ?? 587),
    secure: Boolean(all["email.smtpSecure"]),
    user: (all["email.smtpUser"] as string) || env.SMTP_USER,
    pass: (all["email.smtpPass"] as string) || env.SMTP_PASS,
    fromName: (all["email.fromName"] as string) || env.SMTP_FROM_NAME,
    fromEmail: (all["email.fromEmail"] as string) || env.SMTP_FROM_EMAIL,
    replyTo: (all["email.replyTo"] as string) || env.SMTP_REPLY_TO,
    orderConfirmationEnabled: all["email.orderConfirmationEnabled"] as boolean,
    dailyReportEnabled: all["email.dailyReportEnabled"] as boolean,
    dailyReportTime: all["email.dailyReportTime"] as string,
    dailyReportRecipient: all["email.dailyReportRecipient"] as string,
  };
}
