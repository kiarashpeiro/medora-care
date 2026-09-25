/**
 * Per-page color theme overrides, stored in the "theme.pageOverrides" setting
 * as { [pageSlug]: Partial<Record<colorToken, "r g b">> }. Tokens are the same
 * RGB-triplet custom properties the global theme engine emits, so overrides
 * cascade to every Tailwind class inside a scoped wrapper element.
 */
import type { SettingsMap } from "@/lib/settings";

export const PAGE_THEME_KEYS = [
  "primary", "primaryDark", "secondary", "accent", "surface", "background",
  "text", "muted", "border", "success", "warning", "danger", "info",
] as const;

export type PageTheme = Partial<Record<(typeof PAGE_THEME_KEYS)[number], string>>;

/** RGB triplet triplet guard — values are injected into CSS, never trust input. */
const TRIPLET_RE = /^(?!$)(?:25[0-5]|2[0-4]\d|1?\d?\d)(?: (?:25[0-5]|2[0-4]\d|1?\d?\d)){2}$/;

export function isTriplet(v: string): boolean {
  return TRIPLET_RE.test(v.trim());
}

/** Store only whitelisted keys with validated triplet values (empty = unset). */
export function sanitizePageTheme(input: unknown): PageTheme {
  const out: PageTheme = {};
  if (!input || typeof input !== "object") return out;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!(PAGE_THEME_KEYS as readonly string[]).includes(k)) continue;
    if (typeof v !== "string") continue;
    const t = v.trim();
    if (t && isTriplet(t)) out[k as (typeof PAGE_THEME_KEYS)[number]] = t;
  }
  return out;
}

export function pageOverridesMap(s: SettingsMap): Record<string, PageTheme> {
  const raw = s["theme.pageOverrides"];
  return raw && typeof raw === "object" ? (raw as Record<string, PageTheme>) : {};
}

export function pageThemeFor(s: SettingsMap, slug: string): PageTheme {
  return sanitizePageTheme(pageOverridesMap(s)[slug]);
}

/** Scoped CSS custom properties, e.g. `.page-theme{--c-primary:12 108 116;…}` */
export function pageThemeCss(theme: PageTheme, selector: string): string {
  const lines = PAGE_THEME_KEYS
    .filter((k) => theme[k] && isTriplet(theme[k]!))
    .map((k) => `--c-${k}:${theme[k]};`);
  if (lines.length === 0) return "";
  return `${selector}{${lines.join("")}}`;
}

/** #rrggbb → "r g b" triplet (empty string on invalid input). */
export function hexToTriplet(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "";
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** "r g b" → #rrggbb (for <input type=color>). */
export function tripletToHex(t?: string): string {
  if (!t || !isTriplet(t)) return "#000000";
  const [r, g, b] = t.trim().split(/\s+/).map(Number);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export const PAGE_THEME_PRESETS: { id: string; label: string; colors: PageTheme }[] = [
  { id: "default", label: "پیش‌فرض سایت", colors: {} },
  {
    id: "medical-green", label: "سبز درمانی",
    colors: { primary: "13 148 136", primaryDark: "15 118 110", background: "240 253 250", surface: "255 255 255", text: "19 78 74", muted: "13 118 110", border: "204 251 241" },
  },
  {
    id: "calm-blue", label: "آبی آرامش",
    colors: { primary: "37 99 235", primaryDark: "29 78 216", background: "239 246 255", surface: "255 255 255", text: "23 37 84", muted: "71 85 105", border: "219 234 254" },
  },
  {
    id: "beauty-purple", label: "بنفش زیبایی",
    colors: { primary: "147 51 234", primaryDark: "126 34 206", background: "250 245 255", surface: "255 255 255", text: "59 7 100", muted: "107 33 168", border: "233 213 255" },
  },
  {
    id: "warm-clinic", label: "نارنجی گرم",
    colors: { primary: "234 88 12", primaryDark: "194 65 12", background: "255 247 237", surface: "255 255 255", text: "67 20 7", muted: "154 52 18", border: "254 215 170" },
  },
  {
    id: "rose", label: "صورتی کازمتیک",
    colors: { primary: "225 29 72", primaryDark: "190 18 60", background: "255 241 242", surface: "255 255 255", text: "76 5 25", muted: "159 18 57", border: "254 205 211" },
  },
  {
    id: "night", label: "شب (تیره)",
    colors: { primary: "45 212 191", primaryDark: "20 184 166", background: "15 23 42", surface: "30 41 59", text: "226 232 240", muted: "148 163 184", border: "51 65 85" },
  },
];
