import { hasRoleTextMatch, textWindow } from "@/lib/role-intelligence/text";
import type { SeniorityAssessment } from "@/lib/role-intelligence/types";

export function resolveSeniority(text: string, explicitSeniority?: string): SeniorityAssessment {
  const evidence: SeniorityAssessment["evidence"] = [];
  const lower = text.toLocaleLowerCase("tr-TR");
  const yearMatch = lower.match(/(\d+)\s*\+?\s*(?:yil|yıl|years?)\b/);
  const years = yearMatch ? Number(yearMatch[1]) : null;

  if (explicitSeniority) {
    evidence.push({
      type: "title_marker",
      value: explicitSeniority,
      quote: textWindow(text, explicitSeniority),
    });
  }
  if (years !== null) {
    evidence.push({
      type: "years_experience",
      value: `${years} years`,
      quote: yearMatch?.[0],
    });
  }
  if (hasRoleTextMatch(text, "mentor") || hasRoleTextMatch(text, "lead")) {
    evidence.push({ type: "mentoring", value: "mentoring/leadership", quote: textWindow(text, "lead") });
  }
  if (hasRoleTextMatch(text, "architecture") || hasRoleTextMatch(text, "mimari")) {
    evidence.push({ type: "architecture", value: "architecture", quote: textWindow(text, "architecture") });
  }
  if (hasRoleTextMatch(text, "own") || hasRoleTextMatch(text, "ownership") || hasRoleTextMatch(text, "sahiplen")) {
    evidence.push({ type: "ownership", value: "ownership", quote: textWindow(text, "ownership") });
  }
  if (hasRoleTextMatch(text, "öğrenmeye açık") || hasRoleTextMatch(text, "kendini geliştirmeye")) {
    evidence.push({ type: "learning_language", value: "learning language", quote: textWindow(text, "öğrenmeye") });
  }

  const title = explicitSeniority?.toLocaleLowerCase("tr-TR") ?? "";
  let suggestedBand: SeniorityAssessment["suggestedBand"] = "unknown";
  let confidence = 0.35;

  if (/lead|principal|staff/.test(title) || hasRoleTextMatch(text, "tech lead")) {
    suggestedBand = "lead";
    confidence = 0.82;
  } else if (/senior/.test(title) || (years !== null && years >= 5)) {
    suggestedBand = "senior";
    confidence = /senior/.test(title) ? 0.86 : 0.72;
  } else if (/mid/.test(title) || (years !== null && years >= 3)) {
    suggestedBand = "mid";
    confidence = /mid/.test(title) ? 0.82 : 0.68;
  } else if (/junior\+/.test(title) || (years !== null && years === 2)) {
    suggestedBand = "junior_plus";
    confidence = 0.72;
  } else if (/junior/.test(title) || (years !== null && years <= 1)) {
    suggestedBand = hasRoleTextMatch(text, "deneyimli") && hasRoleTextMatch(text, "kendini")
      ? "junior_plus"
      : "junior";
    confidence = 0.7;
  } else if (
    hasRoleTextMatch(text, "deneyimli") &&
    (hasRoleTextMatch(text, "öğrenmeye açık") || hasRoleTextMatch(text, "kendini geliştirmeye"))
  ) {
    suggestedBand = "junior_plus";
    confidence = 0.58;
  }

  return {
    suggestedBand,
    confidence,
    alternatives: alternativesFor(suggestedBand, confidence),
    evidence,
    requiresCompanyApproval: confidence < 0.75 || suggestedBand === "unknown",
  };
}

function alternativesFor(
  band: SeniorityAssessment["suggestedBand"],
  confidence: number
): Array<{ band: string; confidence: number }> {
  const map: Record<string, string[]> = {
    intern: ["junior"],
    junior: ["junior_plus", "mid"],
    junior_plus: ["junior", "mid"],
    mid: ["junior_plus", "mid_plus"],
    mid_plus: ["mid", "senior"],
    senior: ["mid_plus", "lead"],
    lead: ["senior"],
    unknown: ["junior_plus", "mid"],
  };
  return (map[band] ?? []).map((item, index) => ({
    band: item,
    confidence: Math.max(0.15, confidence - 0.12 - index * 0.08),
  }));
}
