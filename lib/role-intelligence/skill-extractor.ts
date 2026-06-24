import {
  classifyRoleRelevance,
  parseQualifierContext,
} from "@/lib/role-intelligence/qualifiers";
import type { JobPostSection } from "@/lib/role-intelligence/sectioner";
import { sectionForQuote } from "@/lib/role-intelligence/sectioner";
import {
  hasRoleTextMatch,
  normalizeRoleText,
  stableKey,
  textWindow,
  uniqueStrings,
} from "@/lib/role-intelligence/text";
import type { RoleSkillAssessment } from "@/lib/role-intelligence/types";

type SkillPattern = {
  label: string;
  aliases: string[];
  roleFamilies: string[];
};

const SKILL_PATTERNS: SkillPattern[] = [
  { label: "Java 11+ / Java 17+", aliases: ["java 11", "java 17", "java"], roleFamilies: ["Backend"] },
  { label: "JavaScript ecosystem", aliases: ["javascript ecosystem", "javascript"], roleFamilies: ["Full-stack", "Frontend"] },
  { label: "Spring Boot", aliases: ["spring boot"], roleFamilies: ["Backend"] },
  { label: "Spring Data JPA", aliases: ["spring data jpa", "jpa"], roleFamilies: ["Backend"] },
  { label: "REST API", aliases: ["rest api", "restful", "api"], roleFamilies: ["Backend", "Full-stack"] },
  { label: "MSSQL / relational database", aliases: ["mssql", "relational database", "relational databases", "sql server"], roleFamilies: ["Full-stack", "Backend"] },
  { label: "Database experience", aliases: ["postgresql", "mysql", "mongodb", "sql", "nosql", "database"], roleFamilies: ["Backend", "Data/Analytics"] },
  { label: "OOP / problem solving", aliases: ["oop", "object oriented", "problem solving", "problem çözme"], roleFamilies: ["Backend", "Other"] },
  { label: "Clean Code", aliases: ["clean code"], roleFamilies: ["Backend", "Frontend", "Full-stack"] },
  { label: "Design Patterns awareness", aliases: ["design patterns"], roleFamilies: ["Backend", "Full-stack"] },
  { label: "Unit Testing awareness", aliases: ["unit testing", "junit", "mockito"], roleFamilies: ["Backend", "QA/Test Automation"] },
  { label: "Docker", aliases: ["docker"], roleFamilies: ["DevOps/Platform", "Backend"] },
  { label: "Git", aliases: ["git"], roleFamilies: ["Backend", "Frontend", "Full-stack"] },
  { label: "CI/CD", aliases: ["ci/cd", "ci-cd", "continuous integration"], roleFamilies: ["DevOps/Platform", "Backend"] },
  { label: "Microservices", aliases: ["microservice", "mikroservis"], roleFamilies: ["Backend"] },
  { label: "AWS/Azure", aliases: ["aws", "azure"], roleFamilies: ["DevOps/Platform", "Backend"] },
  { label: "React / Angular / Vue.js", aliases: ["react", "angular", "vue", "vue.js"], roleFamilies: ["Frontend", "Full-stack"] },
  { label: "React.js", aliases: ["react.js", "react"], roleFamilies: ["Frontend", "Full-stack"] },
  { label: "Next.js", aliases: ["next.js", "nextjs"], roleFamilies: ["Frontend", "Full-stack"] },
  { label: "NestJS", aliases: ["nestjs", "nest.js"], roleFamilies: ["Backend", "Full-stack"] },
  { label: "HTML", aliases: ["html"], roleFamilies: ["Frontend", "Full-stack"] },
  { label: "CSS", aliases: ["css"], roleFamilies: ["Frontend", "Full-stack"] },
  { label: "Responsive UI development", aliases: ["responsive ui", "responsive ui development", "responsive"], roleFamilies: ["Frontend", "Full-stack"] },
  { label: "UI state", aliases: ["ui state", "component state", "loading state"], roleFamilies: ["Frontend"] },
  { label: "Node.js", aliases: ["node.js", "node"], roleFamilies: ["Backend", "Full-stack"] },
  { label: "Frontend and backend feature development", aliases: ["frontend and backend", "frontend, backend", "end-to-end development"], roleFamilies: ["Full-stack"] },
  { label: "Third-party service integrations", aliases: ["third-party service", "third party service", "service integrations"], roleFamilies: ["Full-stack", "Backend"] },
  { label: "Query optimization", aliases: ["query optimization", "query optimizations"], roleFamilies: ["Full-stack", "Backend", "Data/Analytics"] },
  { label: "Performance improvements", aliases: ["performance improvements", "performance improvement"], roleFamilies: ["Full-stack", "Backend", "Frontend"] },
  { label: "Technical English", aliases: ["technical documentation", "good command of english", "english"], roleFamilies: ["Full-stack", "Backend", "Frontend", "Other"] },
  { label: "Cross-functional collaboration", aliases: ["collaborate with product", "collaborative", "cross-functional"], roleFamilies: ["Full-stack", "Frontend", "Backend", "Other"] },
  { label: "AI-powered applications", aliases: ["ai-powered applications", "ai-powered", "ai powered"], roleFamilies: ["Full-stack", "Other"] },
  { label: "Vector DB", aliases: ["vector db", "vector database"], roleFamilies: ["Full-stack", "Other"] },
  { label: "Embeddings", aliases: ["embeddings", "embedding"], roleFamilies: ["Full-stack", "Other"] },
  { label: "RAG architecture", aliases: ["rag architecture", "rag"], roleFamilies: ["Full-stack", "Other"] },
  { label: "SQL analysis", aliases: ["sql", "query", "reporting", "dashboard"], roleFamilies: ["Data/Analytics"] },
  { label: "Metric definition", aliases: ["metric", "metrik", "kpi"], roleFamilies: ["Data/Analytics"] },
  { label: "Data quality", aliases: ["data quality", "veri kalitesi"], roleFamilies: ["Data/Analytics"] },
  { label: "Cloud", aliases: ["cloud", "kubernetes", "k8s"], roleFamilies: ["DevOps/Platform"] },
  { label: "Observability", aliases: ["observability", "monitoring", "grafana", "prometheus", "alert"], roleFamilies: ["DevOps/Platform"] },
  { label: "Deployment", aliases: ["deployment", "rollback", "release"], roleFamilies: ["DevOps/Platform"] },
  { label: "Database administration", aliases: ["database administrator", "dba", "backup", "recovery", "replication"], roleFamilies: ["DevOps/Platform"] },
  { label: "Code review", aliases: ["code review", "kod inceleme"], roleFamilies: ["Other", "Backend", "Frontend"] },
  { label: "Debugging", aliases: ["debugging", "debug", "hata ayıklama"], roleFamilies: ["Other", "Backend", "Frontend", "QA/Test Automation"] },
  { label: "Edge-case analysis", aliases: ["edge-case", "edge case"], roleFamilies: ["Other"] },
  { label: "Test reasoning", aliases: ["test", "validation", "doğrulama", "dogrulama"], roleFamilies: ["Other", "QA/Test Automation", "Backend"] },
  { label: "Technical feedback writing", aliases: ["technical feedback", "feedback writing", "feedback"], roleFamilies: ["Other"] },
  { label: "Multi-language code comparison", aliases: ["multi-language", "multiple languages", "çok dilli kod"], roleFamilies: ["Other"] },
  { label: "Product discovery", aliases: ["product discovery", "discovery"], roleFamilies: ["Other"] },
  { label: "Roadmap / prioritization", aliases: ["roadmap", "prioritization", "önceliklendirme"], roleFamilies: ["Other"] },
  { label: "Stakeholder management", aliases: ["stakeholder", "paydaş"], roleFamilies: ["Other"] },
  { label: "Test automation", aliases: ["test automation", "selenium", "cypress", "playwright"], roleFamilies: ["QA/Test Automation"] },
  { label: "Support triage", aliases: ["technical support", "ticket", "triage", "configuration"], roleFamilies: ["Other"] },
];

