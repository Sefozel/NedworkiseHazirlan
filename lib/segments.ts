/**
 * Segment ve değerlendirme güveni için sunum yardımcıları.
 *
 * UI'ın tek doğru kaynağı buradadır. Etiketleri, renkleri veya açıklamayı
 * değiştirmek isterseniz başka dosyaya dokunmayın.
 */

import type {
  EvaluationSegment,
  EvidenceConfidence,
} from "@/types";

// ---------- Segment ----------

/** İnsan okuyabilir kısa etiket (rozetlerde tek satır). */
export const SEGMENT_LABEL: Record<EvaluationSegment, string> = {
  A: "Öncelikli aday",
  B: "İncelenmeye değer",
  C: "Manuel inceleme gerekir",
  D: "Düşük uyum",
};

/** Segment'in arkasındaki gerekçeyi açıklayan uzun metin. */
export const SEGMENT_DESCRIPTION: Record<EvaluationSegment, string> = {
  A: "Yazılı teknik performansı güçlü; kritik kararlar görüşmede örnekle doğrulanabilir.",
  B: "Görüşmede doğrulanabilecek anlamlı teknik sinyaller var.",
  C: "Teknik kanıt sınırlı; manuel inceleme ve görüşmede doğrulama önerilir.",
  D: "Mevcut yazılı cevaplara göre görüşme önceliği düşük.",
};

/** Tailwind solid background (örn. progress bar parçalarında). */
export const SEGMENT_COLOR: Record<EvaluationSegment, string> = {
  A: "bg-emerald-500",
  B: "bg-sky-500",
  C: "bg-amber-500",
  D: "bg-rose-500",
};

/** Tailwind text rengi — vurgulu sayılarda. */
export const SEGMENT_TEXT: Record<EvaluationSegment, string> = {
  A: "text-emerald-700",
  B: "text-sky-700",
  C: "text-amber-700",
  D: "text-rose-700",
};

/** Tailwind ring + bg + text + border kombinasyonu — soft rozetlerde. */
export const SEGMENT_RING: Record<EvaluationSegment, string> = {
  A: "ring-emerald-200 bg-emerald-50 text-emerald-800 border-emerald-200",
  B: "ring-sky-200 bg-sky-50 text-sky-800 border-sky-200",
  C: "ring-amber-200 bg-amber-50 text-amber-800 border-amber-200",
  D: "ring-rose-200 bg-rose-50 text-rose-800 border-rose-200",
};

/** Sıralı segment listesi (A → D). UI iterasyonlarında kullanın. */
export const SEGMENT_ORDER: EvaluationSegment[] = ["A", "B", "C", "D"];

// ---------- Evaluation confidence ----------

export const CONFIDENCE_LABEL: Record<EvidenceConfidence, string> = {
  HIGH: "Yüksek güven",
  MEDIUM: "Orta güven",
  LOW: "Düşük güven",
};

/** Değerlendirme güveni için soft renk şeması (rozet ring + bg + text). */
export const CONFIDENCE_RING: Record<EvidenceConfidence, string> = {
  HIGH: "ring-emerald-200 bg-emerald-50 text-emerald-800 border-emerald-200",
  MEDIUM: "ring-sky-200 bg-sky-50 text-sky-800 border-sky-200",
  LOW: "ring-zinc-200 bg-zinc-50 text-zinc-700 border-zinc-200",
};

/** Değerlendirme güveni için nokta rengi. */
export const CONFIDENCE_DOT: Record<EvidenceConfidence, string> = {
  HIGH: "bg-emerald-500",
  MEDIUM: "bg-sky-500",
  LOW: "bg-zinc-400",
};

/** Kısa, Türkçe kelime — score panel'de kullanılan üç-harfli karşılık. */
export const CONFIDENCE_SHORT: Record<EvidenceConfidence, string> = {
  HIGH: "Yüksek güven",
  MEDIUM: "Orta güven",
  LOW: "Düşük güven",
};
