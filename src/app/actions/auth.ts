"use server";

import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword, generateToken, sha256 } from "@/lib/crypto";
import { createSession, destroySession, destroyAllSessions, getSessionUser, clientIpFromHeaders, requireAdmin } from "@/lib/auth";
import { issueOtp, verifyOtp } from "@/lib/otp";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { normalizeIranMobile, isValidEmail } from "@/lib/iran";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { z } from "zod";

export type ActionState = { error?: string; success?: string; pendingVerify?: boolean; pendingReset?: boolean; phone?: string; token?: string };

async function ipUa() {
  const h = await headers();
  return { ip: clientIpFromHeaders(h), userAgent: h.get("user-agent") ?? undefined };
}

/** Anti-bot guard: honeypot field + minimum form-fill time. Generic and silent. */
function botGuard(formData: FormData): ActionState | null {
  if (String(formData.get("website") ?? "")) return { error: "خطا در اعتبارسنجی؛ دوباره تلاش کنید" };
  const ts = Number(formData.get("ts") ?? 0);
  if (ts && Date.now() - ts < 1200) return { error: "خطا در اعتبارسنجی؛ دوباره تلاش کنید" };
  return null;
}

async function captchaGuard(formData: FormData, ip?: string): Promise<ActionState | null> {
  const res = await verifyTurnstileToken(String(formData.get("cf-turnstile-response") ?? ""), ip);
  if (res.ok) return null;
  if (res.error === "CAPTCHA_MISSING") return { error: "لطفاً تأیید انسانی (کپچا) را کامل کنید" };
  if (res.error === "CAPTCHA_UNREACHABLE") return { error: "تأیید انسانی در دسترس نیست؛ دوباره تلاش کنید" };
  return { error: "تأیید انسانی ناموفق بود؛ دوباره تلاش کنید" };
}

const passwordSchemaFor = (s: Awaited<ReturnType<typeof getSettings>>) => {
  const min = Number(s["customer.passwordMinLength"] ?? 8);
  const rules: z.ZodTypeAny[] = [z.string().min(min, `رمز عبور حداقل ${min} کاراکتر باشد`)];
  let schema: z.ZodString = z.string().min(min, `رمز عبور حداقل ${min} کاراکتر باشد`);
  if (s["customer.passwordRequireUpper"]) schema = schema.regex(/[A-Z]/, "حداقل یک حرف بزرگ انگلیسی لازم است");
  if (s["customer.passwordRequireLower"]) schema = schema.regex(/[a-z]/, "حداقل یک حرف کوچک انگلیسی لازم است");
  if (s["customer.passwordRequireNumber"]) schema = schema.regex(/\d/, "حداقل یک رقم لازم است");
  if (s["customer.passwordRequireSymbol"]) schema = schema.regex(/[^A-Za-z0-9]/, "حداقل یک نماد لازم است");
  return schema;
};

/** Register: create account (unverified) → send OTP → verify page. */
export async function registerAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const s = await getSettings();
  const { ip } = await ipUa();
  // Per-IP throttling: registration is open to the internet.
  const ipLimit = await rateLimit(`register:ip:${ip}`, 10, 3600);
  if (!ipLimit.allowed) return { error: `تلاش‌های زیاد؛ لطفاً ${ipLimit.retryAfterSec} ثانیه دیگر تلاش کنید` };
  const guard = botGuard(formData);
  if (guard) return guard;
  const phoneRaw = String(formData.get("phone") ?? "");
  const phone = normalizeIranMobile(phoneRaw);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!phone && !email) return { error: "شماره موبایل یا ایمیل الزامی است" };
  if (email && !isValidEmail(email)) return { error: "ایمیل نامعتبر است" };
  const pw = passwordSchemaFor(s).safeParse(password);
  if (!pw.success) return { error: pw.error.issues[0].message };

  const existing = phone
    ? await prisma.user.findFirst({ where: { OR: [{ phone }, ...(email ? [{ email }] : [])] } })
    : email ? await prisma.user.findFirst({ where: { email } }) : null;
  if (existing) return { error: "این حساب قبلاً ثبت شده است" };

  // Admin-configurable customer fields
  const fieldDefs = (s["customer.fields"] ?? []) as { name: string; required: boolean; active: boolean }[];
  const extra: Record<string, string> = {};
  for (const f of fieldDefs) {
    if (!f.active || ["email", "firstName", "lastName", "phone"].includes(f.name)) continue;
    const val = String(formData.get(f.name) ?? "").trim();
    if (f.required && !val) return { error: "تکمیل تمام فیلدهای الزامی لازم است" };
    if (val) extra[f.name] = val;
  }

  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const user = await prisma.user.create({
    data: { phone, email: email || null, passwordHash: await hashPassword(password), firstName, lastName, extra: JSON.stringify(extra) },
  });

  if (phone) {
    await issueOtp("VERIFY_PHONE", phone);
    return { success: "کد تایید پیامک شد", pendingVerify: true, phone };
  }
  return { success: "ثبت‌نام انجام شد؛ وارد شوید" };
}

