/**
 * Shipping abstraction. Method "rate_table" is fully admin-configurable
 * (province / weight / order-value rules). "iran_post" is a stub that activates
 * only when official API documentation + credentials are provided — we never
 * invent endpoints.
 */
import { prisma } from "@/lib/db";

export type ShippingQuoteInput = {
  province: string;
  city?: string;
  totalWeightGrams: number;
  orderValue: number; // after discounts, before shipping/tax
  shippingClass?: string;
};

export type ShippingQuote = { methodId: string; methodName: string; cost: number; freeApplied: boolean }[];

export async function quoteShipping(input: ShippingQuoteInput): Promise<ShippingQuote> {
  const methods = await prisma.shippingMethod.findMany({
    where: { isActive: true },
    include: { rates: { orderBy: { sortOrder: "asc" } } },
  });
  const quotes: ShippingQuote = [];
  for (const method of methods) {
    if (method.provider === "iran_post") {
      const quote = await iranPostQuote(method, input);
      if (quote != null) quotes.push({ methodId: method.id, methodName: method.name, cost: quote, freeApplied: false });
      continue;
    }
    // rate_table: first matching rule wins (ordered); province-specific before wildcard.
    const rules = method.rates
      .filter((r) => !r.province || r.province === input.province)
      .sort((a, b) => (b.province ? 1 : 0) - (a.province ? 1 : 0) || a.sortOrder - b.sortOrder);
    for (const rule of rules) {
      if (rule.province && rule.province !== input.province) continue;
      if (input.totalWeightGrams < rule.minWeightG) continue;
      if (rule.maxWeightG != null && input.totalWeightGrams > rule.maxWeightG) continue;
      if (input.orderValue < rule.minOrder) continue;
      if (rule.maxOrder != null && input.orderValue > rule.maxOrder) continue;
      const freeApplied = rule.freeOver != null && rule.freeOver > 0 && input.orderValue >= rule.freeOver;
      quotes.push({ methodId: method.id, methodName: method.name, cost: freeApplied ? 0 : rule.cost, freeApplied });
      break;
    }
  }
  return quotes;
}

async function iranPostQuote(method: { config: string | null; name: string }, input: ShippingQuoteInput): Promise<number | null> {
  const cfg = safeJson<{ apiUrl?: string; fallbackCost?: number; freeOver?: number }>(method.config, {});
  const hasCredentials = Boolean(process.env.IRAN_POST_USERNAME && process.env.IRAN_POST_PASSWORD && (cfg.apiUrl || process.env.IRAN_POST_API_URL));
  if (hasCredentials && cfg.apiUrl) {
    // Real integration goes here once the official API documentation is available.
    // We deliberately do NOT guess the endpoint/protocol.
    console.warn("[shipping] iran_post integration pending official API docs");
  }
  // Configurable fallback while credentials are unavailable.
  if (cfg.fallbackCost != null) return cfg.fallbackCost;
  return null;
}

export function safeJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try { return JSON.parse(s) as T; } catch { return fallback; }
}

export function totalWeightGrams(items: { weightGrams?: number | null; quantity: number; dimensions?: string | null }[]): number {
  return items.reduce((a, it) => a + (it.weightGrams ?? 500) * it.quantity, 0);
}
