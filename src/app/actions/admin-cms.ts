"use server";

/** Admin CMS actions: pages (draft/publish/versions), menus, banners, blog. */
import { prisma } from "@/lib/db";
import { requireAdmin, clientIpFromHeaders } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isValidMountRoute } from "@/lib/cms-mounts";

async function act() {
  const admin = await requireAdmin();
  const h = await headers();
  return { admin, ip: clientIpFromHeaders(h), ua: h.get("user-agent") ?? undefined };
}

export async function createPageAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;
  const slug = String(formData.get("slug") ?? "").trim().replace(/\s+/g, "-").toLowerCase() || `page-${Date.now()}`;
  const page = await prisma.cmsPage.create({ data: { title, slug, draftBlocks: "[]", status: "DRAFT" } });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "page.created", entity: "page", entityId: page.id, ip, userAgent: ua });
  redirect(`/admin/pages/${page.id}`);
}

export async function deletePageAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  const page = await prisma.cmsPage.findUnique({ where: { id } });
  if (!page || page.isSystem) return;
  await prisma.cmsPage.delete({ where: { id } });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "page.deleted", entity: "page", entityId: id, ip, userAgent: ua });
  revalidatePath("/admin/pages");
}

/** Save draft + automatic version snapshot; production content stays untouched.
 *  snapshot=false is for the builder's debounced autosave (no version spam). */
export async function saveDraftAction(blocksJson: string, pageId: string, note?: string, snapshot = true) {
  const { admin, ip, ua } = await act();
  const page = await prisma.cmsPage.findUnique({ where: { id: pageId } });
  if (!page) return { ok: false };
  if (snapshot) {
    await prisma.$transaction([
      prisma.cmsPage.update({ where: { id: pageId }, data: { draftBlocks: blocksJson } }),
      prisma.pageVersion.create({ data: { pageId, title: page.title, blocks: blocksJson, note: note ?? null } }),
    ]);
    await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "page.draft_saved", entity: "page", entityId: pageId, ip, userAgent: ua });
  } else {
    await prisma.cmsPage.update({ where: { id: pageId }, data: { draftBlocks: blocksJson } });
  }
  return { ok: true };
}

export async function publishPageAction(pageId: string) {
  const { admin, ip, ua } = await act();
  const page = await prisma.cmsPage.findUnique({ where: { id: pageId } });
  if (!page) return { ok: false };
  await prisma.cmsPage.update({
    where: { id: pageId },
    data: { publishedBlocks: page.draftBlocks, status: "PUBLISHED" },
  });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "page.published", entity: "page", entityId: pageId, ip, userAgent: ua });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function discardDraftAction(pageId: string) {
  const { admin, ip, ua } = await act();
  const page = await prisma.cmsPage.findUnique({ where: { id: pageId } });
  if (!page || !page.publishedBlocks) return { ok: false };
  await prisma.cmsPage.update({ where: { id: pageId }, data: { draftBlocks: page.publishedBlocks } });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "page.draft_discarded", entity: "page", entityId: pageId, ip, userAgent: ua });
  return { ok: true };
}

export async function restoreVersionAction(pageId: string, versionId: string) {
  const { admin, ip, ua } = await act();
  const version = await prisma.pageVersion.findUnique({ where: { id: versionId } });
  if (!version || version.pageId !== pageId) return { ok: false };
  await prisma.cmsPage.update({ where: { id: pageId }, data: { draftBlocks: version.blocks } });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "page.version_restored", entity: "page", entityId: pageId, after: { versionId }, ip, userAgent: ua });
  return { ok: true };
}

export async function updatePageMetaAction(formData: FormData) {
  await act();
  const id = String(formData.get("id") ?? "");
  // Mount: where the page shows up. "" + standalone = normal /p/[slug] page;
  // otherwise a fixed route (whitelist) with blocks above/below its content.
  const mountRoute = String(formData.get("mountRoute") ?? "");
  const mountPosition = mountRoute && isValidMountRoute(mountRoute)
    ? (["top", "bottom"].includes(String(formData.get("mountPosition"))) ? String(formData.get("mountPosition")) : "top")
    : "standalone";
  await prisma.cmsPage.update({
    where: { id },
    data: {
      title: String(formData.get("title") ?? "").trim() || undefined,
      seoTitle: String(formData.get("seoTitle") ?? "") || null,
      seoDescription: String(formData.get("seoDescription") ?? "") || null,
      mountRoute: mountRoute && isValidMountRoute(mountRoute) ? mountRoute : "",
      mountPosition,
    },
  });
  revalidatePath("/", "layout");
  revalidatePath(`/admin/pages/${id}`);
}

