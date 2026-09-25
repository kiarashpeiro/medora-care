/**
 * Money abstraction. All amounts are integers in the store's minor unit
 * (default: Rial). Display conversion (Toman etc.) happens only at the edge.
 * NEVER do float arithmetic on money.
 */
export function toMinor(amount: number, rate = 1): number {
  return Math.round(amount * rate);
}

/** Format minor units for display according to store settings. */
export function formatMoney(
  minor: number,
  opts: { displayUnit?: string; rate?: number; symbol?: string; position?: string; persianDigits?: boolean } = {}
): string {
  const { displayUnit = "toman", rate = 10, symbol = "تومان", position = "after", persianDigits = true } = opts;
  let value = displayUnit === "toman" ? Math.round(minor / (rate || 1)) : minor;
  const grouped = value.toLocaleString("en-US");
  const shown = persianDigits ? toPersianDigits(grouped) : grouped;
  return position === "before" ? `${symbol} ${shown}` : `${shown} ${symbol}`;
}

export function toPersianDigits(s: string | number): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(s).replace(/\d/g, (d) => fa[+d]);
}

/** Sum a list of amounts safely (integers only). */
export function sumAmounts(...amounts: number[]): number {
  return amounts.reduce((acc, n) => acc + Math.round(n), 0);
}

/** Percentage of an amount in basis points, rounded half-up. 1000bp = 10%. */
export function bp(amount: number, basisPoints: number): number {
  return Math.round((amount * basisPoints) / 10000);
}
