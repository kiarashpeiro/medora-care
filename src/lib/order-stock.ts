/**
 * Order ↔ inventory state machine. An order's stock is in exactly one state:
 *   RESERVED — held for the order (inventory.reserved includes it)
 *   SOLD     — shipped out of stock (inventory.quantity already reduced)
 *   RELEASED — given back (cancelled/refunded)
 * The state is derived from the order's own inventory movements, so every
 * status change (gateway payment, admin update, cancel, expiry) moves stock
 * exactly once and never touches other customers' reservations.
 */
import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;
export type StockState = "RESERVED" | "SOLD" | "RELEASED";

export const SOLD_STATUSES = new Set(["PAID", "PROCESSING", "PACKED", "SHIPPED", "DELIVERED"]);
export const RELEASED_STATUSES = new Set(["CANCELLED", "REFUNDED"]);

export function stockStateForStatus(status: string): StockState {
  if (SOLD_STATUSES.has(status)) return "SOLD";
  if (RELEASED_STATUSES.has(status)) return "RELEASED";
  return "RESERVED";
}

const STATE_REASONS = ["ORDER_RESERVE", "ORDER_SOLD", "ORDER_RELEASE", "ORDER_RESTOCK"];

/** Current stock state of an order. Orders start RESERVED (checkout reserves
 *  before the order row exists, so that first movement carries no orderId). */
export async function orderStockState(tx: Tx, orderId: string): Promise<StockState> {
  const last = await tx.inventoryMovement.findFirst({
    where: { orderId, reason: { in: STATE_REASONS } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  if (!last) return "RESERVED";
  if (last.reason === "ORDER_SOLD") return "SOLD";
  if (last.reason === "ORDER_RESERVE") return "RESERVED";
  return "RELEASED";
}

type Item = { productId: string | null; variantId: string | null; quantity: number; name: string };

export class InsufficientStockError extends Error {
  constructor(public itemName: string) { super(`insufficient stock: ${itemName}`); }
}

async function invFor(tx: Tx, item: Item) {
  return tx.inventoryItem.findFirst({ where: { productId: item.productId ?? "", variantId: item.variantId ?? "" } });
}

/** Move an order's stock to `target`. No-op when already there. Throws
 *  InsufficientStockError when stock that was given back is no longer free. */
export async function moveOrderStock(tx: Tx, order: { id: string; items: Item[] }, target: StockState): Promise<void> {
  const current = await orderStockState(tx, order.id);
  if (current === target) return;

  for (const item of order.items) {
    const inv = await invFor(tx, item);
    if (!inv) continue; // product deleted / untracked — nothing to move
    const q = item.quantity;
    const free = inv.quantity - inv.reserved;

    if (current === "RESERVED" && target === "SOLD") {
      await tx.inventoryItem.update({
        where: { id: inv.id },
        data: { reserved: Math.max(0, inv.reserved - q), quantity: { decrement: q } },
      });
      await tx.inventoryMovement.create({ data: { inventoryId: inv.id, delta: -q, reason: "ORDER_SOLD", orderId: order.id } });
    } else if (current === "RESERVED" && target === "RELEASED") {
      await tx.inventoryItem.update({ where: { id: inv.id }, data: { reserved: Math.max(0, inv.reserved - q) } });
      await tx.inventoryMovement.create({ data: { inventoryId: inv.id, delta: 0, reason: "ORDER_RELEASE", orderId: order.id, note: "reservation released" } });
    } else if (current === "SOLD" && target === "RELEASED") {
      await tx.inventoryItem.update({ where: { id: inv.id }, data: { quantity: { increment: q } } });
      await tx.inventoryMovement.create({ data: { inventoryId: inv.id, delta: q, reason: "ORDER_RESTOCK", orderId: order.id, note: "returned to stock" } });
    } else if (current === "SOLD" && target === "RESERVED") {
      await tx.inventoryItem.update({ where: { id: inv.id }, data: { quantity: { increment: q }, reserved: { increment: q } } });
      await tx.inventoryMovement.create({ data: { inventoryId: inv.id, delta: q, reason: "ORDER_RESERVE", orderId: order.id, note: "sale reverted to reservation" } });
    } else if (current === "RELEASED" && target === "RESERVED") {
      if (free < q) throw new InsufficientStockError(item.name);
      await tx.inventoryItem.update({ where: { id: inv.id }, data: { reserved: { increment: q } } });
      await tx.inventoryMovement.create({ data: { inventoryId: inv.id, delta: 0, reason: "ORDER_RESERVE", orderId: order.id, note: "re-reserved" } });
    } else if (current === "RELEASED" && target === "SOLD") {
      if (free < q) throw new InsufficientStockError(item.name);
      await tx.inventoryItem.update({ where: { id: inv.id }, data: { quantity: { decrement: q } } });
      await tx.inventoryMovement.create({ data: { inventoryId: inv.id, delta: -q, reason: "ORDER_SOLD", orderId: order.id } });
    }
  }
}
