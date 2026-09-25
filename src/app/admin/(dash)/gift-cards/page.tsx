import { redirect } from "next/navigation";

// Gift cards are managed together with coupons on the promotions page.
export default function GiftCardsRedirect() {
  redirect("/admin/coupons");
}
