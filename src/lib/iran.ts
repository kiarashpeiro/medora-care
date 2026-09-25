/** Iranian market helpers: provinces, phone validation/formatting, national ID. */
export const IRAN_PROVINCES = [
  "آذربایجان شرقی", "آذربایجان غربی", "اردبیل", "اصفهان", "البرز", "ایلام",
  "بوشهر", "تهران", "چهارمحال و بختیاری", "خراسان جنوبی", "خراسان رضوی", "خراسان شمالی",
  "خوزستان", "زنجان", "سمنان", "سیستان و بلوچستان", "فارس", "قزوین", "قم",
  "کردستان", "کرمان", "کرمانشاه", "کهگیلویه و بویراحمد", "گلستان", "گیلان",
  "لرستان", "مازندران", "مرکزی", "هرمزگان", "همدان", "یزد",
] as const;

/** Normalize Iranian mobile numbers to 09XXXXXXXXX. Accepts +98/0098/9xx forms. */
export function normalizeIranMobile(input: string): string | null {
  const d = String(input).replace(/[\s-()]/g, "").replace(/^\+98|^0098/, "0").replace(/^98(?=9\d{9}$)/, "0").replace(/^9(?=\d{9}$)/, "09");
  if (!/^09\d{9}$/.test(d)) return null;
  return d;
}

export function formatIranMobile(phone: string): string {
  const p = normalizeIranMobile(phone);
  if (!p) return phone;
  return `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}`;
}

export function isValidIranPostalCode(code: string): boolean {
  if (!/^\d{10}$/.test(code)) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;
  return true;
}

export function isValidIranNationalId(id: string): boolean {
  if (!/^\d{10}$/.test(id)) return false;
  if (/^(\d)\1{9}$/.test(id)) return false;
  const check = +id[9];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += +id[i] * (10 - i);
  const rem = sum % 11;
  return rem < 2 ? check === rem : check === 11 - rem;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
