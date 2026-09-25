"use client";

/**
 * Per-page color theme editor: preset palettes + custom color pickers.
 * Saved into the "theme.pageOverrides" settings map (keyed by page slug) via
 * the page-builder save API; the live preview reloads on success.
 */
import { useState } from "react";
import { PAGE_THEME_KEYS, PAGE_THEME_PRESETS, hexToTriplet, tripletToHex, type PageTheme } from "@/lib/page-theme";

const LABELS: Record<string, string> = {
  primary: "رنگ اصلی", primaryDark: "اصلی (تیره)", secondary: "رنگ دوم", accent: "تأکیدی",
  surface: "سطح کارت‌ها", background: "پس‌زمینه", text: "متن", muted: "متن کم‌رنگ",
  border: "خطوط", success: "موفق", warning: "هشدار", danger: "خطا", info: "اطلاع",
};

export function PageThemeEditor({ pageId, initialTheme }: { pageId: string; initialTheme: PageTheme }) {
  const [theme, setTheme] = useState<PageTheme>(initialTheme);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (next: PageTheme) => {
    setSaving(true);
    setStatus("در حال ذخیره…");
    const res = await fetch("/api/admin/pages/save", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pageId, theme: next }),
    });
    const json = await res.json();
    setSaving(false);
    if (json.ok) {
      setStatus("تم صفحه ذخیره شد ✓ — پیش‌نمایش به‌روزرسانی می‌شود");
      window.dispatchEvent(new CustomEvent("medora:page-theme-updated"));
    } else setStatus("خطا در ذخیره تم");
  };

  const applyPreset = (colors: PageTheme) => {
    setTheme(colors);
    void save(colors);
  };

  const setColor = (key: string, hex: string) => {
    const triplet = hexToTriplet(hex);
    if (!triplet) return;
    const next = { ...theme, [key]: triplet } as PageTheme;
    setTheme(next);
  };

  const reset = () => {
    setTheme({});
    void save({});
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(theme); }} className="card space-y-3 p-4 text-sm">
      <h2 className="font-bold">تم رنگی این صفحه</h2>
      <p className="text-xs text-muted">تم انتخابی فقط روی همین صفحه اعمال می‌شود و با انتشار، برای بازدیدکنندگان فعال می‌گردد.</p>

      <div className="flex flex-wrap gap-2">
        {PAGE_THEME_PRESETS.map((p) => (
          <button key={p.id} type="button" disabled={saving}
            onClick={() => applyPreset(p.colors)}
            className="flex items-center gap-1.5 rounded-btn border border-borderc px-2 py-1 text-xs hover:border-primary">
            <span className="flex">
              {(Object.entries(p.colors).filter(([k]) => k === "primary" || k === "background" || k === "accent").map(([k, v]) => (
                <span key={k} className="h-4 w-4 rounded-full border border-borderc" style={{ background: `rgb(${v})` }} />
              )))}
              {p.id === "default" && <span className="h-4 w-4 rounded-full border border-borderc bg-gradient-to-bl from-primary to-secondary" />}
            </span>
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {PAGE_THEME_KEYS.map((k) => (
          <label key={k} className="flex items-center gap-2 rounded-btn bg-background px-2 py-1.5 text-xs">
            <input type="color" aria-label={LABELS[k]} value={tripletToHex(theme[k])}
              onChange={(e) => setColor(k, e.target.value)} className="h-6 w-8 cursor-pointer rounded border border-borderc" />
            <span className="flex-1">{LABELS[k]}</span>
            {theme[k] && (
              <button type="button" aria-label={`حذف ${LABELS[k]}`} className="text-muted hover:text-danger"
                onClick={() => { const next = { ...theme }; delete next[k]; setTheme(next); }}>✕</button>
            )}
          </label>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <button className="btn-outline !py-1.5 !text-xs" disabled={saving}>ذخیره تم</button>
        <button type="button" onClick={reset} disabled={saving} className="text-xs text-muted underline">بازگشت به پیش‌فرض سایت</button>
        {status && <span role="status" className="text-xs text-primary">{status}</span>}
      </div>
    </form>
  );
}
