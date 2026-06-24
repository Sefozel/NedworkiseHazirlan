import assert from "node:assert/strict";
import { buildJobAnalysisCreateData } from "@/lib/job-analysis-create-data";
import {
  jobAnalysisInputSchema,
  type JobAnalysisInput,
} from "@/lib/job-analysis";
import {
  aiDraftToImportAnalysis,
  buildAiFirstJobAnalysisOutput,
  buildAiJobAnalysisDraft,
  sourceHashForText,
  type AiJobPostImportAnalysis,
} from "@/lib/ai-job-analysis/draft";
import type { JobIntelligenceSnapshotOutput } from "@/lib/job-intelligence/schema";
import { JOB_INTELLIGENCE_SCHEMA_VERSION } from "@/lib/job-intelligence/types";
import { buildEvaluationPlanInput } from "@/lib/evaluation-framework/input";
import {
  approveEvaluationPlanDraft,
  buildManualEvaluationPlanDraft,
} from "@/lib/evaluation-framework/plan";

const JOB_TEXT = `We are looking for a Full Stack Developer who will take an active role in the end-to-end development of our software projects, including frontend, backend, and service-based solutions.

Key Qualifications:
Minimum 2 years of software development experience
Strong knowledge of the JavaScript ecosystem
Experience with React.js for frontend development
Strong knowledge of HTML, CSS, and responsive UI development
Experience with Node.js for backend development
Experience with Next.js and NestJS
Experience in RESTful API design, development, and integration processes
Experience with MSSQL or similar relational databases
Active experience using Git version control
Interest or hands-on experience in AI-powered applications, Vector DB, embeddings, or RAG architecture

What You Will Do:
Take part in frontend and backend development processes of web-based business applications
Develop new features in React.js, Next.js, Node.js, and NestJS-based projects
Work on RESTful API development, third-party service integrations, and backend architecture
Contribute to database operations, query optimizations, and performance improvements
Take responsibility in the development of AI-powered features and integrations
Work with Vector DB, embeddings, and RAG-based solutions when required`;

function main() {
  const draft = buildAiJobAnalysisDraft({
    output: fullStackOpenAiOutput(),
    analysisRunId: "ai_first_fullstack_smoke",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-24T12:10:00.000Z",
    sourceHash: sourceHashForText(JOB_TEXT),
  });
  const importAnalysis = aiDraftToImportAnalysis({
    draft,
    accountCompanyName: "NEDA Test Company",
    canUseImportedContextOverride: false,
  });

  assert.equal(importAnalysis.role.title.value, "Full Stack Developer");
  assert.equal(importAnalysis.role.family.value, "Full-stack");
  assert.match(importAnalysis.role.specialization.value ?? "", /JavaScript|React|Node/i);
  assert.notEqual(importAnalysis.role.family.value, "DevOps/Platform");
  assert.notEqual(importAnalysis.role.specialization.value, "Database Administration / DBA");
  assert.equal(importAnalysis.role.seniority.value, "Junior+");
  assert.ok(importAnalysis.role.seniority.sourceSnippet?.includes("Minimum 2 years"));

  const core = importAnalysis.requiredQualifications.value ?? [];
  for (const expected of ["JavaScript ecosystem", "React.js", "Next.js", "Node.js", "NestJS", "RESTful API design/development/integration", "MSSQL / relational database experience"]) {
    assert.ok(core.includes(expected), `${expected} should be core`);
  }
  const preferred = importAnalysis.preferredQualifications.value ?? [];
  for (const expected of ["AI-powered applications", "Vector DB", "embeddings", "RAG architecture"]) {
    assert.ok(preferred.includes(expected), `${expected} should remain preferred/differentiator`);
  }

  const parsed = jobAnalysisInputSchema.parse(buildInput(importAnalysis));
  const built = buildAiFirstJobAnalysisOutput(parsed);
  const createData = buildJobAnalysisCreateData({
    companyProfileId: "company_fullstack_ai_first",
    input: parsed,
    analysisOutput: built.analysisOutput,
    scenarioBrief: built.scenarioBrief,
  });

  const primaryScope = JSON.stringify({
    roleFamily: built.scenarioBrief.roleFamily,
    jobTitle: built.scenarioBrief.jobTitle,
    testedSkills: built.scenarioBrief.testedSkills,
    scenarioContext: built.scenarioBrief.scenarioContext,
    recommendedScenarioType: built.scenarioBrief.recommendedScenarioType,
  });
  assert.match(primaryScope, /Full-stack|React|Next\.js|Node\.js|NestJS|RESTful API|MSSQL/);
  assert.doesNotMatch(primaryScope, /Java Backend|DBA|Patroni|HA cluster|backup\/recovery|replication|PostgreSQL monitoring|DevOps\/Platform/i);
  assert.ok(built.scenarioBrief.approvedEvaluationPlan?.measurementAreaIds.includes("api_service_behavior"));
  assert.ok(built.scenarioBrief.scenarioContext.includes("onaylı değerlendirme planı"));
  assert.ok(String(createData.aiJobAnalysisDraftJson).includes("Full Stack Developer"));
  assert.equal("roleIntelligenceSnapshotJson" in createData, false);

  console.log(
    JSON.stringify(
      {
        ok: true,
        selectedRole: importAnalysis.role.title.value,
        roleFamily: importAnalysis.role.family.value,
        specialization: importAnalysis.role.specialization.value,
        seniority: importAnalysis.role.seniority.value,
        core,
        preferred,
        focus: built.scenarioBrief.aiJobAnalysisDraft?.focus,
        avoid: built.scenarioBrief.aiJobAnalysisDraft?.avoidAsPrimary,
        wrongRoleContamination: 0,
      },
      null,
      2
    )
  );
}

