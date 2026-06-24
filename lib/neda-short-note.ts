import type { CandidateApplication } from "@/types";

export function buildNedaShortNote(candidate: CandidateApplication) {
  const evaluation = candidate.evaluation;
  const technicalScore =
    evaluation.scoreBreakdown?.technicalScenarioScore ?? evaluation.overallFit;
  const risks = evaluation.risks.join(" ").toLocaleLowerCase("tr-TR");

  if (technicalScore >= 80) {
    return risks.includes("test")
      ? "Teknik senaryo güçlü; test yaklaşımı doğrulanmalı."
      : "Teknik senaryo güçlü; uygulama derinliği görüşmede netleştirilmeli.";
  }

  if (evaluation.segment === "B" || technicalScore >= 65) {
    return "Doğru başlıklara temas ediyor; üretim derinliği netleşmeli.";
  }

  if (evaluation.segment === "C") {
    return "Temel farkındalık var; manuel inceleme önerilir.";
  }

  if (evaluation.segment === "D") {
    return "Düşük uyum; güçlü sinyal sınırlı.";
  }

  return firstSentence(
    evaluation.nedaCandidateCommentShort ||
      evaluation.summary ||
      evaluation.strengths[0] ||
      evaluation.risks[0] ||
      "Kısa değerlendirme notu henüz oluşmadı."
  );
}

export function fullNedaShortNote(candidate: CandidateApplication) {
  return (
    candidate.evaluation.nedaCandidateCommentShort?.trim() ||
    buildNedaShortNote(candidate)
  );
}

function firstSentence(text: string) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const match = cleaned.match(/^(.+?[.!?])\s/);
  return match?.[1] ?? cleaned;
}
