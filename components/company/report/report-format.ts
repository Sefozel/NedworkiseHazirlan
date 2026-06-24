/**
 * Aday raporu — saf etiket / tone / format yardımcıları (leaf modül).
 *
 * Hiçbir bileşene veya başka rapor modülüne bağlı değildir; yalnızca tiplere
 * dayanır. Hem ana rapor dosyası hem de bölünmüş alt bileşenler buradan
 * import eder (döngüsel bağımlılığı önlemek için bağımlılık yönü tek yönlü).
 */
import type { InterviewAction, ListPriority } from "@/lib/neda-human-report/types";
import type { EvidenceConfidence } from "@/types";

export function listPriorityLabel(value: ListPriority) {
  const labels: Record<ListPriority, string> = {
    very_strong_candidate: "Çok Güçlü Aday",
    priority_candidate: "Öncelikli Aday",
    worth_reviewing: "İncelenmeye Değer",
    reserve_pool: "Yedek Havuz",
    low_priority: "Düşük Öncelik",
  };
  return labels[value];
}

export function interviewActionLabel(value: InterviewAction) {
  const labels: Record<InterviewAction, string> = {
    interview_now: "Hemen Görüş",
    verify_in_interview: "Görüşmede Doğrula",
    verify_voice_pending: "Verify Voice Bekleniyor",
    request_more_evidence: "Ek Kanıt İste",
    hold: "Beklet",
  };
  return labels[value];
}

export function priorityVariant(value?: ListPriority) {
  if (value === "very_strong_candidate" || value === "priority_candidate") {
    return "success";
  }
  if (value === "worth_reviewing") return "info";
  if (value === "reserve_pool") return "warning";
  if (value === "low_priority") return "danger";
  return "outline";
}

export function actionVariant(value?: InterviewAction) {
  if (value === "interview_now") return "success";
  if (value === "verify_in_interview" || value === "verify_voice_pending") {
    return "info";
  }
  if (value === "request_more_evidence") return "warning";
  if (value === "hold") return "danger";
  return "outline";
}

export function scoreTone(score: number) {
  if (score >= 82) return "success";
  if (score >= 68) return "info";
  if (score >= 50) return "warning";
  return "danger";
}

export function scoreLevelLabel(score: number) {
  if (score >= 82) return "Güçlü";
  if (score >= 68) return "İncelenmeye değer";
  if (score >= 50) return "Görüşmede doğrulanmalı";
  return "Düşük öncelik";
}

export function confidenceTone(value: EvidenceConfidence) {
  if (value === "HIGH") return "success";
  if (value === "MEDIUM") return "info";
  return "warning";
}

export function confidenceBadge(value: EvidenceConfidence) {
  if (value === "HIGH") return "success";
  if (value === "MEDIUM") return "info";
  return "warning";
}

export function scoreBarColor(score: number) {
  if (score >= 82) return "bg-emerald-500";
  if (score >= 68) return "bg-sky-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-rose-500";
}

export function clampScore(score: number) {
  return Math.max(0, Math.min(100, Math.round(score)));
}
