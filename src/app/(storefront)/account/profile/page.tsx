import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { ProfileForms } from "./ProfileForms";
import { AddressBook } from "./AddressBook";
import { prisma } from "@/lib/db";

export const metadata = { title: "پروفایل" };

export default async function ProfilePage() {
  const user = await getSessionUser("customer");
  if (!user) redirect("/login");
  const s = await getSettings();
  const fields = (s["customer.fields"] ?? []) as { name: string; label: string; type: string; required: boolean; active: boolean }[];
  const extra = JSON.parse(user.extra ?? "{}");
  const values = { firstName: user.firstName ?? "", lastName: user.lastName ?? "", email: user.email ?? "", ...extra };
  const addresses = await prisma.address.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="font-heading text-2xl font-bold">پروفایل من</h1>
      <ProfileForms fields={fields.filter((f) => f.active)} values={values} phone={user.phone} />
      <AddressBook addresses={addresses} />
    </div>
  );
}
