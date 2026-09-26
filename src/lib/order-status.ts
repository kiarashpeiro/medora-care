/** Configurable order statuses (admin-extensible via settings later). */
export const DEFAULT_ORDER_STATUSES = [
  { key: "AWAITING_CONTACT", label: "در انتظار تماس فروشنده", color: "warning" },
  { key: "PENDING_PAYMENT", label: "در انتظار پرداخت", color: "warning" },
  { key: "PAYMENT_FAILED", label: "پرداخت ناموفق", color: "danger" },
  { key: "PAID", label: "پرداخت شده", color: "info" },
  { key: "PROCESSING", label: "در حال پردازش", color: "info" },
  { key: "PACKED", label: "بسته‌بندی شده", color: "info" },
  { key: "SHIPPED", label: "ارسال شده", color: "primary" },
  { key: "DELIVERED", label: "تحویل شده", color: "success" },
  { key: "CANCELLED", label: "لغو شده", color: "muted" },
  { key: "REFUNDED", label: "بازپرداخت شده", color: "muted" },
] as const;

export function orderStatusLabel(key: string): string {
  return DEFAULT_ORDER_STATUSES.find((s) => s.key === key)?.label ?? key;
}

export function generateOrderNumber(seq: number): string {
  // Jalali year is cosmetic only; the sequence is DB-unique.
  const now = new Date();
  const jy = now.getFullYear() - 621;
  return `MC-${jy}-${String(seq).padStart(6, "0")}`;
}
