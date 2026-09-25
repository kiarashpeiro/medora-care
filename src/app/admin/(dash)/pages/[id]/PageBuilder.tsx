"use client";

/**
 * Visual drag-and-drop page builder. Blocks are edited as JSON via typed forms,
 * reordered with drag & drop (HTML5 DnD) and up/down buttons, duplicated,
 * removed, hidden. A debounced autosave pushes edits to the server (~1.2s after
 * the last change, no version snapshot) and reloads the live-preview iframe, so
 * the admin sees changes rendered by the real production renderer instantly.
 * Explicit saves create version snapshots; publishing promotes draft → live.
 */
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BLOCK_TYPES, newBlock, type Block } from "@/lib/blocks";
import { moveBlock, removeBlock, duplicateBlock, replaceBlock, findBlock, countBlocks } from "@/lib/blocks";

type Props = { pageId: string; slug: string; initialBlocks: Block[] };

const AUTOSAVE_MS = 1200;

export function PageBuilder({ pageId, slug, initialBlocks }: Props) {
  const router = useRouter();
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");
  const [pending, startTransition] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);
  const [previewNonce, setPreviewNonce] = useState(0);
  const dirty = useRef(false);
  const saving = useRef(false);

  const save = async (note?: string, publish = false, snapshot = true) => {
    saving.current = true;
    if (snapshot) setStatus("در حال ذخیره…");
    const res = await fetch("/api/admin/pages/save", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pageId, blocks, note, publish, snapshot }),
    });
    const json = await res.json();
    saving.current = false;
    if (json.ok) {
      if (publish) setStatus("منتشر شد ✓ (نسخه جدید سایت فعال است)");
      else if (snapshot) setStatus("پیش‌نویس ذخیره شد ✓");
      else setStatus("ذخیره خودکار ✓");
      dirty.current = false;
      router.refresh();
    } else setStatus("خطا در ذخیره");
    return json.ok;
  };

  // Debounced autosave → live preview refresh. Skips the initial state.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    dirty.current = true;
    const t = setTimeout(async () => {
      if (!saving.current && (await save(undefined, false, false))) setPreviewNonce((n) => n + 1);
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks]);

  // PageThemeEditor (sibling component) bumps the preview after saving a theme.
  useEffect(() => {
    const bump = () => setPreviewNonce((n) => n + 1);
    window.addEventListener("medora:page-theme-updated", bump);
    return () => window.removeEventListener("medora:page-theme-updated", bump);
  }, []);

  const selected = selectedId ? findBlock(blocks, selectedId) : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[280px_1fr_360px]">
      {/* Palette */}
      <aside className="card h-fit p-3">
        <h2 className="mb-2 text-sm font-bold">بلوک‌های آماده</h2>
        <div className="grid gap-1">
          {BLOCK_TYPES.map((b) => (
            <button key={b.type}
              onClick={() => { const nb = newBlock(b.type); setBlocks([...blocks, nb]); setSelectedId(nb.id); }}
              className="rounded-btn border border-borderc px-2 py-1.5 text-start text-xs hover:border-primary">
              <b>{b.label}</b> <span className="text-muted">— {b.category}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Canvas + live preview */}
      <div className="card min-h-[400px] p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          <b>ساختار صفحه</b>
          <span className="text-muted">{countBlocks(blocks)} بلوک</span>
          <button onClick={() => save("autosave")} disabled={pending} className="btn-outline ms-auto !py-1 !text-xs">ذخیره پیش‌نویس (نسخه)</button>
          <button onClick={() => save("publish", true)} disabled={pending} className="btn-primary !py-1 !text-xs">انتشار</button>
        </div>
        {status && <p role="status" className="mb-2 rounded-btn bg-primary/5 p-2 text-xs text-primary">{status}</p>}
        <BlockList blocks={blocks} selectedId={selectedId} onSelect={setSelectedId}
          onMove={(id, dir) => setBlocks(moveBlock(blocks, id, dir))}
          onRemove={(id) => setBlocks(removeBlock(blocks, id))}
          onDuplicate={(id) => setBlocks(duplicateBlock(blocks, id))}
          onDragStart={setDragId}
          onDrop={(targetId) => {
            if (!dragId || dragId === targetId) return;
            const from = blocks.findIndex((b) => b.id === dragId);
            const to = blocks.findIndex((b) => b.id === targetId);
            if (from === -1 || to === -1) return;
            const copy = [...blocks];
            const [moved] = copy.splice(from, 1);
            copy.splice(to, 0, moved);
            setBlocks(copy);
            setDragId(null);
          }} />
        {blocks.length === 0 && <p className="p-8 text-center text-sm text-muted">از پنل کنار، بلوک اضافه کنید</p>}

        {/* Live preview: rendered server-side from the draft, refreshed after each autosave/theme change */}
        <div className="mt-4 border-t border-borderc pt-3">
          <div className="mb-2 flex items-center gap-2 text-xs">
            <b>پیش‌نمایش زنده</b>
            <span className="text-muted">تغییرات حدود ۱ ثانیه بعد از آخرین ویرایش نمایش داده می‌شود</span>
            <button onClick={() => setPreviewNonce((n) => n + 1)} className="btn-outline !py-0.5 !text-[11px]">به‌روزرسانی ↻</button>
            <a href={`/preview/${slug}`} target="_blank" rel="noreferrer" className="btn-outline !py-0.5 !text-[11px]">تمام‌صفحه ↗</a>
          </div>
          <iframe key={previewNonce} title="پیش‌نمایش زنده صفحه" src={`/preview/${slug}`}
            className="h-[640px] w-full rounded-btn border border-borderc bg-white" />
        </div>
      </div>

      {/* Inspector */}
      <aside className="card h-fit p-3">
        <h2 className="mb-2 text-sm font-bold">ویرایش بلوک</h2>
        {selected ? <BlockInspector block={selected} onChange={(next) => setBlocks(replaceBlock(blocks, selected.id, next))} /> : <p className="text-sm text-muted">یک بلوک را انتخاب کنید</p>}
        {selected && (
          <StyleEditor style={selected.style ?? {}} onChange={(style) => setBlocks(replaceBlock(blocks, selected.id, { ...selected, style }))} />
        )}
      </aside>
    </div>
  );
}

