/** Race-condition & idempotency tests against a temporary SQLite database. */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execSync } from "child_process";
import path from "path";
import fs from "fs";

// Point Prisma at a scratch database before importing the client.
const scratch = path.join(__dirname, "scratch.db");
process.env.DATABASE_URL = `file:${scratch.replace(/\\/g, "/")}`;

beforeAll(() => {
  execSync(`npx prisma db push --skip-generate`, { cwd: path.join(__dirname, ".."), env: process.env, stdio: "ignore" });
});

describe("inventory race conditions & payment idempotency", () => {
  it("atomic guarded decrement prevents overselling", async () => {
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient();
    try {
      const product = await db.product.create({
        data: { slug: `race-${Date.now()}`, name: "race", price: 1000, inventory: { create: { variantId: "", quantity: 1 } } },
        include: { inventory: true },
      });
      const inv = product.inventory[0];

      // Two concurrent checkout attempts for the single available unit:
      const attempt = () => db.inventoryItem.updateMany({
        where: { id: inv.id, quantity: { gte: 1 }, reserved: { lte: 0 } },
        data: { reserved: { increment: 1 } },
      });
      const [a, b] = await Promise.all([attempt(), attempt()]);
      const successes = [a, b].filter((r) => r.count === 1).length;
      expect(successes).toBe(1); // exactly one reservation wins

      const after = await db.inventoryItem.findUnique({ where: { id: inv.id } });
      expect(after!.reserved).toBe(1);
    } finally {
      await db.$disconnect();
    }
  });

  it("payment attempt authority is unique (no duplicate settlement rows)", async () => {
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient();
    try {
      const order = await db.order.create({
        data: { number: `T-${Date.now()}`, status: "PENDING_PAYMENT", subtotal: 100, total: 100, shippingAddress: "{}", customerName: "t", customerPhone: "09120000000" },
      });
      const authority = `auth-${Date.now()}`;
      await db.paymentAttempt.create({ data: { orderId: order.id, provider: "sandbox", amount: 100, authority, status: "REDIRECTED" } });
      await expect(
        db.paymentAttempt.create({ data: { orderId: order.id, provider: "sandbox", amount: 100, authority, status: "REDIRECTED" } })
      ).rejects.toThrow();
      expect(order.id).toBeTruthy();
    } finally {
      await db.$disconnect();
    }
  });
});

afterAll(() => {
  fs.rmSync(scratch, { force: true });
});