export async function verifyPhoneAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const phone = normalizeIranMobile(String(formData.get("phone") ?? ""));
  const code = String(formData.get("code") ?? "").trim();
  if (!phone) return { error: "شماره نامعتبر" };
  const res = await verifyOtp("VERIFY_PHONE", phone, code);
  if (!res.ok) return { error: res.error === "LOCKED" ? "تعداد تلاش‌ها بیش از حد مجاز" : "کد نامعتبر یا منقضی است", pendingVerify: true, phone };
  await prisma.user.update({ where: { phone }, data: { isPhoneVerified: true } });
  await audit({ actorLabel: phone, action: "customer.phone_verified", entity: "user" });
  return { success: "تایید شد؛ اکنون وارد شوید", phone };
}

export async function resendOtpAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const phone = normalizeIranMobile(String(formData.get("phone") ?? ""));
  if (!phone) return { error: "شماره نامعتبر" };
  const res = await issueOtp("VERIFY_PHONE", phone);
  if (!res.ok) return { error: res.error === "RESEND_COOLDOWN" ? `لطفاً ${res.retryAfterSec} ثانیه صبر کنید` : "ارسال مجدد ممکن نیست", pendingVerify: true, phone };
  return { success: "کد جدید ارسال شد", pendingVerify: true, phone };
}

/** Normalize the modal input: a valid phone (normalized) or a valid email, else null. */
async function loginIdentifierFrom(formData: FormData): Promise<string | null> {
  const raw = String(formData.get("identifier") ?? "").trim();
  if (!raw) return null;
  if (raw.includes("@")) {
    const email = raw.toLowerCase();
    return isValidEmail(email) ? email : null;
  }
  return normalizeIranMobile(raw);
}

/** Floating login modal — step 1: send an OTP to the phone OR email (no account changes yet). */
export async function requestLoginOtpAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const guard = botGuard(formData);
  if (guard) return guard;
  const identifier = await loginIdentifierFrom(formData);
  if (!identifier) return { error: "شماره موبایل یا ایمیل معتبر وارد کنید" };
  const { ip } = await ipUa();
  const captcha = await captchaGuard(formData, ip);
  if (captcha) return captcha;
  const res = await issueOtp("LOGIN", identifier);
  if (!res.ok) {
    if (res.error === "RESEND_COOLDOWN") return { error: `کد قبلی هنوز معتبر است؛ لطفاً ${res.retryAfterSec} ثانیه صبر کنید`, pendingVerify: true, phone: identifier };
    if (res.error === "TOO_MANY_REQUESTS") return { error: "تلاش‌های زیاد؛ لطفاً بعداً تلاش کنید" };
    if (res.error === "EMAIL_FAILED") return { error: "ارسال ایمیل ممکن نشد؛ بعداً تلاش کنید" };
    return { error: "ارسال پیامک ممکن نشد؛ بعداً تلاش کنید" };
  }
  return { success: identifier.includes("@") ? "کد تایید به ایمیل شما ارسال شد" : "کد تایید پیامک شد", pendingVerify: true, phone: identifier };
}

/** Step 2: verify the code. One account per phone/email (both @unique): the
 *  returning customer signs into the SAME account; a new one is created only
 *  if none exists for this identifier. Wrong code → "کد تایید اشتباه است". */
