/**
 * Visual page-builder block system. Blocks are data (JSON), rendered by
 * React components. Admin drag/drop/move/hide/edit operates on this JSON.
 * Custom HTML is sanitized on render (no script execution).
 */
export type BlockStyle = {
  bgColor?: string;
  textColor?: string;
  paddingY?: number;
  hidden?: boolean;
  hiddenMobile?: boolean;
  hiddenDesktop?: boolean;
};

export type Block =
  | { id: string; type: "hero"; style?: BlockStyle; props: { title: string; subtitle?: string; image?: string; ctaLabel?: string; ctaHref?: string; align?: "start" | "center" | "end" } }
  | { id: string; type: "heading"; style?: BlockStyle; props: { text: string; level?: 1 | 2 | 3; align?: "start" | "center" | "end" } }
  | { id: string; type: "text"; style?: BlockStyle; props: { html: string } }
  | { id: string; type: "image"; style?: BlockStyle; props: { src: string; alt?: string; href?: string; rounded?: boolean; maxWidth?: number } }
  | { id: string; type: "video"; style?: BlockStyle; props: { src: string; poster?: string } }
  | { id: string; type: "button"; style?: BlockStyle; props: { label: string; href: string; variant?: "solid" | "outline" } }
  | { id: string; type: "productGrid"; style?: BlockStyle; props: { title?: string; source: "featured" | "newest" | "popular" | "manual"; limit: number; categorySlug?: string; productIds?: string[] } }
  | { id: string; type: "productCarousel"; style?: BlockStyle; props: { title?: string; source: "featured" | "newest" | "manual"; limit: number } }
  | { id: string; type: "categoryGrid"; style?: BlockStyle; props: { title?: string; limit: number; parentSlug?: string } }
  | { id: string; type: "banner"; style?: BlockStyle; props: { bannerId?: string; title?: string; subtitle?: string; image?: string; href?: string; buttonLabel?: string } }
  | { id: string; type: "iconText"; style?: BlockStyle; props: { items: { icon: string; title: string; text?: string }[]; columns?: 2 | 3 | 4 } }
  | { id: string; type: "faq"; style?: BlockStyle; props: { items: { q: string; a: string }[]; title?: string } }
  | { id: string; type: "blogList"; style?: BlockStyle; props: { title?: string; limit: number; category?: string } }
  | { id: string; type: "contactSection"; style?: BlockStyle; props: { title?: string; showForm?: boolean } }
  | { id: string; type: "newsletter"; style?: BlockStyle; props: { title?: string; text?: string } }
  | { id: string; type: "html"; style?: BlockStyle; props: { html: string } } // sanitized on render
  | { id: string; type: "spacer"; style?: BlockStyle; props: { height: number } }
  | { id: string; type: "divider"; style?: BlockStyle; props: {} }
  | { id: string; type: "columns"; style?: BlockStyle; props: { ratio?: "1-1" | "1-2" | "2-1" | "1-1-1"; blocks: Block[] } }
  | { id: string; type: "container"; style?: BlockStyle; props: { blocks: Block[] } };

export const BLOCK_TYPES: { type: Block["type"]; label: string; category: string }[] = [
  { type: "hero", label: "هیرو / بنر اصلی", category: "بخش‌ها" },
  { type: "productGrid", label: "شبکه محصولات", category: "فروشگاه" },
  { type: "productCarousel", label: "کاروسل محصولات", category: "فروشگاه" },
  { type: "categoryGrid", label: "شبکه دسته‌بندی‌ها", category: "فروشگاه" },
  { type: "banner", label: "بنر تبلیغاتی", category: "بخش‌ها" },
  { type: "heading", label: "تیتر", category: "محتوا" },
  { type: "text", label: "متن", category: "محتوا" },
  { type: "image", label: "تصویر", category: "محتوا" },
  { type: "video", label: "ویدیو", category: "محتوا" },
  { type: "button", label: "دکمه", category: "محتوا" },
  { type: "iconText", label: "آیکن + متن (ویژگی‌ها)", category: "بخش‌ها" },
  { type: "faq", label: "سوالات متداول", category: "بخش‌ها" },
  { type: "blogList", label: "لیست مقالات", category: "فروشگاه" },
  { type: "contactSection", label: "بخش تماس", category: "بخش‌ها" },
  { type: "newsletter", label: "خبرنامه", category: "بخش‌ها" },
  { type: "html", label: "HTML سفارشی (ایمن‌سازی‌شده)", category: "پیشرفته" },
  { type: "spacer", label: "فاصله", category: "چیدمان" },
  { type: "divider", label: "جداکننده", category: "چیدمان" },
  { type: "columns", label: "ستون‌ها", category: "چیدمان" },
  { type: "container", label: "کانتینر", category: "چیدمان" },
];

