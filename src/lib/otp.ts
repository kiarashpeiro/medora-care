/**
 * OTP lifecycle: cryptographically secure codes, hashed at rest, single-use,
 * attempt-limited, expiry, resend cooldown, request rate-limiting, enumeration
 * resistance. Server-side validation only.
 */
import { prisma } from "@/lib/db";
import { generateOtpCode, sha256 } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { smsSettings, getSettings } from "@/lib/settings";
import { sendSms } from "@/lib/sms";
import { sendTemplateEmail } from "@/lib/mail";
import { clientIpFromHeaders } from "@/lib/auth";
import { headers } from "next/headers";

export type OtpPurpose = "VERIFY_PHONE" | "RESET_PASSWORD" | "STEP_UP" | "LOGIN";

/** Identifier is a phone number OR an email address — detected by format. */
export type OtpChannel = "sms" | "email";
export function otpChannel(identifier: string): OtpChannel {
  return identifier.includes("@") ? "email" : "sms";
}

export type OtpSendResult =
  | { ok: true }
  | { ok: false; error: string; retryAfterSec?: number };

export async function issueOtp(purpose: OtpPurpose, identifier: string): Promise<OtpSendResult> {
  const cfg = smsSettings(await getSettings());
  const ip = clientIpFromHeaders(await headers());

  // Per-identifier and per-IP limits (SMS/email flooding / brute-force defense)
  const perId = await rateLimit(`otp:id:${identifier}`, cfg.ratePerPhonePerHour, 3600);
  if (!perId.allowed) return { ok: false, error: "TOO_MANY_REQUESTS", retryAfterSec: perId.retryAfterSec };
  const perIp = await rateLimit(`otp:ip:${ip}`, cfg.ratePerPhonePerHour * 5, 3600);
  if (!perIp.allowed) return { ok: false, error: "TOO_MANY_REQUESTS", retryAfterSec: perIp.retryAfterSec };

  // Resend cooldown on a live challenge
  const existing = await prisma.otpChallenge.findFirst({
    where: { purpose, identifier, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastSentAt: "desc" },
  });
  if (existing) {
    const since = Date.now() - existing.lastSentAt.getTime();
    if (since < cfg.otpResendCooldownSec * 1000) {
      return { ok: false, error: "RESEND_COOLDOWN", retryAfterSec: Math.ceil((cfg.otpResendCooldownSec * 1000 - since) / 1000) };
    }
  }

  const code = generateOtpCode(6);
  await prisma.otpChallenge.create({
    data: {
      purpose,
      identifier,
      codeHash: sha256(code + ":" + ip),
      maxAttempts: cfg.otpMaxAttempts,
      expiresAt: new Date(Date.now() + cfg.otpExpiryMinutes * 60_000),
      ip,
    },
  });

  if (otpChannel(identifier) === "email") {
    const expiryMin = Math.max(1, Math.round(cfg.otpExpiryMinutes));
    const sent = await sendTemplateEmail(
      "otp",
      identifier,
      { code },
      {
        subject: `کد ورود شما: ${code}`,
        body: `<p>سلام،</p><p>کد تایید یکبارمصرف شما برای ورود:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px" dir="ltr">${code}</p><p>این کد تا ${expiryMin} دقیقه معتبر است؛ آن را با کسی به اشتراک نگذارید.</p>`,
      },
    );
    if (!sent.ok) return { ok: false, error: "EMAIL_FAILED" };
    return { ok: true };
  }

  const sent = await sendSms(identifier, { kind: "otp", code, purpose: purpose === "RESET_PASSWORD" ? "RESET_PASSWORD" : "VERIFY_PHONE" });
  if (!sent.ok) return { ok: false, error: "SMS_FAILED" };
  return { ok: true };
}

export type OtpVerifyResult = { ok: true } | { ok: false; error: "INVALID" | "EXPIRED" | "LOCKED" };

export async function verifyOtp(purpose: OtpPurpose, phone: string, code: string): Promise<OtpVerifyResult> {
  const ip = clientIpFromHeaders(await headers());
  const challenge = await prisma.otpChallenge.findFirst({
    where: { purpose, identifier: phone, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!challenge) return { ok: false, error: "INVALID" };
  if (challenge.expiresAt < new Date()) return { ok: false, error: "EXPIRED" };
  if (challenge.attempts >= challenge.maxAttempts) return { ok: false, error: "LOCKED" };

  const matches = challenge.codeHash === sha256(code + ":" + ip) || challenge.codeHash === sha256(code + ":" + (challenge.ip ?? ""));
  if (!matches) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    return { ok: false, error: "INVALID" };
  }
  // Single use — invalidate immediately after successful verification.
  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { consumedAt: new Date() },
  });
  return { ok: true };
}

/** Housekeeping — run periodically via the jobs runner. */
export async function cleanupOtpChallenges(): Promise<void> {
  await prisma.otpChallenge.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: new Date(Date.now() - 24 * 3600_000) } },
        { consumedAt: { lt: new Date(Date.now() - 24 * 3600_000) } },
      ],
    },
  });
}