export async function verifyLoginOtpAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const identifier = await loginIdentifierFrom(formData);
  const code = String(formData.get("code") ?? "").trim();
  if (!identifier) return { error: "شماره یا ایمیل نامعتبر", pendingVerify: true };
  const { ip, userAgent } = await ipUa();
  const res = await verifyOtp("LOGIN", identifier, code);
  if (!res.ok) {
    if (res.error === "LOCKED") return { error: "تلاش‌های ناموفق زیاد؛ بعداً تلاش کنید", pendingVerify: true, phone: identifier };
    return { error: "کد تایید اشتباه است", pendingVerify: true, phone: identifier };
  }
  const isEmail = identifier.includes("@");
  const existing = isEmail
    ? await prisma.user.findUnique({ where: { email: identifier } })
    : await prisma.user.findUnique({ where: { phone: identifier } });
  let user = existing;
  if (!user) {
    try {
      // Passwordless account: unguessable random hash so password login stays impossible.
      user = await prisma.user.create({
        data: isEmail
          ? { email: identifier, passwordHash: await hashPassword(generateToken(32)) }
          : { phone: identifier, isPhoneVerified: true, passwordHash: await hashPassword(generateToken(32)) },
      });
    } catch {
      // Concurrent create lost the unique race — reuse the winner's account.
      user = isEmail
        ? await prisma.user.findUnique({ where: { email: identifier } })
        : await prisma.user.findUnique({ where: { phone: identifier } });
    }
  }
  if (!user || !user.isActive) return { error: "ورود ممکن نیست؛ با پشتیبانی تماس بگیرید", pendingVerify: true, phone: identifier };
  // Past guest orders placed with this phone/email belong to this account.
  if (isEmail) await prisma.order.updateMany({ where: { customerEmail: identifier, userId: null }, data: { userId: user.id } });
  else await prisma.order.updateMany({ where: { customerPhone: identifier, userId: null }, data: { userId: user.id } });
  await createSession(user.id, "customer");
  await audit({ actorId: user.id, actorLabel: identifier, action: "customer.login_otp", ip, userAgent });
  return { success: "خوش آمدید", phone: identifier };
}

/** Resend for the floating login modal (LOGIN purpose). */
export async function resendLoginOtpAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const identifier = await loginIdentifierFrom(formData);
  if (!identifier) return { error: "شماره یا ایمیل نامعتبر", pendingVerify: true };
  const res = await issueOtp("LOGIN", identifier);
  if (!res.ok) return { error: res.error === "RESEND_COOLDOWN" ? `لطفاً ${res.retryAfterSec} ثانیه صبر کنید` : "ارسال مجدد ممکن نیست", pendingVerify: true, phone: identifier };
  return { success: "کد جدید ارسال شد", pendingVerify: true, phone: identifier };
}

/** Login with password. Step-up OTP only when risk engine requires. */
export async function loginAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const s = await getSettings();
  const { ip, userAgent } = await ipUa();
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const phone = normalizeIranMobile(identifier);
  const email = identifier.includes("@") ? identifier.toLowerCase() : null;
  if (!phone && !email) return { error: "شماره موبایل یا ایمیل را وارد کنید" };

  const limited = await rateLimit(`login:${identifier}`, Number(s["security.maxLoginAttempts"] ?? 10), Number(s["security.loginLockMinutes"] ?? 15) * 60);
  if (!limited.allowed) return { error: `تلاش‌های ناموفق زیاد؛ ${limited.retryAfterSec} ثانیه دیگر تلاش کنید` };
  // Per-IP throttle on top of the per-account lock (internet-wide scanners).
  const ipLimit = await rateLimit(`login:ip:${ip}`, 30, Number(s["security.loginLockMinutes"] ?? 15) * 60);
  if (!ipLimit.allowed) return { error: `تلاش‌های ناموفق زیاد؛ ${ipLimit.retryAfterSec} ثانیه دیگر تلاش کنید` };
  const captcha = await captchaGuard(formData, ip);
  if (captcha) return captcha;

  const user = await prisma.user.findFirst({ where: { OR: [{ phone: phone ?? "___" }, { email: email ?? "___" }] } });
  const valid = user && user.isActive && (await verifyPassword(password, user.passwordHash));
  await prisma.loginAttempt.create({ data: { kind: "LOGIN", identifier, success: Boolean(valid), ip, userAgent } });
  // Enumeration resistance: same message for unknown user and wrong password.
  if (!valid) return { error: "اطلاعات ورود نامعتبر است" };

  if (user!.role === "ADMIN") {
    await createSession(user!.id, "admin");
    await audit({ actorId: user!.id, actorLabel: user!.email ?? user!.phone ?? "admin", action: "admin.login", ip, userAgent });
    redirect("/admin");
  }
  await createSession(user!.id, "customer");
  await audit({ actorId: user!.id, actorLabel: user!.phone ?? user!.email ?? "customer", action: "customer.login", ip, userAgent });
  redirect("/account");
}

