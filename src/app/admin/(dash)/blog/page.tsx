import { prisma } from "@/lib/db";
import Link from "next/link";
import { deleteBlogPostAction } from "@/app/actions/admin-cms";

export default async function AdminBlog() {
  const posts = await prisma.blogPost.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="font-heading text-xl font-bold">مقالات ({posts.length})</h1>
        <Link href="/admin/blog/new" className="btn-primary !py-1.5 !text-sm">+ مقاله جدید</Link>
      </div>
      <div className="card divide-y divide-borderc">
        {posts.map((p) => (
          <div key={p.id} className="flex items-center gap-3 p-3 text-sm">
            <Link href={`/admin/blog/${p.id}`} className="flex-1 font-medium hover:text-primary">{p.title}</Link>
            <span className={`badge ${p.status === "PUBLISHED" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>{p.status === "PUBLISHED" ? "منتشرشده" : "پیش‌نویس"}</span>
            <span className="text-xs text-muted">{p.createdAt.toLocaleDateString("fa-IR")}</span>
            <form action={deleteBlogPostAction}>
              <input type="hidden" name="id" value={p.id} />
              <button className="text-xs text-danger hover:underline">حذف</button>
            </form>
          </div>
        ))}
        {posts.length === 0 && <p className="p-6 text-center text-muted">مقاله‌ای ثبت نشده</p>}
      </div>
    </div>
  );
}
