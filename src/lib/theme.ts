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

export async function themeCss(overrides?: Partial<Record<string, string | number>>): Promise<string> {
  const s = await getSettings();
  const t = (key: string): string | number => (overrides?.[key] ?? s[`theme.${key}`]) as string | number;
  const lines: string[] = [":root{"];
  for (const k of TRIPLET_KEYS) lines.push(`--c-${k}:${t(k)};`);
  lines.push(`--font-heading:"${t("fontHeading")}","Tahoma",sans-serif;`);
  lines.push(`--font-body:"${t("fontBody")}","Tahoma",sans-serif;`);
  lines.push(`--radius-btn:${t("radiusBtn")};`);
  lines.push(`--radius-card:${t("radiusCard")};`);
  lines.push(`--radius-input:${t("radiusInput")};`);
  lines.push(`--shadow-card:${t("shadowCard")};`);
  lines.push(`font-size:${t("baseFontSize")}px;`);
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
