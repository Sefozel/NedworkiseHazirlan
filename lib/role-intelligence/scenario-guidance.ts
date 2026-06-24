import { NEDA_OCCUPATIONS } from "@/lib/role-intelligence/internal-taxonomy";
import { uniqueStrings } from "@/lib/role-intelligence/text";
import type {
  ClarificationQuestion,
  RoleBenchmarkResult,
  RoleCandidateMatch,
  RoleIntelligenceWarning,
  RoleSkillAssessment,
  ScenarioGuidance,
  SeniorityAssessment,
} from "@/lib/role-intelligence/types";

export function buildBenchmarkResult({
  skills,
  benchmarkSkills,
}: {
  skills: RoleSkillAssessment[];
  benchmarkSkills: string[];
}): RoleBenchmarkResult {
  const explicit = new Set(
    skills
      .filter((skill) => skill.evidenceStatus !== "benchmark_only")
      .map((skill) => skill.normalizedKey)
  );
  return {
    alignedWithJobPost: skills
      .filter((skill) => skill.evidenceStatus !== "benchmark_only")
      .map((skill) => skill.displayLabel),
    jobPostSpecificOrSupporting: skills
      .filter((skill) => skill.roleRelevance === "supporting" || skill.roleRelevance === "preferred")
      .map((skill) => skill.displayLabel),
    benchmarkSuggestions: benchmarkSkills.filter(
      (skill) => !explicit.has(skill.toLocaleLowerCase("tr-TR"))
    ),
  };
}

export function buildScenarioGuidance({
  selectedRole,
  skills,
  seniority,
}: {
  selectedRole?: RoleCandidateMatch;
  skills: RoleSkillAssessment[];
  seniority: SeniorityAssessment;
}): ScenarioGuidance {
  const canonicalRole = selectedRole?.displayTitle ?? "Generalist Software Developer";
  const core = uniqueStrings(
    skills
      .filter(
        (skill) =>
          skill.roleRelevance === "core" &&
          skill.evidenceStatus !== "benchmark_only" &&
          !skill.requiresCompanyApproval
      )
      .map((skill) => skill.displayLabel)
  );
  const supporting = uniqueStrings(
    skills
      .filter((skill) => skill.roleRelevance === "supporting")
      .map((skill) => skill.displayLabel)
  );
  const preferred = uniqueStrings(
    skills
      .filter((skill) => skill.roleRelevance === "preferred")
      .map((skill) => skill.displayLabel)
  );
  const occupation = NEDA_OCCUPATIONS.find(
    (item) => item.title === canonicalRole || item.specialization === selectedRole?.internalSpecialization
  );
  const focusAreas = focusForRole(canonicalRole, core, occupation?.tasks ?? []);
  const avoidAreas = uniqueStrings(occupation?.avoid ?? defaultAvoidAreas(canonicalRole));
  const readiness = readinessFor({
    selectedRole,
    core,
    seniority,
    focusAreas,
  });

  return {
    canonicalRole,
    approvedCoreSkills: core,
    supportingSkills: supporting,
    preferredSkills: preferred,
    focusAreas,
    avoidAreas,
    recommendedScenarioTypes: [
      {
        type: scenarioTypeFor(canonicalRole),
        reason:
          "Role Intelligence yalnızca ilanda explicit veya firma onaylı core sinyalleri senaryo odağına taşır.",
        targetSkills: core.slice(0, 4),
      },
    ],
    artifactSuggestions: artifactSuggestionsFor(canonicalRole),
    complexity: {
      suggested:
        seniority.suggestedBand === "senior" || seniority.suggestedBand === "lead"
          ? "long"
          : seniority.suggestedBand === "junior" || seniority.suggestedBand === "junior_plus"
            ? "short"
            : "medium",
      confidence: seniority.confidence,
      rationale: "Kıdem resolver sonucu ve core skill sayısı birlikte kullanıldı.",
    },
    clarificationRequired: readiness !== "READY",
    readiness,
  };
}

export function buildWarnings({
  roleCandidates,
  skills,
  seniority,
}: {
  roleCandidates: RoleCandidateMatch[];
  skills: RoleSkillAssessment[];
  seniority: SeniorityAssessment;
}): RoleIntelligenceWarning[] {
  const warnings: RoleIntelligenceWarning[] = [];
  const [top, second] = roleCandidates;
  if (top?.status === "ambiguous" || (top && second && top.confidence - second.confidence < 0.12)) {
    warnings.push({
      code: "ambiguous_role_match",
      severity: "warning",
      message: "Rol eşleşmesi yakın alternatifler içeriyor; firma onayı önerilir.",
    });
  }
  if (skills.filter((skill) => skill.roleRelevance === "core").length > 7) {
    warnings.push({
      code: "overbroad_core_skills",
      severity: "warning",
      message: "Core skill sayısı yüksek; required/preferred ayrımı gözden geçirilmeli.",
    });
  }
  if (skills.some((skill) => skill.evidenceStatus === "benchmark_only")) {
    warnings.push({
      code: "benchmark_suggestions_require_approval",
      severity: "info",
      message: "Benchmark-only beceriler core yapılmadı; firma onayı olmadan senaryoyu sürmez.",
    });
  }
  if (seniority.requiresCompanyApproval) {
    warnings.push({
      code: "seniority_requires_approval",
      severity: "warning",
      message: "Kıdem sinyali belirsiz veya orta güvenli; firma onayı gerekir.",
    });
  }
  return warnings;
}

