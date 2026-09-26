import { redirect } from "next/navigation";

// Gift cards live inside the merged promotions section (/admin/coupons).
export default function GiftCardsRedirect() {
  redirect("/admin/coupons");
}
