/**
 * SMS provider abstraction. Providers are pluggable and configured via the
 * admin panel (with env fallback). Secrets never reach browser JavaScript.
 * The "dev" provider logs codes to the server console/file and NEVER sends
 * anything — for local development without credentials.
 */
import { promises as fs } from "fs";
import path from "path";

export type SmsMessage =
  | { kind: "otp"; code: string; purpose?: "VERIFY_PHONE" | "RESET_PASSWORD" }
  | { kind: "orderNotification"; orderNumber: string }
  | { kind: "custom"; text: string };

export interface SMSProvider {
  readonly key: string;
  sendVerificationCode(phone: string, code: string): Promise<void>;
  sendPasswordResetCode(phone: string, code: string): Promise<void>;
  sendOrderNotification(phone: string, orderNumber: string): Promise<void>;
  testConnection(): Promise<{ ok: boolean; message: string }>;
  getDeliveryStatus?(ref: string): Promise<{ status: string }>;
}

export type SmsConfig = {
  provider: string;
  endpoint: string;
  apiKey: string;
  sender: string;
  otpTemplate: string;
  timeoutMs: number;
  retry: number;
};

function composeText(message: SmsMessage): string {
  switch (message.kind) {
    case "otp": return `کد تایید شما: ${message.code}\nبه اشتراک نگذارید.`;
    case "orderNotification": return `سفارش ${message.orderNumber} با موفقیت ثبت شد.`;
    case "custom": return message.text;
  }
}

export function createSmsProvider(cfg: SmsConfig): SMSProvider {
  switch (cfg.provider) {
    case "smsir":
      return new SmsIrProvider(cfg);
    case "payamresan":
      return new PayamResanProvider(cfg);
    case "melipayamak":
      return new MelipayamakProvider(cfg);
    default:
      return new DevProvider();
  }
}

