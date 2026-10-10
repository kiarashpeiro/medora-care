/**
 * Server-side cart. Cart is keyed by the customer session or an anonymous
 * cookie key. Prices/stock are NEVER trusted from the client — the cart only
 * stores product/variant/quantity; totals are computed at render and
 * re-validated at checkout.
 */
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getCartLines, type CartLine } from "@/lib/catalog";

const CART_COOKIE = "mc_cart";

export async function getCartKey(create = false): Promise<string | null> {
  const jar = await cookies();
  const existing = jar.get(CART_COOKIE)?.value;
  if (existing) return existing;
  if (!create) return null;
  const key = crypto.randomUUID();
  jar.set(CART_COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return key;
}

export async function getOrCreateCart(userId?: string | null) {
  const key = (await getCartKey(true))!;
  let cart = await prisma.cart.findUnique({ where: { key } });
  if (!cart) cart = await prisma.cart.create({ data: { key, userId: userId ?? null } });
  return cart;
}

export async function getCartLinesForUser(userId: string | null): Promise<CartLine[]> {
  const jar = await cookies();
  const key = jar.get(CART_COOKIE)?.value;
  if (!key) return [];
  const cart = await prisma.cart.findUnique({ where: { key } });
  if (!cart) return [];
  return getCartLines(cart.id);
}

export async function addToCart(userId: string | null, productId: string, variantId: string | null, quantity: number) {
  const product = await prisma.product.findFirst({ where: { id: productId, status: "PUBLISHED" }, select: { id: true } });
  if (!product) return null;
  if (variantId) {
    const variant = await prisma.productVariant.findFirst({ where: { id: variantId, productId, status: "ACTIVE" }, select: { id: true } });
    if (!variant) return null;
  }
  quantity = Number.isFinite(quantity) ? Math.floor(quantity) : 1;
  const cart = await getOrCreateCart(userId);
  // null = base product (no variation). variantId is a real FK to ProductVariant,
  // so "" would violate the constraint; dedupe with findFirst (NULLs aren't unique).
  const vid = variantId ?? null;
  const existing = await prisma.cartItem.findFirst({
    where: { cartId: cart.id, productId, variantId: vid },
  });
  if (existing) {
    await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: Math.min(99, existing.quantity + quantity) } });
  } else {
    await prisma.cartItem.create({ data: { cartId: cart.id, productId, variantId: vid, quantity: Math.max(1, Math.min(99, quantity)) } });
  }
  return cart.id;
}

export async function updateCartItem(userId: string | null, itemId: string, quantity: number) {
  const cart = await getOrCreateCart(userId);
  const item = await prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
  if (!item) return;
  if (quantity <= 0) await prisma.cartItem.delete({ where: { id: item.id } });
  else await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: Math.min(99, quantity) } });
}

export async function clearCart(userId: string | null): Promise<void> {
  const jar = await cookies();
  const key = jar.get(CART_COOKIE)?.value;
  if (!key) return;
  const cart = await prisma.cart.findUnique({ where: { key } });
  if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
}
