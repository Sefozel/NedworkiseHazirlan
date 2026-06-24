import assert from "node:assert/strict";
import { buildJobAnalysisCreateData } from "../lib/job-analysis-create-data";
import {
  jobAnalysisInputSchema,
  type JobAnalysisInput,
} from "../lib/job-analysis";
import {
  aiDraftToImportAnalysis,
  buildAiFirstJobAnalysisOutput,
  buildAiJobAnalysisDraft,
  sourceHashForText,
} from "../lib/ai-job-analysis/draft";
import {
  type JobIntelligenceSnapshotOutput,
} from "../lib/job-intelligence/schema";
import { JOB_INTELLIGENCE_SCHEMA_VERSION } from "../lib/job-intelligence/types";
import { buildEvaluationPlanInput } from "../lib/evaluation-framework/input";
import {
  approveEvaluationPlanDraft,
  buildManualEvaluationPlanDraft,
} from "../lib/evaluation-framework/plan";

const SEZZLE_AI_ENGINEERING_INTERN_TEXT = [
  "Company: Sezzle",
  "Role: AI Engineering Intern",
  "Job type: Full-time",
  "Contract type: Independent Contractor",
  "Compensation: 1000 USD monthly gross",
  "",
  "Responsibilities:",
  "- Contribute to AI systems design and training data generation.",
  "- Write SQL queries and Python scripts for data validation workflows.",
  "- Use Claude or equivalent LLM tools to review and refine training data.",
  "- Work with engineering, data analyst, business, and cross-functional teams.",
  "",
  "Required:",
  "- Python",
  "- SQL",
  "- Data analysis",
  "- Database structures",
  "- AI systems fundamentals",
  "- Cross-functional problem solving",
  "",
  "Company-wide technology stack includes Golang, TypeScript, React, React Native, MySQL, Postgres, Elasticsearch, AWS, Kubernetes, Git, GitLab, and automated testing tools.",
].join("\n");

function main() {
  const output = sezzleOpenAiOutput();
  const draft = buildAiJobAnalysisDraft({
    output,
    analysisRunId: "ai_first_sezzle_smoke",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-24T12:00:00.000Z",
    sourceHash: sourceHashForText(SEZZLE_AI_ENGINEERING_INTERN_TEXT),
  });
  const importAnalysis = aiDraftToImportAnalysis({
    draft,
    accountCompanyName: "NEDA",
    canUseImportedContextOverride: true,
  });

  assert.equal(importAnalysis.source, "openai_job_intelligence");
  assert.equal(importAnalysis.role.title.value, "AI Engineering Intern");
  assert.equal(importAnalysis.role.family.value, "AI Engineering");
  assert.equal(importAnalysis.role.seniority.value, "Intern");
  assert.equal(importAnalysis.practical.contractType.value, "Independent Contractor");
  assert.equal(importAnalysis.practical.employmentType.value, "Full-time");
  assert.match(importAnalysis.practical.salaryRange.value ?? "", /1000 USD/i);

  const core = importAnalysis.requiredQualifications.value ?? [];
  assert.ok(core.includes("Python"));
  assert.ok(core.includes("SQL"));
  assert.ok(core.includes("Training data generation"));
  assert.ok(core.includes("Claude / LLM tool use"));
  assert.equal(core.includes("Golang"), false);
  assert.equal(core.includes("React"), false);
  assert.equal(core.includes("Kubernetes"), false);

  const input = buildInput(importAnalysis);
  const parsed = jobAnalysisInputSchema.parse(input);
  const built = buildAiFirstJobAnalysisOutput(parsed);
  const createData = buildJobAnalysisCreateData({
    companyProfileId: "company_sezzle_ai_first",
    input: parsed,
    analysisOutput: built.analysisOutput,
    scenarioBrief: built.scenarioBrief,
  });

  assert.equal(built.scenarioBrief.roleFamily, "AI Engineering");
  assert.equal(built.scenarioBrief.seniority, "Intern");
  assert.ok(built.scenarioBrief.testedSkills.includes("Python"));
  assert.ok(built.scenarioBrief.testedSkills.includes("SQL"));
  assert.equal(built.scenarioBrief.testedSkills.includes("Golang"), false);
  assert.equal(built.scenarioBrief.testedSkills.includes("React"), false);
  assert.equal(built.scenarioBrief.testedSkills.includes("Kubernetes"), false);
  assert.ok(built.scenarioBrief.scenarioContext.includes("onaylı değerlendirme planı"));
  assert.ok(built.scenarioBrief.approvedEvaluationPlan?.measurementAreaIds.includes("training_data_quality"));
  assert.equal(
    /Next\.js|JavaScript Full Stack|DBA|backup|recovery/i.test(
      [
        built.scenarioBrief.scenarioContext,
        built.scenarioBrief.recommendedScenarioType,
        ...built.scenarioBrief.testedSkills,
      ].join(" ")
    ),
    false
  );
  assert.ok(String(createData.aiJobAnalysisDraftJson).includes("AI Engineering Intern"));
  assert.equal("roleIntelligenceSnapshotJson" in createData, false);
  assert.equal("roleIntelligenceMode" in createData, false);
  assert.equal("roleIntelligenceVersion" in createData, false);

  console.log("ai-first-job-analysis-cutover.test.ts PASS");
}

