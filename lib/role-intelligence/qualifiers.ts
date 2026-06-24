import { hasRoleTextMatch, normalizeRoleText } from "@/lib/role-intelligence/text";
import type { RoleSkillAssessment } from "@/lib/role-intelligence/types";

export type QualifierParseResult = {
  requirementType: RoleSkillAssessment["requirementType"];
  alternatives: string[];
  groupId?: string;
};

const REQUIRED = [
  "zorunlu",
  "gereklidir",
  "sahip olmak",
  "deneyimli",
  "must",
  "required",
  "strong experience",
  "proficient",
  "experience with",
  "çalışmış",
  "calismis",
];

const PREFERRED = [
  "tercihen",
  "avantajdır",
  "avantajdir",
  "artı değer",
  "arti deger",
  "nice to have",
  "preferred",
  "a plus",
  "bonus",
  "interest or hands-on experience",
  "interest in",
  "interested in",
  "when required",
];

const AWARENESS = [
  "farkındalığı olan",
  "farkindaligi olan",
  "bilgi sahibi",
  "temel bilgi",
  "familiar with",
  "awareness of",
  "basic knowledge",
];

const STRONG_AWARENESS = [
  "farkındalığı olan",
  "farkindaligi olan",
  "temel bilgi",
  "familiar with",
  "awareness of",
  "basic knowledge",
];

const WILLINGNESS = [
  "çalışmaya istekli",
  "calismaya istekli",
  "öğrenmeye açık",
  "ogrenmeye acik",
  "kendini geliştirmeye istekli",
  "willing to learn",
  "interested in working with",
];

export function parseQualifierContext(
  text: string,
  sourceSection: RoleSkillAssessment["sourceSection"],
  phrase: string
): QualifierParseResult {
  const windowText = sourceWindow(text, phrase);
  const parsedAlternatives = parseAlternatives(windowText);
  const alternatives = alternativesBelongToPhrase(phrase, parsedAlternatives)
    ? parsedAlternatives
    : [];
  const hasAlternatives = alternatives.length >= 2;
  const willingnessAfterPhrase = matchesAnyAfterPhrase(windowText, phrase, WILLINGNESS);

  if (
    sourceSection === "preferred" ||
    ((sourceSection === "unknown" || sourceSection === "role_summary") &&
      matchesAny(windowText, PREFERRED))
  ) {
    return { requirementType: "preferred", alternatives };
  }
  if (matchesAny(windowText, STRONG_AWARENESS)) {
    return {
      requirementType: "awareness",
      alternatives,
      groupId: hasAlternatives ? groupIdFor(alternatives) : undefined,
    };
  }
  if (
    matchesAny(windowText, WILLINGNESS) &&
    (!matchesAny(windowText, REQUIRED) || (hasAlternatives && willingnessAfterPhrase))
  ) {
    return {
      requirementType: "willingness",
      alternatives,
      groupId: hasAlternatives ? groupIdFor(alternatives) : undefined,
    };
  }
  if (hasAtLeastOne(windowText)) {
    return {
      requirementType: "at_least_one",
      alternatives,
      groupId: hasAlternatives ? groupIdFor(alternatives) : undefined,
    };
  }
  if (hasAlternatives) {
    return {
      requirementType: "alternative",
      alternatives,
      groupId: hasAlternatives ? groupIdFor(alternatives) : undefined,
    };
  }
  if (sourceSection === "required" || matchesAny(windowText, REQUIRED)) {
    return { requirementType: "required", alternatives };
  }
  if (matchesAny(windowText, AWARENESS)) {
    return {
      requirementType: "awareness",
      alternatives,
      groupId: hasAlternatives ? groupIdFor(alternatives) : undefined,
    };
  }
  if (matchesAny(windowText, WILLINGNESS) && willingnessAfterPhrase) {
    return {
      requirementType: "willingness",
      alternatives,
      groupId: hasAlternatives ? groupIdFor(alternatives) : undefined,
    };
  }
  if (/\b(veya|ya da|or|either)\b/i.test(windowText)) {
    return {
      requirementType: "alternative",
      alternatives,
      groupId: hasAlternatives ? groupIdFor(alternatives) : undefined,
    };
  }
  return { requirementType: "mentioned", alternatives: [] };
}