function buildInput(importAnalysis: AiJobPostImportAnalysis): JobAnalysisInput {
  const prefill = importAnalysis.prefill;
  const input: JobAnalysisInput = {
    companyName: "NEDA Test Company",
    sector: prefill.sector ?? "Other",
    productType: prefill.productType ?? "Web-based business applications",
    targetUsers: prefill.targetUsers ?? "Product and development teams",
    companyDescription: nonEmpty(prefill.companyDescription, "Software product team context."),
    realBusinessProblems: prefill.realBusinessProblems ?? "Full-stack feature behavior and API/data flow",
    jobTitle: prefill.jobTitle ?? "Full Stack Developer",
    roleFamily: prefill.roleFamily ?? "Full-stack",
    seniority: prefill.seniority ?? "Junior+",
    jobPostText: prefill.jobPostText ?? JOB_TEXT,
    firstMonthResponsibilities: prefill.firstMonthResponsibilities ?? "React/Next.js and Node.js/NestJS feature work",
    successDefinition: prefill.successDefinition ?? "Aday full-stack feature, API ve data access kararlarını açıklayabilmelidir.",
    techStack: split(prefill.techStackText),
    mustHaveSkills: split(prefill.mustHaveSkillsText),
    niceToHaveSkills: split(prefill.niceToHaveSkillsText),
    criticalSkillAreas: prefill.criticalSkillAreas ?? ["API ve veri akışı", "Kod kalitesi ve mimari ayrım"],
    evaluationPriorities: prefill.evaluationPriorities ?? ["Kalite", "Teknik iletişim"],
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit: "20 dakika",
    scenarioPreference: "Ürün/veri akışı senaryosu",
    wantsCustomScenario: false,
    customScenarioText: "",
    customScenarioGoal: "",
    englishModuleEnabled: false,
    englishModuleUseCases: [],
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    practicalHiringInfo: {
      location: "",
      workModel: "",
      salaryMin: undefined,
      salaryMax: undefined,
      salaryCurrency: "TRY",
      startDateType: "",
      startDate: "",
      onCallExpectation: "",
    },
    importContext: {
      importedCompanyName: "",
      originalSectorLabel: importAnalysis.importContext.originalSectorLabel ?? "",
      canonicalSector: importAnalysis.importContext.canonicalSector ?? "Other",
      sectorMappingReason: importAnalysis.importContext.sectorMappingReason ?? "",
      scenarioFocus: "",
      useImportedCompanyContext: false,
    },
    aiJobAnalysisDraft: importAnalysis.aiDraft,
    aiJobAnalysisRunId: importAnalysis.aiDraft.analysisRunId,
  };
  return withApprovedPlan(input);
}

