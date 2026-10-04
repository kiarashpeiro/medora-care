/** Server-only environment access. Never import this from client components. */
function req(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

export const env = {
  get APP_URL() { return req("APP_URL", "http://localhost:3000"); },
  get APP_SECRET() {
    const v = process.env.APP_SECRET;
    // Fail fast: an insecure fallback in production makes captcha HMACs and
    // provider callback signatures forgeable.
    if (!v && process.env.NODE_ENV === "production" && !process.env.MEDORA_ALLOW_INSECURE_SECRET) {
      throw new Error("APP_SECRET is required in production — set it in .env (see DEPLOY-VPS.md)");
    }
    return v ?? "insecure-dev-secret";
  },
  get DATABASE_URL() { return req("DATABASE_URL"); },
  get ADMIN_EMAIL() { return req("ADMIN_EMAIL"); },
  get ADMIN_PHONE() { return req("ADMIN_PHONE"); },
  get ADMIN_PASSWORD() { return req("ADMIN_PASSWORD"); },
  get SMS_PROVIDER() { return req("SMS_PROVIDER", "dev"); },
  get SMS_IR_API_KEY() { return req("SMS_IR_API_KEY"); },
  get SMS_IR_TEMPLATE_ID() { return req("SMS_IR_TEMPLATE_ID"); },
  get PAYAM_RESMAN_USERNAME() { return req("PAYAM_RESMAN_USERNAME"); },
  get PAYAM_RESMAN_PASSWORD() { return req("PAYAM_RESMAN_PASSWORD"); },
  get MELIPAYAMAK_USERNAME() { return req("MELIPAYAMAK_USERNAME"); },
  get MELIPAYAMAK_PASSWORD() { return req("MELIPAYAMAK_PASSWORD"); },
  get MELIPAYAMAK_SENDER() { return req("MELIPAYAMAK_SENDER"); },
  get SMTP_HOST() { return req("SMTP_HOST"); },
  get SMTP_PORT() { return req("SMTP_PORT", "587"); },
  get SMTP_SECURE() { return req("SMTP_SECURE", "false") === "true"; },
  get SMTP_USER() { return req("SMTP_USER"); },
  get SMTP_PASS() { return req("SMTP_PASS"); },
  get SMTP_FROM_NAME() { return req("SMTP_FROM_NAME", "Medora Care"); },
  get SMTP_FROM_EMAIL() { return req("SMTP_FROM_EMAIL"); },
  get SMTP_REPLY_TO() { return req("SMTP_REPLY_TO"); },
  get PAYMENT_PROVIDER() { return req("PAYMENT_PROVIDER", "sandbox"); },
  get PAYMENT_MERCHANT_ID() { return req("PAYMENT_MERCHANT_ID"); },
  get PAYMENT_TERMINAL_ID() { return req("PAYMENT_TERMINAL_ID"); },
  get PAYMENT_USERNAME() { return req("PAYMENT_USERNAME"); },
  get PAYMENT_PASSWORD() { return req("PAYMENT_PASSWORD"); },
  get PAYMENT_API_KEY() { return req("PAYMENT_API_KEY"); },
  get PAYMENT_GATEWAY_URL() { return req("PAYMENT_GATEWAY_URL"); },
  get PAYMENT_VERIFY_URL() { return req("PAYMENT_VERIFY_URL"); },
  get PAYMENT_SANDBOX() { return req("PAYMENT_SANDBOX", "true") === "true"; },
  get IRAN_POST_USERNAME() { return req("IRAN_POST_USERNAME"); },
  get IRAN_POST_PASSWORD() { return req("IRAN_POST_PASSWORD"); },
  get IRAN_POST_API_URL() { return req("IRAN_POST_API_URL"); },
  get STORAGE_DRIVER() { return req("STORAGE_DRIVER", "local"); },
  get SECRETS_ENCRYPTION_KEY() { return req("SECRETS_ENCRYPTION_KEY"); },
  get isProd() { return process.env.NODE_ENV === "production"; },
};