export function newBlock(type: Block["type"]): Block {
  const id = `b_${Math.random().toString(36).slice(2, 10)}`;
  switch (type) {
    case "hero": return { id, type, props: { title: "عنوان هیرو", subtitle: "زیرعنوان", ctaLabel: "مشاهده محصولات", ctaHref: "/shop", align: "center" } };
    case "heading": return { id, type, props: { text: "تیتر بخش", level: 2 } };
    case "text": return { id, type, props: { html: "<p>متن خود را اینجا بنویسید.</p>" } };
    case "image": return { id, type, props: { src: "/placeholder.svg", alt: "" } };
    case "video": return { id, type, props: { src: "" } };
    case "button": return { id, type, props: { label: "دکمه", href: "/", variant: "solid" } };
    case "productGrid": return { id, type, props: { title: "محصولات", source: "featured", limit: 8 } };
    case "productCarousel": return { id, type, props: { title: "محصولات", source: "newest", limit: 8 } };
    case "categoryGrid": return { id, type, props: { title: "دسته‌بندی‌ها", limit: 8 } };
    case "banner": return { id, type, props: { title: "بنر تبلیغاتی" } };
    case "iconText": return { id, type, props: { items: [{ icon: "✓", title: "ویژگی" }], columns: 4 } };
    case "faq": return { id, type, props: { title: "سوالات متداول", items: [{ q: "سوال؟", a: "پاسخ." }] } };
    case "blogList": return { id, type, props: { title: "آخرین مقالات", limit: 3 } };
    case "contactSection": return { id, type, props: { title: "تماس با ما", showForm: true } };
    case "newsletter": return { id, type, props: { title: "خبرنامه", text: "از تخفیف‌ها باخبر شوید" } };
    case "html": return { id, type, props: { html: "<div>HTML سفارشی</div>" } };
    case "spacer": return { id, type, props: { height: 40 } };
    case "divider": return { id, type, props: {} };
    case "columns": return { id, type, props: { ratio: "1-1-1", blocks: [] } };
    case "container": return { id, type, props: { blocks: [] } };
  }
}

export function mapBlocks(blocks: Block[], fn: (b: Block) => Block): Block[] {
  return blocks.map((b) => {
    const mapped = fn(b);
    if (mapped.type === "columns" || mapped.type === "container") {
      return { ...mapped, props: { ...mapped.props, blocks: mapBlocks(mapped.props.blocks, fn) } };
    }
    return mapped;
  });
}

export function removeBlock(blocks: Block[], id: string): Block[] {
  return blocks
    .filter((b) => b.id !== id)
    .map((b) =>
      b.type === "columns" || b.type === "container"
        ? { ...b, props: { ...b.props, blocks: removeBlock(b.props.blocks, id) } }
        : b
    );
}

export function findBlock(blocks: Block[], id: string): Block | null {
  for (const b of blocks) {
    if (b.id === id) return b;
    if (b.type === "columns" || b.type === "container") {
      const found = findBlock(b.props.blocks, id);
      if (found) return found;
    }
  }
  return null;
}

export function replaceBlock(blocks: Block[], id: string, next: Block): Block[] {
  return blocks.map((b) => {
    if (b.id === id) return next;
    if (b.type === "columns" || b.type === "container") {
      return { ...b, props: { ...b.props, blocks: replaceBlock(b.props.blocks, id, next) } };
    }
    return b;
  });
}

export function moveBlock(blocks: Block[], id: string, dir: -1 | 1): Block[] {
  const idx = blocks.findIndex((b) => b.id === id);
  if (idx === -1) return blocks;
  const to = idx + dir;
  if (to < 0 || to >= blocks.length) return blocks;
  const copy = [...blocks];
  [copy[idx], copy[to]] = [copy[to], copy[idx]];
  return copy;
}

export function duplicateBlock(blocks: Block[], id: string): Block[] {
  const out: Block[] = [];
  for (const b of blocks) {
    out.push(b);
    if (b.id === id) {
      const clone = JSON.parse(JSON.stringify(b));
      reassignIds(clone as Block);
      out.push(clone as Block);
    }
  }
  return out;
}

function reassignIds(b: Block) {
  b.id = `b_${Math.random().toString(36).slice(2, 10)}`;
  if (b.type === "columns" || b.type === "container") b.props.blocks.forEach(reassignIds);
}

export function countBlocks(blocks: Block[]): number {
  return blocks.reduce((a, b) => a + 1 + (b.type === "columns" || b.type === "container" ? countBlocks(b.props.blocks) : 0), 0);
}
