"use server";

import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { addToCart, updateCartItem } from "@/lib/cart";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function addToCartAction(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const variantId = String(formData.get("variantId") ?? "") || null;
  const quantity = Math.max(1, Number(formData.get("quantity") ?? 1));
  const user = await getSessionUser("customer");
  await addToCart(user?.id ?? null, productId, variantId, quantity);
  revalidatePath("/cart");
  redirect("/cart");
}

export async function updateCartAction(formData: FormData) {
  const itemId = String(formData.get("itemId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 1);
  const user = await getSessionUser("customer");
  await updateCartItem(user?.id ?? null, itemId, quantity);
  revalidatePath("/cart");
  revalidatePath("/checkout");
}