// ── Menus ────────────────────────────────────────────────────────────────────

export async function saveMenuItemAction(formData: FormData) {
  await act();
  const id = String(formData.get("id") ?? "");
  const menuKey = String(formData.get("menuKey") ?? "");
  const menu = await prisma.menu.findUnique({ where: { key: menuKey } });
  if (!menu) return;
  const data = {
    menuId: menu.id,
    label: String(formData.get("label") ?? "").trim(),
    href: String(formData.get("href") ?? "/").trim(),
    parentId: String(formData.get("parentId") ?? "") || null,
    sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
    isHidden: formData.get("isHidden") === "on",
  };
  if (!data.label) return;
  if (id) await prisma.menuItem.update({ where: { id }, data });
  else await prisma.menuItem.create({ data });
  revalidatePath("/admin/menus");
  revalidatePath("/", "layout");
}

export async function deleteMenuItemAction(formData: FormData) {
  await act();
  await prisma.menuItem.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/menus");
  revalidatePath("/", "layout");
}

// ── Banners ──────────────────────────────────────────────────────────────────

export async function saveBannerAction(formData: FormData) {
  await act();
  const id = String(formData.get("id") ?? "");
  const dat = (s: string) => (s ? new Date(s) : null);
  const data = {
    title: String(formData.get("title") ?? "").trim(),
    subtitle: String(formData.get("subtitle") ?? "") || null,
    image: String(formData.get("image") ?? "") || null,
    link: String(formData.get("link") ?? "") || null,
    buttonLabel: String(formData.get("buttonLabel") ?? "") || null,
    placement: String(formData.get("placement") ?? "home_hero"),
    device: String(formData.get("device") ?? "all"),
    startsAt: dat(String(formData.get("startsAt") ?? "")),
    endsAt: dat(String(formData.get("endsAt") ?? "")),
    sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
    isActive: formData.get("isActive") !== null ? formData.get("isActive") === "on" : true,
  };
  if (!data.title) return;
  if (id) await prisma.banner.update({ where: { id }, data });
  else await prisma.banner.create({ data });
  revalidatePath("/admin/banners");
  revalidatePath("/", "layout");
}

export async function deleteBannerAction(formData: FormData) {
  await act();
  await prisma.banner.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/banners");
}

// ── Blog ─────────────────────────────────────────────────────────────────────

export async function saveBlogPostAction(formData: FormData) {
  const { admin, ip, ua } = await act();
  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;
  const publishAtRaw = String(formData.get("publishAt") ?? "");
  const data = {
    title,
    slug: String(formData.get("slug") ?? "").trim().replace(/\s+/g, "-").toLowerCase() || title.replace(/\s+/g, "-").toLowerCase(),
    excerpt: String(formData.get("excerpt") ?? "") || null,
    content: String(formData.get("content") ?? ""),
    coverImage: String(formData.get("coverImage") ?? "") || null,
    author: String(formData.get("author") ?? "") || null,
    category: String(formData.get("category") ?? "") || null,
    tags: JSON.stringify(String(formData.get("tags") ?? "").split("،").map((t) => t.trim()).filter(Boolean)),
    status: String(formData.get("status") ?? "DRAFT"),
    publishAt: publishAtRaw ? new Date(publishAtRaw) : null,
    seoTitle: String(formData.get("seoTitle") ?? "") || null,
    seoDescription: String(formData.get("seoDescription") ?? "") || null,
  };
  const post = id ? await prisma.blogPost.update({ where: { id }, data }) : await prisma.blogPost.create({ data });
  await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: id ? "blog.modified" : "blog.published", entity: "blog", entityId: post.id, ip, userAgent: ua });
  revalidatePath("/admin/blog");
  revalidatePath("/blog");
  redirect(`/admin/blog/${post.id}`);
}

export async function deleteBlogPostAction(formData: FormData) {
  await act();
  await prisma.blogPost.delete({ where: { id: String(formData.get("id") ?? "") } });
  revalidatePath("/admin/blog");
}

// ── Notification templates ───────────────────────────────────────────────────

export async function saveTemplateAction(formData: FormData) {
  await act();
  const key = String(formData.get("key") ?? "");
  await prisma.notificationTemplate.upsert({
    where: { key },
    create: { key, subject: String(formData.get("subject") ?? ""), body: String(formData.get("body") ?? ""), isEnabled: formData.get("isEnabled") === "on" },
    update: { subject: String(formData.get("subject") ?? ""), body: String(formData.get("body") ?? ""), isEnabled: formData.get("isEnabled") === "on" },
  });
  revalidatePath("/admin/notifications");
}
