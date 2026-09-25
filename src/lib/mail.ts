/**
 * Transactional email. SMTP is admin-configurable (settings + env fallback).
 * Templates live in the NotificationTemplate table and are admin-editable with
 * {{variables}}. If SMTP isn't configured, emails are written to ./dev-emails.
 */
import { promises as fs } from "fs";
import path from "path";
import { prisma } from "@/lib/db";
import { emailSettings, getSettings, storeName } from "@/lib/settings";
import { formatMoney } from "@/lib/money";

export type TemplateVars = Record<string, string>;

export function renderTemplate(body: string, vars: TemplateVars): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => vars[key] ?? "");
}

async function deliver(to: string, subject: string, html: string): Promise<void> {
  const all = await getSettings();
  const cfg = emailSettings(all);
  if (cfg.host && cfg.fromEmail) {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    });
    await transport.sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail}>`,
      replyTo: cfg.replyTo || undefined,
      to,
      subject,
      html,
    });
    return;
  }
  // Dev fallback — never send, write to disk.
  const dir = path.join(process.cwd(), "dev-emails");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `${Date.now()}-${to.replace(/[^@\w]/g, "_")}.html`), `<h3>${subject}</h3><hr/>${html}`, "utf8");
  console.log(`[email:dev] -> ${to}: ${subject}`);
}

export async function sendTemplateEmail(
  key: string,
  to: string,
  vars: TemplateVars,
  fallback: { subject: string; body: string }
): Promise<{ ok: boolean }> {
  const tpl = await prisma.notificationTemplate.findUnique({ where: { key } });
  if (tpl && !tpl.isEnabled) return { ok: false };
  const name = await storeName();
  const all = await getSettings();
  const moneyOpts = {
    displayUnit: all["currency.displayUnit"] as string,
    rate: all["currency.displayUnitRate"] as number,
    symbol: all["currency.symbol"] as string,
    position: all["currency.symbolPosition"] as string,
    persianDigits: all["general.persianDigits"] as boolean,
  };
  const enriched = { ...vars, storeName: name, ...(vars.amount ? { amountFormatted: formatMoney(Number(vars.amount), moneyOpts) } : {}) };
  const subject = renderTemplate(tpl?.subject ?? fallback.subject, enriched);
  const body = renderTemplate(tpl?.body ?? fallback.body, enriched);
  try {
    await deliver(to, subject, wrapHtml(subject, body, name));
    return { ok: true };
  } catch (e) {
    console.error("[email] send failed", e);
    return { ok: false };
  }
}

function wrapHtml(subject: string, body: string, store: string): string {
  return `<!doctype html><html dir="rtl" lang="fa"><body style="font-family:Tahoma,Arial,sans-serif;background:#f6f8f8;padding:24px">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;padding:24px">
    <div style="text-align:center;padding-bottom:16px;border-bottom:1px solid #eee">
      <strong style="font-size:18px;color:#0c6c74">${store}</strong>
    </div>
    <div style="padding:16px 0;line-height:1.9;color:#172a2e">${body}</div>
    <div style="border-top:1px solid #eee;padding-top:12px;font-size:12px;color:#8aa">${store} — این ایمیل به‌صورت خودکار ارسال شده است.</div>
  </div></body></html>`;
}
