import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { saveBlogPostAction } from "@/app/actions/admin-cms";
import Link from "next/link";
import { safeJson } from "@/lib/shipping";

export default async function BlogEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isNew = id === "new";
  const post = isNew ? null : await prisma.blogPost.findUnique({ where: { id } });
  if (!isNew && !post) notFound();
  const tags = safeJson<string[]>(post?.tags, []).join("، ");

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/admin/blog" className="text-sm text-muted hover:text-primary">← مقالات</Link>
        <h1 className="font-heading text-xl font-bold">{isNew ? "مقاله جدید" : post!.title}</h1>
      </div>
      <form action={saveBlogPostAction} className="card space-y-3 p-5 text-sm">
        {post && <input type="hidden" name="id" value={post.id} />}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">عنوان *</label><input name="title" required defaultValue={post?.title} className="input" /></div>
          <div><label className="label">نامک</label><input name="slug" defaultValue={post?.slug} className="input" dir="ltr" /></div>
          <div><label className="label">نویسنده</label><input name="author" defaultValue={post?.author ?? ""} className="input" /></div>
          <div><label className="label">دسته</label><input name="category" defaultValue={post?.category ?? ""} className="input" /></div>
          <div><label className="label">تصویر شاخص</label><input name="coverImage" defaultValue={post?.coverImage ?? ""} className="input" dir="ltr" /></div>
          <div><label className="label">برچسب‌ها (با «،»)</label><input name="tags" defaultValue={tags} className="input" /></div>
          <div><label className="label">وضعیت</label>
            <select name="status" defaultValue={post?.status ?? "DRAFT"} className="input">
              <option value="DRAFT">پیش‌نویس</option><option value="PUBLISHED">منتشر شود</option>
            </select>
          </div>
          <div><label className="label">زمان انتشار (زمان‌بندی)</label><input name="publishAt" type="datetime-local" defaultValue={post?.publishAt?.toISOString().slice(0, 16)} className="input" dir="ltr" /></div>
        </div>
        <div><label className="label">خلاصه</label><textarea name="excerpt" rows={2} defaultValue={post?.excerpt ?? ""} className="input" /></div>
        <div><label className="label">محتوا (HTML)</label><textarea name="content" rows={12} required defaultValue={post?.content ?? ""} className="input font-mono !text-xs" dir="ltr" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">عنوان سئو</label><input name="seoTitle" defaultValue={post?.seoTitle ?? ""} className="input" /></div>
          <div><label className="label">توضیح سئو</label><input name="seoDescription" defaultValue={post?.seoDescription ?? ""} className="input" /></div>
        </div>
        <button className="btn-primary">ذخیره مقاله</button>
      </form>
    </div>
  );
}
