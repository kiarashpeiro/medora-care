import Link from "next/link";
import { prisma } from "@/lib/db";
import { buildMetadata } from "@/lib/seo";
import { MountedBlocks } from "@/lib/cms-mounts";

export async function generateMetadata() {
  return buildMetadata({ title: "مجله" });
}

export default async function BlogPage() {
  const posts = await prisma.blogPost.findMany({
    where: { status: "PUBLISHED", OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }] },
    orderBy: { publishAt: "desc" },
  });
  return (
    <div className="mx-auto max-w-4xl">
      <MountedBlocks route="blog" position="top" />
      <h1 className="mb-6 font-heading text-2xl font-bold">مجله سلامت</h1>
      {posts.length === 0 ? (
        <p className="card p-8 text-center text-muted">هنوز مقاله‌ای منتشر نشده است.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <Link key={p.id} href={`/blog/${p.slug}`} className="card overflow-hidden hover:border-primary">
              {p.coverImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.coverImage} alt={p.title} className="h-40 w-full object-cover" loading="lazy" />
              )}
              <div className="p-4">
                <h2 className="font-medium leading-7">{p.title}</h2>
                {p.excerpt && <p className="mt-1 line-clamp-2 text-xs text-muted">{p.excerpt}</p>}
                <p className="mt-2 text-xs text-muted">{(p.publishAt ?? p.createdAt).toLocaleDateString("fa-IR")}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
      <MountedBlocks route="blog" position="bottom" />
    </div>
  );
}
