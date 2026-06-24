import { NEDA_OCCUPATIONS } from "@/lib/role-intelligence/internal-taxonomy";
import {
  countMatches,
  hasRoleTextMatch,
  textWindow,
} from "@/lib/role-intelligence/text";
import type {
  EvidenceItem,
  OccupationCandidate,
  RoleCandidateMatch,
  RoleSkillAssessment,
} from "@/lib/role-intelligence/types";

export function matchRoleCandidates({
  text,
  title,
  responsibilities,
  required,
  preferred,
  skills,
  occupationCandidates,
}: {
  text: string;
  title: string;
  responsibilities: string;
  required: string;
  preferred: string;
  skills: RoleSkillAssessment[];
  occupationCandidates: OccupationCandidate[];
}): RoleCandidateMatch[] {
  const candidates = NEDA_OCCUPATIONS.map((occupation) => {
    const titleScore = Math.min(0.35, countMatches(title, [...occupation.aliases, occupation.title]) * 0.24);
    const responsibilitiesScore = Math.min(0.28, countMatches(responsibilities, occupation.signals) * 0.08);
    const fullTextAgreementScore = Math.min(0.16, countMatches(text, occupation.signals) * 0.025);
    const requiredSkillsScore = Math.min(
      0.24,
      countMatches(required, occupation.signals) * 0.07 +
        skills.filter(
          (skill) =>
            skill.roleRelevance === "core" &&
            occupation.skills.some((label) => hasRoleTextMatch(skill.displayLabel, label))
        ).length *
          0.05
    );
    const preferredSkillsScore = Math.min(0.1, countMatches(preferred, occupation.signals) * 0.03);
    const matchingOccupationCandidates = occupationCandidates.filter((candidate) =>
      occupationCandidateSupportsRole(candidate, occupation)
    );
    const benchmarkAgreement = Math.min(
      0.12,
      matchingOccupationCandidates.reduce((sum, candidate) => sum + candidate.score * 0.05, 0)
    );
    const negativeEvidence = negativeEvidenceFor(occupation.id, text, required, preferred);
    const confidence = clamp(
      titleScore +
        responsibilitiesScore +
        requiredSkillsScore +
        preferredSkillsScore +
        fullTextAgreementScore +
        benchmarkAgreement -
        negativeEvidence
    );
    const evidence = evidenceFor({
      occupation,
      title,
      responsibilities,
      required,
      preferred,
    });
    return {
      internalRoleFamily: occupation.family,
      internalSpecialization: occupation.specialization,
      displayTitle: occupation.title,
      confidence,
      status: confidence >= 0.68 ? "matched" : confidence >= 0.42 ? "ambiguous" : "insufficient_evidence",
      evidence,
      escoOccupationIds: matchingOccupationCandidates
        .filter((candidate) => candidate.provider === "esco")
        .map((candidate) => candidate.externalId),
      onetOccupationCodes: matchingOccupationCandidates
        .filter((candidate) => candidate.provider === "onet")
        .map((candidate) => candidate.externalId),
      scoreBreakdown: {
        title: round(titleScore),
        responsibilities: round(responsibilitiesScore + fullTextAgreementScore),
        requiredSkills: round(requiredSkillsScore),
        preferredSkills: round(preferredSkillsScore),
        benchmarkAgreement: round(benchmarkAgreement),
        negativeEvidence: round(negativeEvidence),
      },
    } satisfies RoleCandidateMatch;
  })
    .filter((candidate) => candidate.confidence > 0.08)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);

  if (!candidates.length) {
    return [
      {
        internalRoleFamily: "Other",
        internalSpecialization: "Generalist Software Engineering",
        displayTitle: "Generalist Software Developer",
        confidence: 0.34,
        status: "insufficient_evidence",
        evidence: [],
        escoOccupationIds: [],
        onetOccupationCodes: [],
        scoreBreakdown: {
          title: 0,
          responsibilities: 0,
          requiredSkills: 0,
          preferredSkills: 0,
          benchmarkAgreement: 0,
          negativeEvidence: 0,
        },
      },
    ];
  }

  if (candidates[1] && candidates[0].confidence - candidates[1].confidence < 0.12) {
    candidates[0] = { ...candidates[0], status: "ambiguous" };
  }
  return candidates;
}