export function extractRoleSkills({
  text,
  sections,
  roleFamily,
}: {
  text: string;
  sections: JobPostSection[];
  roleFamily: string;
}): RoleSkillAssessment[] {
  const found: RoleSkillAssessment[] = [];
  for (const pattern of SKILL_PATTERNS) {
    const alias = pattern.aliases.find((candidate) => hasRoleTextMatch(text, candidate));
    if (!alias) continue;
    const quote = textWindow(text, alias);
    const sourceSection =
      inferSourceSection(quote, alias) ??
      sections.find((section) => hasRoleTextMatch(section.text, alias))?.section ??
      sectionForQuote(sections, quote);
    const qualifier = parseQualifierContext(quote, sourceSection, alias);
    const roleCritical = pattern.roleFamilies.some(
      (family) => family === roleFamily || (roleFamily === "Other" && family === "Other")
    );
    let roleRelevance = classifyRoleRelevance({
      sourceSection,
      requirementType: qualifier.requirementType,
      roleFamily,
      isRoleCritical: roleCritical,
    });
    if (isSupportingToolingContext(pattern.label, roleFamily, quote)) {
      roleRelevance = "supporting";
    }
    if (isOptionalAiContext(pattern.label, quote)) {
      roleRelevance = "preferred";
    }
    const alternatives = qualifier.alternatives.length
      ? qualifier.alternatives
      : pattern.label === "Database experience" && /postgresql|mysql|mongodb|nosql/i.test(quote)
        ? ["relational_database", "document_database"]
        : [];
    const groupId =
      qualifier.groupId ??
      (pattern.label === "Database experience" && alternatives.length
        ? "database_experience"
        : undefined);
    found.push({
      id: stableKey(pattern.label),
      sourceText: alias,
      displayLabel: pattern.label,
      normalizedKey: stableKey(pattern.label),
      sourceSection,
      evidenceStatus: "explicit",
      requirementType: qualifier.requirementType,
      roleRelevance,
      confidence: roleRelevance === "core" ? 0.88 : roleRelevance === "preferred" ? 0.72 : 0.68,
      groupId,
      alternatives,
      escoSkillIds: [],
      onetElementIds: [],
      shouldDriveScenario: roleRelevance === "core",
      canBeFollowUp: roleRelevance === "supporting" || roleRelevance === "preferred",
      requiresCompanyApproval:
        roleRelevance !== "core" ||
        qualifier.requirementType === "alternative" ||
        qualifier.requirementType === "at_least_one",
      sourceSpans: [{ quote, section: sourceSection }],
    });
  }
  return dedupeSkills(found);
}

