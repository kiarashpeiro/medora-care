/** Audit logging — append-only record of administrative & security events. */
import { prisma } from "@/lib/db";

export type AuditInput = {
  actorId?: string | null;
  actorLabel: string;
  action: string; // e.g. "product.created", "settings.changed", "login.failed"
  entity?: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
};

export async function audit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorLabel: input.actorLabel,
        action: input.action,
        entity: input.entity ?? null,
        entityId: input.entityId ?? null,
        before: input.before === undefined ? null : JSON.stringify(redact(input.before)),
        after: input.after === undefined ? null : JSON.stringify(redact(input.after)),
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  } catch (err) {
    // Audit must never crash the request; log server-side only.
    console.error("[audit] failed to write entry", err);
  }
}

const SECRET_KEYS = /password|secret|token|apikey|api_key|otp|pass\b/i;
function redact(obj: unknown): unknown {
  if (obj === null || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(redact);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    out[k] = SECRET_KEYS.test(k) ? "[REDACTED]" : redact(v);
  }
  return out;
}