function occupationCandidateSupportsRole(
  candidate: OccupationCandidate,
  occupation: (typeof NEDA_OCCUPATIONS)[number]
) {
  if (candidate.metadata?.family === occupation.family) return true;
  const labels = [candidate.preferredLabel, candidate.matchedLabel ?? ""].filter(Boolean);
  return labels.some(
    (label) =>
      hasRoleTextMatch(label, occupation.title) ||
      occupation.aliases.some((alias) => hasRoleTextMatch(label, alias)) ||
      occupation.signals.some((signal) => hasRoleTextMatch(label, signal))
  );
}

function negativeEvidenceFor(
  occupationId: string,
  text: string,
  required: string,
  preferred: string
) {
  if (
    occupationId === "neda-java-spring-backend" &&
    /javascript|react|next(?:\.js|js)?|node(?:\.js)?|nest(?:\.js|js)?/i.test(text) &&
    !/\bjava\b|spring boot|spring data jpa|\bjpa\b/i.test(text)
  ) {
    return 0.24;
  }
  if (occupationId === "neda-javascript-fullstack" && isFrontendHeavyRole(text, required, preferred)) {
    return 0.58;
  }
  if (occupationId === "neda-dba" && !/database administrator|\bdba\b/i.test(text)) {
    return hasRoleTextMatch(text, "sql") || hasRoleTextMatch(text, "database") ? 0.28 : 0.18;
  }
  if (occupationId === "neda-frontend" && /çalışmaya istekli|willing to learn/i.test(text)) {
    return 0.14;
  }
  if (occupationId === "neda-devops-sre" && !/devops|sre|on-call|incident|deployment/i.test(required)) {
    return /cloud|ci\/cd|docker/i.test(preferred) ? 0.18 : 0.08;
  }
  if (occupationId === "neda-ai-code-evaluation" && !/code evaluation|code review|ai-generated/i.test(text)) {
    return hasRoleTextMatch(text, "ai") ? 0.18 : 0;
  }
  return 0;
}

function isFrontendHeavyRole(text: string, required: string, preferred: string) {
  const frontendHeavyMarker = /90\s*(?:percent|%)\s+react|frontend[-\s]+heavy/i.test(text);
  const frontendSignals = countMatches([text, required].join(" "), [
    "react",
    "component",
    "ui state",
    "browser rendering",
    "form validation",
    "frontend debugging",
  ]);
  const strongBackendSignals = countMatches([text, required].join(" "), [
    "backend architecture",
    "backend development",
    "nestjs",
    "restful api development",
    "database operations",
  ]);
  const backendOnlyPreferredOrBasic =
    /node(?:\.js)?.{0,80}(preferred|basic|familiarity)/i.test(preferred) ||
    /preferred[:\s].{0,160}(node(?:\.js)?|basic api familiarity|api familiarity)/i.test(text);
  return frontendHeavyMarker || (frontendSignals >= 4 && strongBackendSignals === 0 && backendOnlyPreferredOrBasic);
}

function evidenceFor({
  occupation,
  title,
  responsibilities,
  required,
  preferred,
}: {
  occupation: (typeof NEDA_OCCUPATIONS)[number];
  title: string;
  responsibilities: string;
  required: string;
  preferred: string;
}): EvidenceItem[] {
  const evidence: EvidenceItem[] = [];
  const titleSignal = [...occupation.aliases, occupation.title].find((signal) =>
    hasRoleTextMatch(title, signal)
  );
  if (titleSignal) {
    evidence.push({
      origin: "job_title",
      value: titleSignal,
      weight: 0.35,
      quote: textWindow(title, titleSignal),
    });
  }
  const responsibilitySignal = occupation.signals.find((signal) =>
    hasRoleTextMatch(responsibilities, signal)
  );
  if (responsibilitySignal) {
    evidence.push({
      origin: "job_responsibility",
      value: responsibilitySignal,
      weight: 0.28,
      quote: textWindow(responsibilities, responsibilitySignal),
    });
  }
  const requiredSignal = occupation.signals.find((signal) =>
    hasRoleTextMatch(required, signal)
  );
  if (requiredSignal) {
    evidence.push({
      origin: "job_required_skill",
      value: requiredSignal,
      weight: 0.24,
      quote: textWindow(required, requiredSignal),
    });
  }
  const preferredSignal = occupation.signals.find((signal) =>
    hasRoleTextMatch(preferred, signal)
  );
  if (preferredSignal) {
    evidence.push({
      origin: "job_preferred_skill",
      value: preferredSignal,
      weight: 0.1,
      quote: textWindow(preferred, preferredSignal),
    });
  }
  return evidence;
}

function clamp(value: number) {
  return Math.max(0, Math.min(0.99, round(value)));
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