function BlockList({ blocks, selectedId, onSelect, onMove, onRemove, onDuplicate, onDragStart, onDrop, depth = 0 }: {
  blocks: Block[]; selectedId: string | null; onSelect: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void; onRemove: (id: string) => void; onDuplicate: (id: string) => void;
  onDragStart: (id: string) => void; onDrop: (id: string) => void; depth?: number;
}) {
  return (
    <ul className={depth ? "space-y-1 border-s-2 border-borderc ps-2" : "space-y-1"}>
      {blocks.map((b) => {
        const label = BLOCK_TYPES.find((t) => t.type === b.type)?.label ?? b.type;
        const summary = summarize(b);
        return (
          <li key={b.id}
            draggable
            onDragStart={() => onDragStart(b.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => onDrop(b.id)}
            className={`cursor-grab rounded-btn border px-2 py-1.5 text-xs ${selectedId === b.id ? "border-primary bg-primary/5" : "border-borderc hover:border-primary/50"} ${b.style?.hidden ? "opacity-40" : ""}`}>
            <div className="flex items-center gap-1">
              <button onClick={() => onSelect(b.id)} className="flex-1 text-start"><b>{label}</b> <span className="text-muted">{summary}</span></button>
              <button onClick={() => onMove(b.id, -1)} aria-label="بالا" className="px-1 text-muted hover:text-primary">↑</button>
              <button onClick={() => onMove(b.id, 1)} aria-label="پایین" className="px-1 text-muted hover:text-primary">↓</button>
              <button onClick={() => onDuplicate(b.id)} aria-label="تکثیر" className="px-1 text-muted hover:text-primary">⧉</button>
              <button onClick={() => onRemove(b.id)} aria-label="حذف" className="px-1 text-muted hover:text-danger">✕</button>
            </div>
            {(b.type === "columns" || b.type === "container") && b.props.blocks.length > 0 && (
              <div className="mt-1">
                <BlockList blocks={b.props.blocks} selectedId={selectedId} onSelect={onSelect} onMove={(id, dir) => onSelect(id) /* nested moves handled via inspector */} onRemove={onRemove} onDuplicate={onDuplicate} onDragStart={onDragStart} onDrop={onDrop} depth={depth + 1} />
              </div>
            )}
            {(b.type === "columns" || b.type === "container") && (
              <button onClick={() => onSelect(b.id)} className="mt-1 text-[10px] text-primary">+ افزودن بلوک فرزند (از پنل ویرایش)</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function summarize(b: Block): string {
  const p = b.props as Record<string, unknown>;
  if (typeof p.title === "string" && p.title) return p.title;
  if (typeof p.text === "string" && p.text) return p.text.slice(0, 30);
  return "";
}

function BlockInspector({ block, onChange }: { block: Block; onChange: (b: Block) => void }) {
  const p = block.props as Record<string, unknown>;
  const set = (k: string, v: unknown) => onChange({ ...block, props: { ...p, [k]: v } } as Block);
  const fields = Object.keys(p).filter((k) => k !== "blocks" && k !== "items");

  return (
    <div className="space-y-2 text-xs">
      {fields.map((k) => {
        const v = p[k];
        if (typeof v === "boolean") {
          return <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={v} onChange={(e) => set(k, e.target.checked)} /> {k}</label>;
        }
        if (k === "html") {
          return <div key={k}><label className="label">{k}</label><textarea rows={5} dir="ltr" className="input font-mono !text-[11px]" value={String(v)} onChange={(e) => set(k, e.target.value)} /></div>;
        }
        if (k === "source") {
          return (
            <div key={k}><label className="label">منبع محصولات</label>
              <select className="input" value={String(v)} onChange={(e) => set(k, e.target.value)}>
                <option value="featured">ویژه</option><option value="newest">جدیدترین</option><option value="popular">پرطرفدار</option><option value="manual">انتخاب دستی</option>
              </select>
            </div>
          );
        }
        if (k === "ratio") {
          return (
            <div key={k}><label className="label">نسبت ستون‌ها</label>
              <select className="input" value={String(v)} onChange={(e) => set(k, e.target.value)}>
                <option value="1-1">۱-۱</option><option value="1-2">۱-۲</option><option value="2-1">۲-۱</option><option value="1-1-1">۱-۱-۱</option>
              </select>
            </div>
          );
        }
        return (
          <div key={k}>
            <label className="label" dir="ltr">{k}</label>
            <input className="input" dir="ltr" value={String(v ?? "")} onChange={(e) => set(k, e.target.value)} />
          </div>
        );
      })}
      {(block.type === "columns" || block.type === "container") && (
        <div className="rounded-btn bg-background p-2">
          <p className="mb-1 font-bold">بلوک فرزند:</p>
          <select className="input" defaultValue="" onChange={(e) => {
            if (!e.target.value) return;
            const nb = newBlock(e.target.value as Block["type"]);
            onChange({ ...block, props: { ...p, blocks: [...(block.props.blocks ?? []), nb] } } as Block);
          }}>
            <option value="">+ افزودن…</option>
            {BLOCK_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}

function StyleEditor({ style, onChange }: { style: NonNullable<Block["style"]>; onChange: (s: NonNullable<Block["style"]>) => void }) {
  return (
    <div className="mt-3 space-y-2 border-t border-borderc pt-3 text-xs">
      <p className="font-bold">استایل</p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(style.hidden)} onChange={(e) => onChange({ ...style, hidden: e.target.checked })} /> مخفی</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(style.hiddenMobile)} onChange={(e) => onChange({ ...style, hiddenMobile: e.target.checked })} /> مخفی در موبایل</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(style.hiddenDesktop)} onChange={(e) => onChange({ ...style, hiddenDesktop: e.target.checked })} /> مخفی در دسکتاپ</label>
      <div><label className="label">رنگ پس‌زمینه</label><input dir="ltr" className="input" placeholder="#f5f5f5" defaultValue={style.bgColor ?? ""} onChange={(e) => onChange({ ...style, bgColor: e.target.value })} /></div>
      <div><label className="label">رنگ متن</label><input dir="ltr" className="input" defaultValue={style.textColor ?? ""} onChange={(e) => onChange({ ...style, textColor: e.target.value })} /></div>
    </div>
  );
}