function buildInput(importAnalysis: ReturnType<typeof aiDraftToImportAnalysis>): JobAnalysisInput {
  const prefill = importAnalysis.prefill;
  const input: JobAnalysisInput = {
    companyName: prefill.companyName ?? "Sezzle",
    sector: prefill.sector ?? "Fintech",
    productType: prefill.productType ?? "AI-enabled fintech product workflows",
    targetUsers: prefill.targetUsers ?? "engineering, data analyst, and business teams",
    companyDescription: nonEmpty(prefill.companyDescription, "Sezzle fintech context"),
    realBusinessProblems: prefill.realBusinessProblems ?? "AI training data quality",
    jobTitle: prefill.jobTitle ?? "AI Engineering Intern",
    roleFamily: prefill.roleFamily ?? "AI Engineering",
    seniority: prefill.seniority ?? "Intern",
    jobPostText: prefill.jobPostText ?? "AI Engineering Intern role",
    firstMonthResponsibilities:
      prefill.firstMonthResponsibilities ?? "Training data generation and SQL/Python validation",
    successDefinition:
      prefill.successDefinition ?? "Aday AI training data ve SQL/Python validation yaklaşımını açıklayabilmelidir.",
    techStack: split(prefill.techStackText),
    mustHaveSkills: split(prefill.mustHaveSkillsText),
    niceToHaveSkills: split(prefill.niceToHaveSkillsText),
    criticalSkillAreas: prefill.criticalSkillAreas ?? [
      "Veri tabanı / veri modelleme",
      "Teknik iletişim ve karar açıklama",
    ],
    evaluationPriorities: prefill.evaluationPriorities ?? ["Kalite", "Teknik iletişim"],
    analysisDepth: prefill.analysisDepth ?? "Dengeli Analiz",
    candidateTimeLimit: prefill.candidateTimeLimit ?? "12 dakika",
    scenarioPreference: prefill.scenarioPreference ?? "Ürün/veri akışı senaryosu",
    wantsCustomScenario: false,
    customScenarioText: "",
    customScenarioGoal: "",
    englishModuleEnabled: false,
    englishModuleUseCases: [],
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    practicalHiringInfo: {
      salaryMin: 1000,
      salaryMax: 1000,
      salaryCurrency: "USD",
      workModel: "",
      location: "",
      startDateType: "",
      startDate: "",
      onCallExpectation: "",
    },
    importContext: {
      importedCompanyName: importAnalysis.importContext.importedCompanyName ?? "",
      originalSectorLabel: importAnalysis.importContext.originalSectorLabel ?? "",
      canonicalSector: importAnalysis.importContext.canonicalSector,
      sectorMappingReason: importAnalysis.importContext.sectorMappingReason ?? "",
      scenarioFocus: "",
      useImportedCompanyContext: true,
    },
    aiJobAnalysisDraft: importAnalysis.aiDraft,
    aiJobAnalysisRunId: importAnalysis.aiDraft.analysisRunId,
  };
  return withApprovedPlan(input);
}