function withApprovedPlan(input: JobAnalysisInput): JobAnalysisInput {
  const aiDraft = input.aiJobAnalysisDraft as AiJobPostImportAnalysis["aiDraft"] | undefined;
  const planInput = buildEvaluationPlanInput({
    approvedJobAnalysisId: "pending-job-analysis",
    jobTitle: input.jobTitle,
    roleFamily: input.roleFamily,
    specialization: aiDraft?.role.specialization.value ?? null,
    seniority: input.seniority,
    sector: input.sector,
    productType: input.productType,
    targetUsers: input.targetUsers,
    realJobProblem: input.realBusinessProblems,
    responsibilities: input.firstMonthResponsibilities,
    coreSkills: input.mustHaveSkills,
    supportingSkills: input.techStack,
    preferredSkills: input.niceToHaveSkills,
    evaluationIntent: "balanced_evidence",
    model: "test-model",
  });
  const draft = buildManualEvaluationPlanDraft({
    input: planInput,
    model: "test-model",
    planRunId: "fullstack-ui-plan",
  });
  return {
    ...input,
    evaluationIntent: "balanced_evidence",
    aiEvaluationPlanDraft: draft,
    approvedEvaluationPlan: approveEvaluationPlanDraft({
      draft,
      approvedJobAnalysisId: "pending-job-analysis",
      approvedBy: "test",
    }),
  };
}

