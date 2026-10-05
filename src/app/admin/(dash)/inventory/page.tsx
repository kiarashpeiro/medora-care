import { redirect } from "next/navigation";

/** انبار حالا بخشی از «محصولات و انبار» است (/admin/products?tab=inventory). */
export default function AdminInventoryRedirect() {
  redirect("/admin/products?tab=inventory");
}