function withApprovedPlan(input: JobAnalysisInput): JobAnalysisInput {
  const draft = buildManualEvaluationPlanDraft({
    input: buildEvaluationPlanInput({
      approvedJobAnalysisId: "pending-job-analysis",
      jobTitle: input.jobTitle,
      roleFamily: input.roleFamily,
      specialization: "AI Training / Code Evaluation",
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
    }),
    model: "test-model",
    planRunId: "sezzle-ai-first-plan",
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

function split(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function nonEmpty(value: string | undefined, fallback: string) {
  return value?.trim() ? value : fallback;
}

function sezzleOpenAiOutput(): JobIntelligenceSnapshotOutput {
  const ev = (sourceSpanId: string, quote: string) => ({
    sourceSpanId,
    quote,
    rationale: "Fixture quote from Sezzle AI Engineering Intern posting.",
  });
  const text = (
    value: string | null,
    status: "explicit" | "inferred" | "missing" = value ? "explicit" : "missing",
    evidence = value ? [ev("S0001", String(value))] : []
  ) => ({
    value,
    status,
    confidence: value ? 0.92 : 0,
    evidence,
    requiresCompanyApproval: status !== "explicit",
  });
  const list = (values: string[], evidence = values.length ? [ev("S0008", values[0])] : []) => ({
    values,
    status: values.length ? "explicit" as const : "missing" as const,
    confidence: values.length ? 0.88 : 0,
    evidence,
    requiresCompanyApproval: false,
  });
  const role = (
    displayLabel: string,
    roleFamily: JobIntelligenceSnapshotOutput["roleFrame"]["primaryRole"]["roleFamily"],
    confidence = 0.94
  ) => ({
    canonicalLabel: displayLabel.toLowerCase().replace(/\s+/g, "_"),
    displayLabel,
    roleFamily,
    specialization: "AI Systems / Training Data / SQL-Python Data Workflows",
    confidence,
    evidence: [ev("S0002", "Role: AI Engineering Intern")],
  });
  const signal = (label: string, quote: string) => ({
    label,
    confidence: 0.88,
    evidence: [ev("S0006", quote)],
  });
  const skill = (
    displayLabel: string,
    relevance: JobIntelligenceSnapshotOutput["skills"]["core"][number]["relevance"],
    requirementType: JobIntelligenceSnapshotOutput["skills"]["core"][number]["requirementType"],
    quote: string,
    confidence = 0.88
  ) => ({
    canonicalLabel: displayLabel.toLowerCase().replace(/\s+/g, "_"),
    displayLabel,
    requirementType,
    relevance,
    confidence,
    evidence: [ev("S0012", quote)],
    requiresCompanyApproval: relevance !== "core",
  });

  return {
    schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
    detectedLanguage: "en",
    conciseSummary:
      "AI Engineering Intern role focused on training data generation, SQL/Python validation, and LLM-assisted AI systems work.",
    company: {
      postingCompanyName: text("Sezzle", "explicit", [ev("S0001", "Company: Sezzle")]),
      sector: text("Fintech / Payments / Retail", "inferred", [ev("S0001", "Company: Sezzle")]),
      productType: text("AI-enabled fintech product workflows", "inferred", [ev("S0001", "Company: Sezzle")]),
      targetUsers: list(["engineering teams", "data analyst teams", "business teams"], [ev("S0009", "engineering, data analyst, business")]),
      companyDescription: text(null),
      accountCompanyConflict: {
        hasConflict: false,
        description: null,
        evidence: [],
      },
    },
    employment: {
      jobType: text("Full-time", "explicit", [ev("S0003", "Job type: Full-time")]),
      contractType: text("Independent Contractor", "explicit", [ev("S0004", "Contract type: Independent Contractor")]),
      location: text(null),
      workModel: text(null),
      compensation: {
        minimum: 1000,
        maximum: 1000,
        currency: "USD",
        period: "monthly",
        grossOrNet: "gross",
        status: "explicit",
        confidence: 0.96,
        evidence: [ev("S0005", "Compensation: 1000 USD monthly gross")],
      },
    },
    roleFrame: {
      explicitTitle: text("AI Engineering Intern", "explicit", [ev("S0002", "Role: AI Engineering Intern")]),
      primaryRole: role("AI Engineering Intern", "ai_engineering"),
      alternativeRoles: [
        role("Data/AI Workflow Intern", "data", 0.62),
        role("Software Engineering Intern", "software_engineering", 0.5),
      ],
      seniority: {
        suggestedBand: "intern",
        alternatives: ["junior"],
        confidence: 0.94,
        evidence: [ev("S0002", "Role: AI Engineering Intern")],
        requiresCompanyApproval: false,
      },
      primaryResponsibilities: [
        signal("AI systems design contribution", "Contribute to AI systems design"),
        signal("Training data generation", "training data generation"),
        signal("SQL/Python data validation", "Write SQL queries and Python scripts"),
        signal("LLM-assisted data review", "Use Claude or equivalent LLM tools"),
      ],
      implementationSurfaces: [
        signal("SQL/Python workflows", "SQL queries and Python scripts"),
        signal("AI training data workflows", "training data generation"),
      ],
      supportSignals: [
        signal("Cross-functional collaboration", "engineering, data analyst, business"),
      ],
      preferredDepth: [],
      domainContext: [signal("Fintech", "Sezzle")],
      avoidAsPrimary: [
        "JavaScript Full Stack",
        "Next.js",
        "frontend-heavy feature delivery",
        "backend full-stack ownership",
        "DBA backup/recovery",
        "DevOps/Kubernetes ownership",
        "Senior AI architecture",
      ],
    },
    skills: {
      core: [
        skill("Python", "core", "required", "Python"),
        skill("SQL", "core", "required", "SQL"),
        skill("Data analysis", "core", "required", "Data analysis"),
        skill("Database structures", "core", "required", "Database structures"),
        skill("Training data generation", "core", "required", "training data generation"),
        skill("Claude / LLM tool use", "core", "required", "Claude or equivalent LLM tools"),
        skill("AI systems fundamentals", "core", "required", "AI systems fundamentals"),
        skill("Cross-functional problem solving", "core", "required", "Cross-functional problem solving"),
      ],
      supporting: [],
      preferred: [],
      notAssessmentCritical: [
        skill("Golang", "not_assessment_critical", "mentioned", "Company-wide technology stack includes Golang", 0.72),
        skill("TypeScript", "not_assessment_critical", "mentioned", "TypeScript", 0.72),
        skill("React", "not_assessment_critical", "mentioned", "React", 0.72),
        skill("React Native", "not_assessment_critical", "mentioned", "React Native", 0.72),
        skill("MySQL", "not_assessment_critical", "mentioned", "MySQL", 0.72),
        skill("Postgres", "not_assessment_critical", "mentioned", "Postgres", 0.72),
        skill("AWS", "not_assessment_critical", "mentioned", "AWS", 0.72),
        skill("Kubernetes", "not_assessment_critical", "mentioned", "Kubernetes", 0.72),
      ],
      alternativeGroups: [],
    },
    scenarioGuidance: {
      recommendedFormats: [
        {
          format: "data_analysis",
          label: "AI training data / SQL-Python data validation",
          reason: "Matches explicit intern responsibilities and core skills.",
          targetSkills: ["SQL", "Python", "training data quality", "technical communication"],
          confidence: 0.9,
        },
        {
          format: "written_reasoning",
          label: "Foundational AI system problem analysis",
          reason: "Role is intern-level AI systems reasoning, not full-stack ownership.",
          targetSkills: ["AI system thinking", "Claude / LLM use"],
          confidence: 0.82,
        },
      ],
      focusAreas: [
        "SQL reasoning",
        "Python/data handling",
        "training data quality",
        "AI system thinking",
        "Claude/LLM use",
        "technical communication",
      ],
      avoidAreas: [
        "JavaScript Full Stack",
        "Next.js",
        "frontend-heavy feature delivery",
        "backend full-stack ownership",
        "DBA backup/recovery",
        "DevOps/Kubernetes ownership",
        "Senior AI architecture",
      ],
      artifactSuggestions: ["small CSV/table", "SQL query prompt", "training data validation notes"],
    },
    contradictions: [],
    missingCriticalInformation: [],
    clarificationQuestions: [
      {
        question: "AI training data üretiminde SQL/Python doğrulama mı yoksa LLM tool kullanımını mı daha çok ölçmek istiyorsunuz?",
        reason: "Both are explicit responsibilities.",
        targetField: "scenario_focus",
        priority: "useful",
      },
    ],
    readiness: "draft_allowed",
  };
}

main();