function fullStackOpenAiOutput(): JobIntelligenceSnapshotOutput {
  const ev = (sourceSpanId: string, quote: string) => ({
    sourceSpanId,
    quote,
    rationale: "Fixture quote from JavaScript Full Stack posting.",
  });
  const text = (value: string | null, quote = value ?? "") => ({
    value,
    status: value ? "explicit" as const : "missing" as const,
    confidence: value ? 0.92 : 0,
    evidence: value ? [ev("S0001", quote)] : [],
    requiresCompanyApproval: false,
  });
  const list = (values: string[], quote: string) => ({
    values,
    status: "explicit" as const,
    confidence: 0.88,
    evidence: [ev("S0008", quote)],
    requiresCompanyApproval: false,
  });
  const candidate = (
    displayLabel: string,
    roleFamily: JobIntelligenceSnapshotOutput["roleFrame"]["primaryRole"]["roleFamily"],
    confidence: number,
    specialization: string | null
  ) => ({
    canonicalLabel: displayLabel.toLowerCase().replace(/\s+/g, "_"),
    displayLabel,
    roleFamily,
    specialization,
    confidence,
    evidence: [ev("S0001", "Full Stack Developer")],
  });
  const signal = (label: string, quote: string) => ({
    label,
    confidence: 0.88,
    evidence: [ev("S0009", quote)],
  });
  const skill = (
    displayLabel: string,
    relevance: JobIntelligenceSnapshotOutput["skills"]["core"][number]["relevance"],
    requirementType: JobIntelligenceSnapshotOutput["skills"]["core"][number]["requirementType"],
    quote: string,
    confidence = 0.88
  ) => ({
    canonicalLabel: displayLabel.toLowerCase().replace(/[^\w]+/g, "_"),
    displayLabel,
    requirementType,
    relevance,
    confidence,
    evidence: [ev("S0005", quote)],
    requiresCompanyApproval: relevance !== "core",
  });

  return {
    schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
    detectedLanguage: "en",
    conciseSummary: "JavaScript Full Stack Developer role spanning React/Next.js frontend and Node.js/NestJS backend API work.",
    company: {
      postingCompanyName: text(null),
      sector: text(null),
      productType: text("web-based business applications", "web-based business applications"),
      targetUsers: list(["product users", "internal teams"], "web-based business applications"),
      companyDescription: text(null),
      accountCompanyConflict: { hasConflict: false, description: null, evidence: [] },
    },
    employment: {
      jobType: text(null),
      contractType: text(null),
      location: text(null),
      workModel: text(null),
      compensation: {
        minimum: null,
        maximum: null,
        currency: null,
        period: null,
        grossOrNet: "unknown",
        status: "missing",
        confidence: 0,
        evidence: [],
      },
    },
    roleFrame: {
      explicitTitle: text("Full Stack Developer", "Full Stack Developer"),
      primaryRole: candidate("Full Stack Developer", "full_stack", 0.94, "JavaScript Full Stack / React + Node.js/NestJS"),
      alternativeRoles: [
        candidate("Frontend-leaning Full Stack Developer", "full_stack", 0.72, "React/Next.js"),
        candidate("Backend JavaScript Developer", "backend", 0.66, "Node.js/NestJS"),
      ],
      seniority: {
        suggestedBand: "junior_plus",
        alternatives: ["mid"],
        confidence: 0.76,
        evidence: [ev("S0003", "Minimum 2 years of software development experience")],
        requiresCompanyApproval: true,
      },
      primaryResponsibilities: [
        signal("End-to-end full-stack feature development", "frontend and backend development processes"),
        signal("React/Next.js UI behavior", "React.js, Next.js"),
        signal("Node.js/NestJS API flow", "Node.js and NestJS-based projects"),
        signal("REST API integration", "RESTful API development"),
        signal("MSSQL relational data access", "MSSQL or similar relational databases"),
      ],
      implementationSurfaces: [
        signal("Frontend", "React.js for frontend development"),
        signal("Backend", "Node.js for backend development"),
        signal("Data access", "MSSQL or similar relational databases"),
      ],
      supportSignals: [signal("Git", "Git version control")],
      preferredDepth: [
        signal("AI feature integration", "AI-powered applications, Vector DB, embeddings, or RAG architecture"),
      ],
      domainContext: [],
      avoidAsPrimary: [
        "Java backend",
        "DBA operations",
        "PostgreSQL/Patroni/HA",
        "backup/recovery",
        "replication administration",
        "DevOps ownership",
        "ML model training",
      ],
    },
    skills: {
      core: [
        skill("JavaScript ecosystem", "core", "required", "Strong knowledge of the JavaScript ecosystem"),
        skill("React.js", "core", "required", "Experience with React.js"),
        skill("Next.js", "core", "required", "Experience with Next.js"),
        skill("Node.js", "core", "required", "Experience with Node.js"),
        skill("NestJS", "core", "required", "Experience with NestJS"),
        skill("HTML", "core", "required", "HTML, CSS"),
        skill("CSS", "core", "required", "HTML, CSS"),
        skill("Responsive UI development", "core", "required", "responsive UI development"),
        skill("RESTful API design/development/integration", "core", "required", "RESTful API design, development, and integration"),
        skill("MSSQL / relational database experience", "core", "required", "MSSQL or similar relational databases"),
        skill("Git", "core", "required", "Git version control"),
      ],
      supporting: [
        skill("Third-party service integrations", "supporting", "mentioned", "third-party service integrations"),
        skill("Query optimization", "supporting", "mentioned", "query optimizations"),
        skill("Performance improvements", "supporting", "mentioned", "performance improvements"),
      ],
      preferred: [
        skill("AI-powered applications", "preferred", "preferred", "Interest or hands-on experience in AI-powered applications"),
        skill("Vector DB", "preferred", "preferred", "Vector DB"),
        skill("embeddings", "preferred", "preferred", "embeddings"),
        skill("RAG architecture", "preferred", "preferred", "RAG architecture"),
      ],
      notAssessmentCritical: [],
      alternativeGroups: [],
    },
    scenarioGuidance: {
      recommendedFormats: [
        {
          format: "feature_design",
          label: "End-to-end full-stack feature development",
          reason: "Matches explicit frontend and backend responsibilities.",
          targetSkills: ["React.js", "Next.js", "Node.js", "NestJS", "REST API", "MSSQL"],
          confidence: 0.9,
        },
      ],
      focusAreas: [
        "End-to-end full-stack feature development",
        "React/Next.js UI behavior",
        "Node.js/NestJS API flow",
        "REST API integration",
        "MSSQL/relational data access",
        "Validation and error handling",
        "Query/performance awareness",
        "Optional AI feature integration",
      ],
      avoidAreas: [
        "Java backend",
        "DBA operations",
        "PostgreSQL/Patroni/HA",
        "backup/recovery",
        "replication administration",
        "DevOps ownership",
        "ML model training",
      ],
      artifactSuggestions: ["feature brief", "API contract", "React state notes"],
    },
    contradictions: [],
    missingCriticalInformation: [],
    clarificationQuestions: [
      {
        question: "Frontend/backend ağırlığı nasıl olmalı?",
        reason: "Full-stack role spans both sides.",
        targetField: "role_scope",
        priority: "useful",
      },
      {
        question: "AI/RAG beklentisi core mu, preferred mı?",
        reason: "AI/RAG appears as interest or hands-on experience.",
        targetField: "preferred_depth",
        priority: "useful",
      },
    ],
    readiness: "draft_allowed",
  };
}

function split(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function nonEmpty(value: string | undefined, fallback: string) {
  return value?.trim() ? value : fallback;
}

main();
