/**
 * Transactional email. SMTP is admin-configurable (settings + env fallback).
 * Templates live in the NotificationTemplate table and are admin-editable as
 * PLAIN TEXT ({{variables}} supported). If SMTP isn't configured, emails (and
 * any attachments) are written to ./dev-emails instead of being sent.
 */
import { promises as fs } from "fs";
import path from "path";
import dns from "dns";
import { prisma } from "@/lib/db";
import { emailSettings, getSettings, storeName } from "@/lib/settings";
import { formatMoney } from "@/lib/money";

// Some hosts have broken IPv6 routes to mail providers — prefer IPv4 for all
// outbound connections in this process (local SQLite/API calls unaffected).
dns.setDefaultResultOrder("ipv4first");

export type TemplateVars = Record<string, string>;

export type MailAttachment = { filename: string; content: Buffer; contentType?: string };

export function renderTemplate(body: string, vars: TemplateVars): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => vars[key] ?? "");
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Minimal RTL wrapper so Persian plain-text emails display correctly in Gmail. */
function rtlWrap(text: string, highlight?: string): string {
  let body = escapeHtml(text);
  if (highlight) {
    const bold = `<b dir="ltr" style="font-size:26px;letter-spacing:8px;color:#0c6c74">${escapeHtml(highlight)}</b>`;
    body = body.replace(escapeHtml(highlight), bold);
  }
  return (
    `<!doctype html><html dir="rtl" lang="fa"><body style="margin:0;padding:24px;background:#f6f8f8">` +
    `<div dir="rtl" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:24px;` +
    `font-family:Tahoma,Vazirmatn,Arial,sans-serif;font-size:14px;line-height:2;color:#172a2e;white-space:pre-wrap">` +
    `${body}</div></body></html>`
  );
}

async function deliver(to: string, subject: string, text: string, attachments?: MailAttachment[], highlight?: string): Promise<void> {
  const all = await getSettings();
  const cfg = emailSettings(all);
  if (cfg.host && cfg.fromEmail) {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
      connectionTimeout: 60_000,
      greetingTimeout: 30_000,
      socketTimeout: 90_000,
      tls: { rejectUnauthorized: true },
    });
    await transport.sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail}>`,
      replyTo: cfg.replyTo || undefined,
      to,
      subject,
      text,
      html: rtlWrap(text, highlight),
      attachments: attachments?.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })),
    });
    return;
  }
  // Dev fallback — never send, write to disk (body + each attachment).
  const dir = path.join(process.cwd(), "dev-emails");
  await fs.mkdir(dir, { recursive: true });
  const stamp = Date.now();
  await fs.writeFile(path.join(dir, `${stamp}-${to.replace(/[^@\w]/g, "_")}.txt`), `${subject}\n\n${text}`, "utf8");
  for (const a of attachments ?? []) {
    await fs.writeFile(path.join(dir, `${stamp}-${a.filename}`), a.content);
  }
  console.log(`[email:dev] -> ${to}: ${subject} (${attachments?.length ?? 0} attachment(s))`);
}

export async function sendTemplateEmail(
  key: string,
  to: string,
  vars: TemplateVars,
  fallback: { subject: string; body: string },
  attachments?: MailAttachment[],
  highlight?: string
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
    await deliver(to, subject, body, attachments, highlight);
    return { ok: true };
  } catch (e) {
    console.error("[email] send failed", e);
    return { ok: false };
  }
}

/** Plain-text email without a stored template (used for reports etc.). */
export async function sendPlainEmail(
  to: string,
  subject: string,
  text: string,
  attachments?: MailAttachment[]
): Promise<{ ok: boolean }> {
  try {
    await deliver(to, subject, text, attachments);
    return { ok: true };
  } catch (e) {
    console.error("[email] send failed", e);
    return { ok: false };
  }
}
