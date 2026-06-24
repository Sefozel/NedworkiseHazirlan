/**
 * NEDA aday raporu — merkezi renk/tone sistemi (Design A: "Yönetici Özeti").
 *
 * Amaç: rapor genelinde renk ANLAM taşısın (segment, skor seviyesi, durum) ve
 * tek bir yerden yönetilsin. Kurumsal navy/beyaz taban korunur; renk yalnızca
 * görsel geri bildirim ve okuma kolaylığı için ölçülü kullanılır.
 *
 * "tone" sözleşmesi mevcut DecisionIndicatorModel ile aynıdır:
 *   success (güçlü/olumlu) · info (nötr-bilgi) · warning (doğrulanmalı) ·
 *   danger (zayıf/risk) · muted (nötr).
 */
export type ReportTone = "success" | "info" | "warning" | "danger" | "muted";

/** Soft (50-tint) yüzey dolgusu — kart/band arka planı. Dark'ta koyu tint. */
export const toneSurface: Record<ReportTone, string> = {
  success: "bg-emerald-50 dark:bg-emerald-950/40",
  info: "bg-sky-50 dark:bg-sky-950/40",
  warning: "bg-amber-50 dark:bg-amber-950/40",
  danger: "bg-rose-50 dark:bg-rose-950/40",
  muted: "bg-slate-50 dark:bg-slate-800/50",
};

/** Koyu (700) metin — tinted yüzey üstünde okunur kontrast. Dark'ta açık ton. */
export const toneText: Record<ReportTone, string> = {
  success: "text-emerald-700 dark:text-emerald-300",
  info: "text-sky-700 dark:text-sky-300",
  warning: "text-amber-700 dark:text-amber-300",
  danger: "text-rose-700 dark:text-rose-300",
  muted: "text-slate-600 dark:text-slate-300",
};

/** Tam-kenar sınır rengi. */
export const toneBorder: Record<ReportTone, string> = {
  success: "border-emerald-200 dark:border-emerald-900/50",
  info: "border-sky-200 dark:border-sky-900/50",
  warning: "border-amber-200 dark:border-amber-900/50",
  danger: "border-rose-200 dark:border-rose-900/50",
  muted: "border-slate-200 dark:border-slate-700",
};

/** Vurgu şeridi (KPI üst-kenarı, sol-kenar, ilerleme çubuğu dolgusu). */
export const toneAccent: Record<ReportTone, string> = {
  success: "bg-emerald-500",
  info: "bg-sky-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  muted: "bg-slate-400",
};

/**
 * Kategori paleti — ANLAM değil, AYRIM için. Farklı kategorileri (KPI'lar,
 * karar bölümleri) birbirinden net ayırmak ve ekranı yumuşatmak için her
 * kategoriye kendi yumuşak (50-tint) rengi verilir. Pure white yerine soft
 * dolgu → göz yormaz, kategoriler ayrışır.
 */
export type CategoryStyle = {
  surface: string;
  text: string;
  accent: string;
  border: string;
};

export const categoryStyles: Record<string, CategoryStyle> = {
  violet: { surface: "bg-violet-50 dark:bg-violet-950/40", text: "text-violet-700 dark:text-violet-300", accent: "bg-violet-500", border: "border-violet-200 dark:border-violet-900/50" },
  blue: { surface: "bg-sky-50 dark:bg-sky-950/40", text: "text-sky-700 dark:text-sky-300", accent: "bg-sky-500", border: "border-sky-200 dark:border-sky-900/50" },
  teal: { surface: "bg-teal-50 dark:bg-teal-950/40", text: "text-teal-700 dark:text-teal-300", accent: "bg-teal-500", border: "border-teal-200 dark:border-teal-900/50" },
  amber: { surface: "bg-amber-50 dark:bg-amber-950/40", text: "text-amber-700 dark:text-amber-300", accent: "bg-amber-500", border: "border-amber-200 dark:border-amber-900/50" },
  green: { surface: "bg-emerald-50 dark:bg-emerald-950/40", text: "text-emerald-700 dark:text-emerald-300", accent: "bg-emerald-500", border: "border-emerald-200 dark:border-emerald-900/50" },
  rose: { surface: "bg-rose-50 dark:bg-rose-950/40", text: "text-rose-700 dark:text-rose-300", accent: "bg-rose-500", border: "border-rose-200 dark:border-rose-900/50" },
  indigo: { surface: "bg-indigo-50 dark:bg-indigo-950/40", text: "text-indigo-700 dark:text-indigo-300", accent: "bg-indigo-500", border: "border-indigo-200 dark:border-indigo-900/50" },
};

/** Sırayla ayrık kategori renkleri (KPI ızgarası gibi sabit dizilimler için). */
export const CATEGORY_SEQUENCE = [
  "violet",
  "blue",
  "teal",
  "amber",
  "green",
  "indigo",
] as const;

/** Segment harfi → tone. A güçlü, B öncelikli, C temkinli, D düşük. */
export function segmentTone(segment: string): ReportTone {
  if (segment === "A") return "success";
  if (segment === "B") return "info";
  if (segment === "C") return "warning";
  return "danger";
}

/** 0-100 skor → seviye etiketi + tone (görsel geri bildirim için). */
export function scoreTier(score: number): { label: string; tone: ReportTone } {
  if (score >= 75) return { label: "güçlü", tone: "success" };
  if (score >= 55) return { label: "orta", tone: "info" };
  if (score >= 40) return { label: "doğrulanmalı", tone: "warning" };
  return { label: "sınırlı", tone: "danger" };
}
