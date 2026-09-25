"use server";

import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

export async function submitContactAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").slice(0, 200);
  const phone = String(formData.get("phone") ?? "").slice(0, 30);
  const message = String(formData.get("message") ?? "").slice(0, 4000);
  await prisma.auditLog.create({
    data: { actorLabel: `contact:${name}`, action: "contact.submitted", entity: "contact", after: JSON.stringify({ phone, message: message.slice(0, 200) }) },
  });
  await audit({ actorLabel: `contact:${name}`, action: "contact.submitted", entity: "contact" });
}