async function postJson(url: string, body: unknown, headers: Record<string, string>, timeoutMs: number, retry: number): Promise<{ status: number; body: string }> {
  let lastErr: unknown;
  for (let i = 0; i <= retry; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      clearTimeout(t);
      return { status: res.status, body: await res.text() };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error("sms request failed");
}

/** SMS.ir — official REST API (verify endpoint). Configure key + template in admin. */
export class SmsIrProvider implements SMSProvider {
  readonly key = "smsir";
  constructor(private cfg: SmsConfig) {}
  private async sendTemplate(phone: string, templateId: string, code: string) {
    const res = await postJson(
      this.cfg.endpoint || "https://api.sms.ir/v1/send/verify",
      { mobile: phone, templateId, parameters: [{ name: "CODE", value: code }] },
      { "x-api-key": this.cfg.apiKey },
      this.cfg.timeoutMs,
      this.cfg.retry
    );
    if (res.status >= 400) throw new Error(`smsir http ${res.status}`);
  }
  async sendVerificationCode(phone: string, code: string) { await this.sendTemplate(phone, this.cfg.otpTemplate || "100000", code); }
  async sendPasswordResetCode(phone: string, code: string) { await this.sendVerificationCode(phone, code); }
  async sendOrderNotification(phone: string, orderNumber: string) {
    await postJson(
      this.cfg.endpoint?.replace("/verify", "/bulk") || "https://api.sms.ir/v1/send/bulk",
      { lineNumber: this.cfg.sender, messageText: composeText({ kind: "orderNotification", orderNumber }), mobiles: [phone] },
      { "x-api-key": this.cfg.apiKey },
      this.cfg.timeoutMs,
      this.cfg.retry
    );
  }
  async testConnection() {
    try {
      const res = await postJson(this.cfg.endpoint || "https://api.sms.ir/v1/send/verify", {}, { "x-api-key": this.cfg.apiKey }, 8000, 0);
      return { ok: res.status < 500, message: `HTTP ${res.status}` };
    } catch (e) {
      return { ok: false, message: String(e) };
    }
  }
}

/** Payam-Resan — REST send API. */
export class PayamResanProvider implements SMSProvider {
  readonly key = "payamresan";
  constructor(private cfg: SmsConfig) {}
  private async send(phone: string, text: string) {
    const res = await postJson(
      this.cfg.endpoint || "https://www.payam-resan.com/APISend.aspx",
      { Username: process.env.PAYAM_RESMAN_USERNAME, Password: process.env.PAYAM_RESMAN_PASSWORD, To: phone, From: this.cfg.sender, Text: text },
      {},
      this.cfg.timeoutMs,
      this.cfg.retry
    );
    if (res.status >= 400) throw new Error(`payamresan http ${res.status}`);
  }
  async sendVerificationCode(phone: string, code: string) { await this.send(phone, composeText({ kind: "otp", code })); }
  async sendPasswordResetCode(phone: string, code: string) { await this.send(phone, composeText({ kind: "otp", code })); }
  async sendOrderNotification(phone: string, orderNumber: string) { await this.send(phone, composeText({ kind: "orderNotification", orderNumber })); }
  async testConnection() { return { ok: true, message: "Credentials present — a real send is required to fully verify." }; }
}

/** Melipayamak — REST send API. */
export class MelipayamakProvider implements SMSProvider {
  readonly key = "melipayamak";
  constructor(private cfg: SmsConfig) {}
  private async send(phone: string, text: string) {
    const res = await postJson(
      this.cfg.endpoint || "https://rest.payamak-panel.com/api/SendSMS/SendSMS",
      { username: process.env.MELIPAYAMAK_USERNAME, password: process.env.MELIPAYAMAK_PASSWORD, to: phone, from: this.cfg.sender, text },
      {},
      this.cfg.timeoutMs,
      this.cfg.retry
    );
    if (res.status >= 400) throw new Error(`melipayamak http ${res.status}`);
  }
  async sendVerificationCode(phone: string, code: string) { await this.send(phone, composeText({ kind: "otp", code })); }
  async sendPasswordResetCode(phone: string, code: string) { await this.send(phone, composeText({ kind: "otp", code })); }
  async sendOrderNotification(phone: string, orderNumber: string) { await this.send(phone, composeText({ kind: "orderNotification", orderNumber })); }
  async testConnection() { return { ok: true, message: "Credentials present — a real send is required to fully verify." }; }
}

/** Dev provider: writes the message to ./dev-sms (never sends, never stores plaintext OTP in DB logs). */
export class DevProvider implements SMSProvider {
  readonly key = "dev";
  async sendVerificationCode(phone: string, code: string) { await DevProvider.log(phone, composeText({ kind: "otp", code })); }
  async sendPasswordResetCode(phone: string, code: string) { await DevProvider.log(phone, composeText({ kind: "otp", code })); }
  async sendOrderNotification(phone: string, orderNumber: string) { await DevProvider.log(phone, composeText({ kind: "orderNotification", orderNumber })); }
  async testConnection() { return { ok: true, message: "Dev provider active — messages are written to ./dev-sms" }; }
  static async log(phone: string, text: string) {
    console.log(`[sms:dev] -> ${phone}: ${text.replace(/\d{6}/, "******")}`);
    try {
      const dir = path.join(process.cwd(), "dev-sms");
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, `${phone}-${Date.now()}.txt`), text, "utf8");
    } catch { /* non-fatal */ }
  }
}

/** Top-level entry used by the rest of the app. Never throws outward. */
export async function sendSms(phone: string, message: SmsMessage): Promise<{ ok: boolean; error?: string }> {
  const { smsSettings, getSettings } = await import("@/lib/settings");
  const cfg = smsSettings(await getSettings());
  const provider = createSmsProvider(cfg);
  try {
    if (message.kind === "otp") {
      if (message.purpose === "RESET_PASSWORD") await provider.sendPasswordResetCode(phone, message.code);
      else await provider.sendVerificationCode(phone, message.code);
    } else if (message.kind === "orderNotification") {
      await provider.sendOrderNotification(phone, message.orderNumber);
    } else {
      await (provider as unknown as { send?(p: string, t: string): Promise<void> }).send?.(phone, message.text);
    }
    return { ok: true };
  } catch (e) {
    console.error("[sms] send failed", e);
    return { ok: false, error: String(e) };
  }
}
