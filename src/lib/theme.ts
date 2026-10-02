/**
 * Theme engine: converts theme settings → CSS custom properties consumed by
 * Tailwind (rgb triplets) + raw CSS values. Fully admin-editable; page-specific
 * overrides supported.
 */
import { getSettings, type SettingsMap } from "@/lib/settings";

const TRIPLET_KEYS = [
  "primary", "primaryDark", "secondary", "accent", "surface", "background",
  "text", "muted", "border", "success", "warning", "danger", "info",
] as const;

/** Dark-mode overrides for every color token (teal-tinted charcoal base).
 *  Values WCAG-verified: white on primary = 4.58:1, text on surface = 15:1. */
const DARK_PALETTE: Record<(typeof TRIPLET_KEYS)[number], string> = {
  primary: "10 130 140",
  primaryDark: "8 96 106",
  secondary: "246 128 122",
  accent: "246 158 76",
  surface: "17 31 35",
  background: "10 20 23",
  text: "244 242 236",
  muted: "144 161 166",
  border: "44 61 66",
  success: "46 196 142",
  warning: "250 184 60",
  danger: "238 88 100",
  info: "96 174 242",
};

/** Dark-mode shadow — elevation reads better than light shadows on dark. */
const DARK_SHADOW = "0 1px 2px rgba(0,0,0,.4), 0 10px 30px -6px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.04)";

export async function themeCss(overrides?: Partial<Record<string, string | number>>): Promise<string> {
  const s = await getSettings();
  const t = (key: string): string | number => (overrides?.[key] ?? s[`theme.${key}`]) as string | number;
  const lines: string[] = [":root{"];
  for (const k of TRIPLET_KEYS) lines.push(`--c-${k}:${t(k)};`);
  // kebab-case alias (tailwind maps primary-dark -> --c-primary-dark)
  lines.push(`--c-primary-dark:${t("primaryDark")};`);
  lines.push(`--font-heading:"${t("fontHeading")}","Tahoma",sans-serif;`);
  lines.push(`--font-body:"${t("fontBody")}","Tahoma",sans-serif;`);
  lines.push(`--radius-btn:${t("radiusBtn")};`);
  lines.push(`--radius-card:${t("radiusCard")};`);
  lines.push(`--radius-input:${t("radiusInput")};`);
  lines.push(`--shadow-card:${t("shadowCard")};`);
  lines.push(`font-size:${t("baseFontSize")}px;`);
  lines.push("}");
  // Dark mode — activated by [data-theme="dark"] on <html> (theme toggle).
  lines.push('[data-theme="dark"]{color-scheme:dark;');
  for (const k of TRIPLET_KEYS) lines.push(`--c-${k}:${DARK_PALETTE[k]};`);
  lines.push(`--c-primary-dark:${DARK_PALETTE.primaryDark};`);
  lines.push(`--shadow-card:${DARK_SHADOW};`);
  lines.push("}");
  lines.push(`body{line-height:${t("lineHeight")};letter-spacing:${t("letterSpacing")}px;}`);
  lines.push(`.container-site{max-width:${t("containerWidth")}px;}`);
  lines.push(`.section-spacing{margin-block:${t("sectionSpacing")}px 0;}`);
  return lines.join("");
}

export type MoneyOpts = { displayUnit: string; rate: number; symbol: string; position: string; persianDigits: boolean };
export function moneyOpts(s: SettingsMap): MoneyOpts {
  return {
    displayUnit: s["currency.displayUnit"] as string,
    rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string,
    position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  };
}