export function addBenchmarkOnlySkills({
  skills,
  benchmarkSkills,
}: {
  skills: RoleSkillAssessment[];
  benchmarkSkills: string[];
}) {
  const existing = new Set(skills.map((skill) => skill.normalizedKey));
  const additions: RoleSkillAssessment[] = [];
  for (const label of uniqueStrings(benchmarkSkills).slice(0, 8)) {
    const key = stableKey(label);
    if (existing.has(key)) continue;
    additions.push({
      id: `benchmark_${key}`,
      sourceText: label,
      displayLabel: label,
      normalizedKey: key,
      sourceSection: "unknown",
      evidenceStatus: "benchmark_only",
      requirementType: "mentioned",
      roleRelevance: "not_assessment_critical",
      confidence: 0.45,
      escoSkillIds: [],
      onetElementIds: [],
      shouldDriveScenario: false,
      canBeFollowUp: true,
      requiresCompanyApproval: true,
      sourceSpans: [],
    });
  }
  return [...skills, ...additions];
}

function dedupeSkills(skills: RoleSkillAssessment[]) {
  const byKey = new Map<string, RoleSkillAssessment>();
  for (const skill of skills) {
    const existing = byKey.get(skill.normalizedKey);
    if (!existing || rankRelevance(skill.roleRelevance) > rankRelevance(existing.roleRelevance)) {
      byKey.set(skill.normalizedKey, skill);
    }
  }
  return [...byKey.values()];
}

function rankRelevance(value: RoleSkillAssessment["roleRelevance"]) {
  return {
    not_assessment_critical: 0,
    preferred: 1,
    supporting: 2,
    core: 3,
  }[value];
}

function isOptionalAiContext(label: string, quote: string) {
  if (!/AI-powered|Vector DB|Embeddings|RAG/i.test(label)) return false;
  return /interest|interested|when required|hands-on experience/i.test(quote);
}

function isSupportingToolingContext(label: string, roleFamily: string, quote: string) {
  return (
    label === "Node.js" &&
    roleFamily === "Frontend" &&
    /tooling|bff|not backend ownership|familiarity|awareness/i.test(quote)
  );
}

function inferSourceSection(
  text: string,
  alias: string
): RoleSkillAssessment["sourceSection"] | undefined {
  const normalized = normalizeRoleText(text);
  const aliasIndex = normalized.indexOf(normalizeRoleText(alias));
  const beforeAlias = aliasIndex >= 0 ? normalized.slice(0, aliasIndex) : normalized;
  const nearest = [
    { section: "preferred" as const, index: lastHeadingIndex(beforeAlias, ["preferred", "nice to have"]) },
    { section: "required" as const, index: lastHeadingIndex(beforeAlias, ["requirements", "required", "qualifications", "aranan nitelikler", "nitelikler", "zorunlu", "must"]) },
    { section: "responsibilities" as const, index: lastHeadingIndex(beforeAlias, ["responsibilities", "sorumluluklar", "sorumluluk", "gorevler", "gorev", "görevler", "görev", "what you will do"]) },
    { section: "role_summary" as const, index: lastHeadingIndex(beforeAlias, ["pozisyon", "position", "role", "rol"]) },
    { section: "company_description" as const, index: lastHeadingIndex(beforeAlias, ["about", "company", "firma", "sirket", "şirket"]) },
  ]
    .filter((item) => item.index >= 0)
    .sort((a, b) => b.index - a.index)[0];
  if (nearest) return nearest.section;
  if (/requirements|required|qualifications|aranan nitelikler|zorunlu|must/i.test(text)) {
    return "required";
  }
  if (/responsibilities|sorumluluk|görev|gorev|what you will do/i.test(text)) {
    return "responsibilities";
  }
  return undefined;
}

function lastHeadingIndex(text: string, headings: string[]) {
  return Math.max(...headings.map((heading) => text.lastIndexOf(heading)));
}