export function buildClarificationQuestions({
  selectedRole,
  skills,
  seniority,
}: {
  selectedRole?: RoleCandidateMatch;
  skills: RoleSkillAssessment[];
  seniority: SeniorityAssessment;
}): ClarificationQuestion[] {
  const questions: ClarificationQuestion[] = [];
  if (!selectedRole || selectedRole.status !== "matched") {
    questions.push({
      id: "confirm_role",
      topic: "role",
      question: "Bu ilanda ölçmek istediğiniz ana rol hangisi?",
      options: ["Backend aktif görev", "Frontend aktif görev", "Generalist software", "Firma karar verecek"],
      required: true,
    });
  }
  if (seniority.requiresCompanyApproval) {
    questions.push({
      id: "confirm_seniority",
      topic: "seniority",
      question: "Bu rol için beklenen kıdem seviyesi nedir?",
      options: ["Junior+", "Mid", "Mid+", "Senior"],
      required: true,
    });
  }
  if (skills.some((skill) => skill.groupId === "frontend_framework_group")) {
    questions.push({
      id: "frontend_supporting_or_core",
      topic: "skills",
      question: "Frontend framework beklentisi aktif görev mi, yoksa destekleyici esneklik sinyali mi?",
      options: ["Destekleyici", "Core", "Preferred"],
      required: false,
    });
  }
  if (skills.some((skill) => skill.displayLabel === "Microservices" || skill.displayLabel === "AWS/Azure")) {
    questions.push({
      id: "cloud_microservice_required",
      topic: "skills",
      question: "Microservice/cloud beklentisi zorunlu mu, yoksa tercih edilen ayrıştırıcı sinyal mi?",
      options: ["Preferred", "Supporting", "Core"],
      required: false,
    });
  }
  if (selectedRole?.internalRoleFamily === "Full-stack") {
    questions.push(
      {
        id: "fullstack_weighting",
        topic: "role",
        question: "Bu rolde frontend/backend ağırlığı nasıl olmalı?",
        options: ["Dengeli full-stack", "Frontend ağırlıklı", "Backend ağırlıklı"],
        required: false,
      },
      {
        id: "ai_rag_expectation",
        topic: "skills",
        question: "AI/RAG beklentisi core geliştirme mi, yoksa preferred/ayırt edici sinyal mi?",
        options: ["Preferred", "Supporting", "Core"],
        required: false,
      },
      {
        id: "database_expectation_scope",
        topic: "skills",
        question: "Database beklentisi uygulama seviyesi sorgu/optimizasyon mu?",
        options: ["Uygulama seviyesi", "DBA operasyonu değil", "Firma karar verecek"],
        required: false,
      },
      {
        id: "fullstack_scenario_focus",
        topic: "scenario",
        question: "Senaryoda full-stack feature, debugging, API tasarımı veya AI entegrasyon yaklaşımından hangisi öncelikli olsun?",
        options: ["Full-stack feature", "Debugging", "API tasarımı", "AI entegrasyonu"],
        required: false,
      }
    );
  }
  return questions;
}

function readinessFor({
  selectedRole,
  core,
  seniority,
  focusAreas,
}: {
  selectedRole?: RoleCandidateMatch;
  core: string[];
  seniority: SeniorityAssessment;
  focusAreas: string[];
}): ScenarioGuidance["readiness"] {
  if (!selectedRole || selectedRole.status === "insufficient_evidence") return "BLOCKED";
  if (core.length >= 2 && focusAreas.length >= 2 && !seniority.requiresCompanyApproval) {
    return "READY";
  }
  return "DRAFT_ALLOWED";
}

function focusForRole(role: string, core: string[], tasks: string[]) {
  return uniqueStrings([...tasks, ...core]).slice(0, 7);
}

function defaultAvoidAreas(role: string) {
  if (/full stack|full-stack/i.test(role)) {
    return [
      "Java backend",
      "DBA operations",
      "PostgreSQL/Patroni/HA",
      "backup/recovery",
      "replication administration",
      "database monitoring/on-call",
      "DevOps ownership",
      "ML model training",
      "frontend-only scenario",
      "backend-only scenario",
    ];
  }
  if (/backend/i.test(role)) {
    return ["DBA operations", "backup/recovery incident", "frontend-heavy scenario", "senior cloud architecture"];
  }
  if (/data analyst/i.test(role)) {
    return ["DBA operations", "database backup/recovery", "backend API ownership"];
  }
  return ["Benchmark-only skills as scenario core", "Unverified company operations"];
}

function scenarioTypeFor(role: string) {
  if (/full stack|full-stack/i.test(role)) return "Role-aware full-stack code/debugging scenario";
  if (/backend/i.test(role)) return "Role-aware backend code/debugging scenario";
  if (/data/i.test(role)) return "Role-aware data analysis scenario";
  if (/frontend/i.test(role)) return "Role-aware frontend debugging scenario";
  if (/devops|sre/i.test(role)) return "Role-aware reliability scenario";
  return "Role-aware technical evidence scenario";
}

function artifactSuggestionsFor(role: string) {
  if (/full stack|full-stack/i.test(role)) return ["UI component snippet", "API contract", "database access snippet", "validation test case"];
  if (/backend/i.test(role)) return ["small service snippet", "API contract", "validation test case"];
  if (/data/i.test(role)) return ["metric definition", "sample event table", "query output"];
  if (/frontend/i.test(role)) return ["component snippet", "API response sample", "state transition notes"];
  if (/code evaluation/i.test(role)) return ["AI-generated code snippet", "test expectations", "review rubric notes"];
  return ["role-specific problem brief", "evidence checklist"];
}
