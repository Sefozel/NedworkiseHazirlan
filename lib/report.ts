/**
 * Aday kanıt raporu için sunum ve hesaplama yardımcıları.
 *
 * Tarih biçimlendirme, rapor id'si, skor tonları ve havuz istatistikleri
 * (segment dağılımı, ortalama overall fit) burada toplanır.
 *
 * UI bileşenleri ve sayfalar bu modülü tüketir, kendi içlerinde formatlama
 * mantığı tutmaz.
 */

import type {
  CandidateApplication,
  EvaluationSegment,
  SkillAreaEvaluation,
} from "@/types";

// ---------- Pure formatters ----------

/** "Selin Yılmaz" → "SY". İki harf, büyük. */
export function formatInitials(fullName: string): string {
  return fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** "2026-05-12T09:21:00Z" → "12 Mayıs 2026" (tr-TR locale). */
export function formatReportDate(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

/** "2026-05-12T09:21:00Z" → "12 May 2026" (kısa, tablo için). */
export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Aday id ve başvuru tarihinden okunabilir rapor id'si üretir.
 * "c_001" + 2026-05-12 → "NDA-C_001-26"
 */
export function buildReportId(
  candidateId: string,
  appliedAtIso: string
): string {
  const yy = new Date(appliedAtIso).getFullYear().toString().slice(-2);
  return `NDA-${candidateId.toUpperCase()}-${yy}`;
}

// ---------- Score tones ----------

export type ScoreTone = "success" | "default" | "warning" | "danger";

/**
 * 0-100 skoru, Progress bileşeninin tone değişkenine eşler.
 * Eşikler: ≥80 success · ≥60 default · ≥40 warning · diğeri danger.
 */
export function scoreToTone(score: number): ScoreTone {
  if (score >= 80) return "success";
  if (score >= 60) return "default";
  if (score >= 40) return "warning";
  return "danger";
}

/** Aynı eşiklerde Tailwind text rengi. */
export function scoreToTextClass(score: number): string {
  if (score >= 80) return "text-emerald-700";
  if (score >= 60) return "text-foreground";
  if (score >= 40) return "text-amber-700";
  return "text-rose-700";
}

/** Overall fit bar rengi (dashboard tablosu için). */
export function scoreToBarClass(score: number): string {
  if (score >= 75) return "bg-emerald-500";
  if (score >= 50) return "bg-accent";
  return "bg-amber-500";
}

export function skillAreaScoreValue(
  value: SkillAreaEvaluation | number | undefined
): number {
  if (typeof value === "number") return value;
  return value?.score ?? 0;
}

// ---------- Aggregations ----------

/** Tüm adaylar için segment frekansı. */
export function segmentDistribution(
  candidates: CandidateApplication[]
): Record<EvaluationSegment, number> {
  const buckets: Record<EvaluationSegment, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const c of candidates) {
    if (c.status !== "evaluated") continue;
    buckets[c.evaluation.segment] += 1;
  }
  return buckets;
}

/** Değerlendirilmiş adayların overall fit ortalaması (yuvarlanmış). */
export function averageOverallFit(
  candidates: CandidateApplication[]
): number {
  const evaluated = candidates.filter((c) => c.status === "evaluated");
  if (evaluated.length === 0) return 0;
  const total = evaluated.reduce(
    (acc, c) => acc + c.evaluation.overallFit,
    0
  );
  return Math.round(total / evaluated.length);
}

/** Overall fit'e göre azalan sıralama (orijinal diziyi mutate etmez). */
export function sortByOverallFitDesc(
  candidates: CandidateApplication[]
): CandidateApplication[] {
  return [...candidates].sort((a, b) => {
    if (a.status === "evaluated" && b.status !== "evaluated") return -1;
    if (a.status !== "evaluated" && b.status === "evaluated") return 1;
    return b.evaluation.overallFit - a.evaluation.overallFit;
  });
}
