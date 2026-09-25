/** Money must always be integer math — never floats. */
import { describe, it, expect } from "vitest";
import { bp, formatMoney, toPersianDigits } from "@/lib/money";

describe("money", () => {
  it("computes basis points with integer rounding", () => {
    expect(bp(100000, 1000)).toBe(10000); // 10%
    expect(bp(999, 1500)).toBe(150);
    expect(bp(1234567, 900)).toBe(111111);
  });
  it("formats Toman display from Rial minor units", () => {
    const out = formatMoney(1234567, { displayUnit: "toman", rate: 10, symbol: "تومان", position: "after", persianDigits: false });
    expect(out).toBe("123,457 تومان");
  });
  it("keeps Rial display exact", () => {
    const out = formatMoney(1234567, { displayUnit: "rial", rate: 10, symbol: "ریال", position: "after", persianDigits: false });
    expect(out).toBe("1,234,567 ریال");
  });
  it("converts to Persian digits", () => {
    expect(toPersianDigits(123)).toBe("۱۲۳");
  });
});
