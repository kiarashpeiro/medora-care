import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { buildMetadata } from "@/lib/seo";
import { decodedSlugParam } from "@/lib/slug";
import DOMPurify from "isomorphic-dompurify";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const post = await prisma.blogPost.findUnique({ where: { slug: await decodedSlugParam(params) } });
  if (!post) return {};
  return buildMetadata({ title: post.seoTitle ?? post.title, description: post.seoDescription ?? post.excerpt, path: `/blog/${post.slug}` });
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const post = await prisma.blogPost.findUnique({ where: { slug: await decodedSlugParam(params) } });
  if (!post || post.status !== "PUBLISHED" || (post.publishAt && post.publishAt > new Date())) notFound();

  const related = await prisma.blogPost.findMany({
    where: { status: "PUBLISHED", id: { not: post.id }, category: post.category ?? undefined },
    take: 3, orderBy: { publishAt: "desc" },
  });

  return (
    <article className="mx-auto max-w-3xl">
      <nav aria-label="breadcrumb" className="mb-3 text-sm text-muted">
        <Link href="/blog" className="hover:text-primary">مجله</Link> / <span className="text-foreground">{post.title}</span>
      </nav>
      <h1 className="mb-2 font-heading text-2xl font-bold">{post.title}</h1>
      <p className="mb-6 text-xs text-muted">
        {(post.publishAt ?? post.createdAt).toLocaleDateString("fa-IR")}{post.author ? ` — ${post.author}` : ""}
      </p>
      {post.coverImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.coverImage} alt={post.title} className="mb-6 w-full rounded-card object-cover" />
      )}
      <div className="leading-9 text-foreground/90"
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(post.content, { FORBID_TAGS: ["script", "iframe"] }) }} />
      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-heading text-lg font-bold">مقالات مرتبط</h2>
          <ul className="space-y-2 text-sm">
            {related.map((r) => <li key={r.id}><Link href={`/blog/${r.slug}`} className="text-primary hover:underline">{r.title}</Link></li>)}
          </ul>
        </section>
      )}
    </article>
  );
}
