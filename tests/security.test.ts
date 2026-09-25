import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword, generateOtpCode, sha256, safeEqual } from "@/lib/crypto";
import { normalizeIranMobile, isValidIranPostalCode, isValidIranNationalId } from "@/lib/iran";

describe("password hashing (Argon2id / scrypt fallback)", () => {
  it("hashes and verifies; never reversible plaintext", async () => {
    const hash = await hashPassword("Medora#Pass1");
    expect(hash).not.toContain("Medora#Pass1");
    expect(await verifyPassword("Medora#Pass1", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
  it("produces unique salts", async () => {
    const [a, b] = await Promise.all([hashPassword("Same#Pass1"), hashPassword("Same#Pass1")]);
    expect(a).not.toBe(b);
  });
});

describe("OTP codes", () => {
  it("generates cryptographically secure numeric codes", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateOtpCode(6);
      expect(code).toMatch(/^\d{6}$/);
    }
  });
  it("hashes deterministically for comparison", () => {
    expect(sha256("abc")).toBe(sha256("abc"));
    expect(sha256("abc")).not.toBe(sha256("abd"));
  });
  it("safeEqual resists timing comparison errors", () => {
    expect(safeEqual("a", "a")).toBe(true);
    expect(safeEqual("a", "b")).toBe(false);
  });
});

describe("Iranian validators", () => {
  it("normalizes mobile formats", () => {
    expect(normalizeIranMobile("0912 345 6789")).toBe("09123456789");
    expect(normalizeIranMobile("+989123456789")).toBe("09123456789");
    expect(normalizeIranMobile("00989123456789")).toBe("09123456789");
    expect(normalizeIranMobile("9123456789")).toBe("09123456789");
    expect(normalizeIranMobile("12345")).toBeNull();
  });
  it("validates postal codes", () => {
    expect(isValidIranPostalCode("1234567890")).toBe(true);
    expect(isValidIranPostalCode("1111111111")).toBe(false);
    expect(isValidIranPostalCode("12345")).toBe(false);
  });
  it("validates national IDs", () => {
    expect(isValidIranNationalId("0010866697")).toBe(false);
    expect(isValidIranNationalId("1111111111")).toBe(false);
  });
});