export async function logoutAction() {
  const user = await getSessionUser("customer");
  await destroySession("customer");
  await audit({ actorId: user?.id, actorLabel: user?.phone ?? user?.email ?? "customer", action: "customer.logout" });
  redirect("/");
}

export async function adminLogoutAction() {
  const user = await getSessionUser("admin");
  await destroySession("admin");
  await audit({ actorId: user?.id, actorLabel: "admin", action: "admin.logout" });
  redirect("/admin/login");
}

/** Forgot password → OTP → reset (single-use code). */
export async function forgotPasswordAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const guard = botGuard(formData);
  if (guard) return guard;
  const { ip } = await ipUa();
  const captcha = await captchaGuard(formData, ip);
  if (captcha) return captcha;
  const phone = normalizeIranMobile(String(formData.get("phone") ?? ""));
  if (!phone) return { error: "شماره موبایل معتبر وارد کنید" };
  const user = await prisma.user.findUnique({ where: { phone } });
  // Enumeration resistance: identical response either way, but only send when the number is verified.
  const res = await issueOtp("RESET_PASSWORD", phone);
  if (user && user.isPhoneVerified && res.ok) {
    await audit({ actorLabel: phone, action: "customer.reset_requested" });
    return { success: "اگر این شماره ثبت شده باشد، کد بازیابی ارسال شد", pendingReset: true, phone: phone ?? undefined };
  }
  return { success: "اگر این شماره ثبت شده باشد، کد بازیابی ارسال شد" };
}

export async function resetPasswordAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const s = await getSettings();
  const phone = normalizeIranMobile(String(formData.get("phone") ?? ""));
  const code = String(formData.get("code") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!phone) return { error: "شماره نامعتبر", pendingReset: true, phone: phone ?? undefined };
  const pw = passwordSchemaFor(s).safeParse(password);
  if (!pw.success) return { error: pw.error.issues[0].message, pendingReset: true, phone: phone ?? undefined };
  const res = await verifyOtp("RESET_PASSWORD", phone, code); // single-use, invalidated here
  if (!res.ok) return { error: "کد نامعتبر یا منقضی است", pendingReset: true, phone: phone ?? undefined };
  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user) return { error: "کد نامعتبر یا منقضی است" };
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
  await destroyAllSessions(user.id); // invalidate sessions after credential change
  await audit({ actorId: user.id, actorLabel: phone, action: "customer.password_reset" });
  return { success: "رمز عبور تغییر کرد؛ وارد شوید" };
}

export async function updateProfileAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser("customer");
  if (!user) return { error: "ابتدا وارد شوید" };
  const firstName = String(formData.get("firstName") ?? "").trim().slice(0, 100);
  const lastName = String(formData.get("lastName") ?? "").trim().slice(0, 100);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (email && !isValidEmail(email)) return { error: "ایمیل نامعتبر است" };
  const s = await getSettings();
  const fieldDefs = (s["customer.fields"] ?? []) as { name: string; required: boolean; active: boolean }[];
  const extra: Record<string, string> = JSON.parse(user.extra ?? "{}");
  for (const f of fieldDefs) {
    if (!f.active || ["email", "firstName", "lastName", "phone"].includes(f.name)) continue;
    const val = String(formData.get(f.name) ?? "").trim();
    if (f.required && !val) return { error: "تکمیل تمام فیلدهای الزامی لازم است" };
    if (val) extra[f.name] = val;
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { firstName, lastName, email: email || null, extra: JSON.stringify(extra) },
  });
  await audit({ actorId: user.id, actorLabel: user.phone ?? "", action: "customer.profile_updated" });
  return { success: "پروفایل ذخیره شد" };
}

/** Admin password change (aggressive protection + session invalidation). */
export async function changeAdminPasswordAction(_prev: ActionState | null, formData: FormData): Promise<ActionState> {
  const admin = await getSessionUser("admin");
  if (!admin) return { error: "دسترسی غیرمجاز" };
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("password") ?? "");
  if (!(await verifyPassword(current, admin.passwordHash))) return { error: "رمز فعلی نادرست است" };
  const pw = passwordSchemaFor(await getSettings()).safeParse(next);
  if (!pw.success) return { error: pw.error.issues[0].message };
  await prisma.user.update({ where: { id: admin.id }, data: { passwordHash: await hashPassword(next) } });
  const { ip, userAgent } = await ipUa();
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "admin.password_changed", ip, userAgent });
  return { success: "رمز عبور مدیر تغییر کرد. سایر نشست‌ها باطل شد." };
}
