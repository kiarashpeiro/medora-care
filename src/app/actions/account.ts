"use server";

import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { normalizeIranMobile, isValidIranPostalCode } from "@/lib/iran";
import { revalidatePath } from "next/cache";

export async function saveAddressAction(formData: FormData) {
  const user = await getSessionUser("customer");
  if (!user) return;
  const postalCode = String(formData.get("postalCode") ?? "").trim();
  if (!isValidIranPostalCode(postalCode)) return;
  await prisma.address.create({
    data: {
      userId: user.id,
      title: String(formData.get("title") ?? "").slice(0, 100) || null,
      province: String(formData.get("province") ?? ""),
      city: String(formData.get("city") ?? ""),
      postalCode,
      address: String(formData.get("address") ?? "").slice(0, 500),
      recipientName: String(formData.get("recipientName") ?? "").slice(0, 100) || null,
      recipientPhone: normalizeIranMobile(String(formData.get("recipientPhone") ?? "")) ?? null,
    },
  });
  revalidatePath("/account/addresses");
}

export async function deleteAddressAction(formData: FormData) {
  const user = await getSessionUser("customer");
  if (!user) return;
  const id = String(formData.get("id") ?? "");
  await prisma.address.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/account/addresses");
}