export function classifyRoleRelevance({
  sourceSection,
  requirementType,
  roleFamily,
  isRoleCritical,
  benchmarkOnly = false,
}: {
  sourceSection: RoleSkillAssessment["sourceSection"];
  requirementType: RoleSkillAssessment["requirementType"];
  roleFamily: string;
  isRoleCritical: boolean;
  benchmarkOnly?: boolean;
}): RoleSkillAssessment["roleRelevance"] {
  if (benchmarkOnly) return "not_assessment_critical";
  if (sourceSection === "company_description" || sourceSection === "culture") {
    return "not_assessment_critical";
  }
  if (requirementType === "preferred") return "preferred";
  if (requirementType === "awareness" || requirementType === "willingness") {
    return "supporting";
  }
  if (requirementType === "alternative" || requirementType === "at_least_one") {
    return isRoleCritical ? "core" : "supporting";
  }
  if (
    isRoleCritical &&
    (sourceSection === "required" ||
      sourceSection === "responsibilities" ||
      requirementType === "required" ||
      requirementType === "mentioned")
  ) {
    return "core";
  }
  if (/backend|frontend|data|devops|qa/i.test(roleFamily) && isRoleCritical) {
    return "supporting";
  }
  return "supporting";
}

function matchesAny(text: string, values: string[]) {
  return values.some((value) => hasRoleTextMatch(text, value));
}

function matchesAnyAfterPhrase(text: string, phrase: string, values: string[]) {
  const normalizedText = normalizeRoleText(text);
  const phraseIndex = normalizedText.indexOf(normalizeRoleText(phrase));
  const afterPhrase = phraseIndex >= 0 ? normalizedText.slice(phraseIndex) : normalizedText;
  return values.some((value) => hasRoleTextMatch(afterPhrase, value));
}

function hasAtLeastOne(text: string) {
  return matchesAny(text, ["en az biri", "herhangi biri", "at least one", "one or more"]);
}

function parseAlternatives(text: string) {
  const candidates: string[] = [];
  const frontend = text.match(/\b(React|Angular|Vue(?:\.js)?)\b/gi);
  if (frontend && frontend.length >= 2) candidates.push(...frontend);
  const databases = text.match(/\b(PostgreSQL|MySQL|MongoDB|NoSQL|SQL)\b/gi);
  if (databases && databases.length >= 2) candidates.push(...databases);
  const languages = text.match(/\b(Java|Python|TypeScript|JavaScript|Go|C#)\b/g);
  if (languages && languages.length >= 2 && /\b(veya|ya da|or)\b/i.test(text)) {
    candidates.push(...languages);
  }
  return [...new Set(candidates.map(normalizeDisplayAlternative))];
}

function alternativesBelongToPhrase(phrase: string, alternatives: string[]) {
  if (!alternatives.length) return false;
  const normalizedPhrase = normalizeRoleText(phrase);
  return alternatives.some((alternative) => {
    const normalizedAlternative = normalizeRoleText(alternative);
    return (
      normalizedAlternative.includes(normalizedPhrase) ||
      normalizedPhrase.includes(normalizedAlternative) ||
      (normalizedAlternative === "relational database" && normalizedPhrase === "sql") ||
      (normalizedAlternative === "document database" && normalizedPhrase === "nosql")
    );
  });
}

function normalizeDisplayAlternative(value: string) {
  if (/vue/i.test(value)) return "Vue.js";
  if (/nosql/i.test(value)) return "document_database";
  if (/^sql$/i.test(value)) return "relational_database";
  return value;
}

function groupIdFor(alternatives: string[]) {
  const normalized = alternatives.map((item) => normalizeRoleText(item)).join("_");
  if (/react|angular|vue/.test(normalized)) return "frontend_framework_group";
  if (/postgresql|mysql|mongodb|relational|document/.test(normalized)) {
    return "database_experience";
  }
  return `alternative_${normalized.replace(/[^a-z0-9]+/g, "_")}`;
}

function sourceWindow(text: string, phrase: string) {
  const normalizedText = normalizeRoleText(text);
  const normalizedPhrase = normalizeRoleText(phrase);
  const index = normalizedText.indexOf(normalizedPhrase);
  if (index < 0) return text.slice(0, 180);
  return text.slice(Math.max(0, index - 90), Math.min(text.length, index + 140));
}
