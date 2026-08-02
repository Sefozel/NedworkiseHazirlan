import assert from "node:assert/strict";
import {
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_WORK_PACK_OUTPUT_JSON_SCHEMA,
  buildAiWorkPackPrompt,
} from "../lib/scenario-work-pack-ai";
import { ARTIFACT_ASSESSMENT_ROLES } from "../lib/candidate-artifact-policy";
import {
  buildStoryFirstScenarioContract,
  validateStoryFirstScenarioPack,
} from "../lib/scenario-story-first";
import type { CandidateEvidencePlan } from "../lib/candidate-evidence-plan";
import type {
  ScenarioArtifact,
  ScenarioDataPackBuildInput,
  ScenarioWorkPackV1,
} from "../lib/scenario-work-pack";

const productInput: ScenarioDataPackBuildInput = {
  jobAnalysisId: "job_story_product",
  selectedScenarioId: "scenario_story_product",
  selectedScenarioTitle: "Onboarding drop-off yorumu",
  generationKey: "job_story_product:selected",
  roleFamily: "Product Management",
  scenarioType: "product_business_analysis",
  jobTitle: "Product Manager",
  companyContext:
    "Kripto yatırım uygulaması; yeni kullanıcı onboarding ve ilk işlem aktivasyonunu iyileştirmek istiyor.",
  problemContext:
    "Onboarding funnel analizinde kullanıcıların 4. adımda dramatik şekilde ayrıldığı görülüyor; ekip bunun tasarım mı, güven mi, bilgi eksikliği mi olduğunu anlamak istiyor.",
  candidateTask:
    "Toplantıda ürün liderine kısa bir yorum yap; hangi sinyalin daha kritik olduğunu ve hangi ek veriye bakacağını açıkla.",
  reportedProblems: [
    "4. adımda drop-off çok yüksek.",
    "Ekipte bazı kişiler problemi sadece görsel tasarım olarak yorumluyor.",
  ],
  seniority: "Mid",
  measuredSkillAreas: [
    "Product reasoning",
    "Funnel analysis",
    "User evidence interpretation",
  ],
  testedSkills: ["Prioritization", "User insight", "Data-informed decision"],
  supportingSkills: ["Stakeholder communication"],
  approvedEvaluationPlanHash: "plan_hash",
  approvedJobContextHash: "job_hash",
};

const fullStackInput: ScenarioDataPackBuildInput = {
  ...productInput,
  jobAnalysisId: "job_story_fullstack",
  selectedScenarioId: "scenario_story_fullstack",
  roleFamily: "Full Stack Development",
  scenarioType: "internal_tool_implementation",
  jobTitle: "Junior Full Stack Developer",
  companyContext:
    "İç operasyon ekibi küçük bir admin paneliyle saha kayıtlarını kontrol ediyor.",
  problemContext:
    "Operasyon ekibi bazı kayıtların eksik veya tutarsız göründüğünü söylüyor; hangi kaydın incelenmesi gerektiği belirsiz.",
  candidateTask:
    "Ekip liderine kısa yanıt ver; ekrandaki belirtiyi, veri doğrulama ihtimalini ve sonraki küçük kontrolü açıkla.",
  measuredSkillAreas: ["UI state", "REST API flow", "Validation"],
  testedSkills: ["React", "Node.js", "Relational data access"],
  supportingSkills: ["Technical communication"],
};

const contract = buildStoryFirstScenarioContract(productInput);
assert.equal(contract.version, "story-first-scenario-contract-v1");
assert.equal(contract.approvedJobEvidencePack.roleTitle, "Product Manager");
assert.ok(
  contract.story.roleDayIntro.includes("Product Manager"),
  "story should put the candidate into a role day"
);
assert.ok(
  contract.everydayMaterialPlan.some((item) =>
    ["meeting", "survey", "simple_metric_snapshot", "chat"].includes(item.channel)
  ),
  "product story should prefer everyday meeting/survey/metric/chat surfaces"
);
assert.ok(
  contract.hiddenTechnicalAssessment.technicalReasoningNeeded.includes("Funnel analysis"),
  "technical measurement should stay hidden but preserved"
);
assert.ok(
  contract.qualityBar.candidateClarityRule.includes("30 saniye"),
  "story contract should encode candidate clarity bar"
);

const prompt = buildAiWorkPackPrompt(fullStackInput);
const userMessage = prompt.find((message) => message.role === "user");
assert.ok(userMessage, "AI work-pack prompt should include a user message");
const promptPayload = JSON.parse(String(userMessage?.content));
assert.equal(
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  "ai-scenario-work-pack-v11"
);
assert.equal(
  promptPayload.selectedScenario.jobTitle,
  "Junior Full Stack Developer"
);
assert.equal(
  "storyFirstScenarioContract" in promptPayload,
  false,
  "v6 prompt must use the canonical selected-scenario boundary instead of the retired story-first payload"
);
const artifactOutputSchema =
  AI_WORK_PACK_OUTPUT_JSON_SCHEMA.properties.artifacts.items;
assert.ok(
  artifactOutputSchema.required.includes("assessmentRole"),
  "v6 output contract must require a typed assessmentRole for every artifact"
);
assert.deepEqual(
  artifactOutputSchema.properties.assessmentRole.enum,
  [...ARTIFACT_ASSESSMENT_ROLES]
);
const outputRules = promptPayload.outputRules.join("\n");
assert.ok(
  /identify the candidate INPUT and OUTPUT/i.test(outputRules),
  "prompt must separate candidate inputs from candidate-produced outputs"
);
assert.ok(
  /set every artifact\.assessmentRole to exactly one supported typed value/i.test(
    outputRules
  ),
  "prompt must require the typed artifact assessment role"
);
assert.match(
  outputRules,
  /Artifacts provide the problem evidence, current context, source material and constraints; the candidate supplies the diagnosis, decision, design or solution/i
);
assert.match(
  outputRules,
  /Use existing_artifact_to_review only when a required question directly references that artifact and explicitly asks the candidate to review, critique, validate or compare/i
);
assert.match(
  outputRules,
  /schema-required presence and authorized non-empty content as different contracts/i
);
assert.match(
  outputRules,
  /mustBeEmptyOrNullDefaults path must equal its listed.+default/i
);

const storyPack = packFixture({
  title: "Onboarding toplantısı çalışma paketi",
  problem:
    "Leyla Hanım toplantıda onboarding funnel sonuçlarını paylaştı ve 4. adımda dramatik düşüş olduğunu söyledi.",
  task:
    "Leyla Hanım'a kısa yanıt ver: hangi kanıtı daha kritik gördüğünü, hangi varsayımı test edeceğini ve sonraki adımı yaz.",
  artifacts: [
    artifact({
      id: "meeting_note",
      type: "document",
      title: "Leyla'nın toplantı notu",
      description:
        "Ürün liderinin ekip toplantısında paylaştığı kısa onboarding gözlemi.",
      content: {
        kind: "document",
        documentSections: [
          {
            heading: "Toplantı notu",
            body:
              "Kullanıcıların çoğu 4. adımda ayrılıyor. Damla bunun tasarım, Bülent ise gri ekran algısı olduğunu düşünüyor.",
          },
        ],
      },
    }),
    artifact({
      id: "survey_snapshot",
      type: "product_research",
      title: "Kullanıcı anketi özeti",
      description:
        "Kullanıcıların onboarding sırasında neyi zor bulduğunu gösteren kısa anket özeti.",
      content: {
        kind: "survey",
        rows: [
          { option: "KYC süreci uzun sürdü", ratio: "41%" },
          { option: "İlk işlemde ne yapacağımı bilemedim", ratio: "38%" },
        ],
      },
    }),
  ],
});
assert.deepEqual(
  validateStoryFirstScenarioPack(productInput, storyPack),
  { errors: [], warnings: [] },
  "story-like pack should satisfy story-first quality bar"
);

const leanEvidenceBudget = {
  version: "candidate-evidence-budget-v1" as const,
  profileId: "lean" as const,
  minimumCoreArtifacts: 2,
  targetCoreArtifacts: 2,
  maximumCoreArtifacts: 3,
  maximumSupportingArtifacts: 0,
  maximumCandidateVisibleArtifacts: 3,
  requiredEvidenceModalities: [],
  rationaleCodes: ["story_first_test"],
};
const additionalArtifacts = [
  artifact({
    id: "customer_note",
    type: "document",
    title: "Müşteri notu",
    description: "Onboarding görüşmesinden kısa ham not.",
    content: { kind: "document", documentSections: [{ heading: "Not", body: "Adım 4 uzun sürdü." }] },
  }),
  artifact({
    id: "hidden_internal_note",
    type: "document",
    title: "Internal note",
    description: "Evaluator-only test material.",
    content: { kind: "document", documentSections: [{ heading: "Hidden", body: "Internal." }] },
  }),
];
const overLeanBudgetPack = packFixture({
  title: storyPack.title,
  problem: storyPack.candidateBrief.problem,
  task: storyPack.candidateBrief.task,
  artifacts: [...storyPack.artifacts, ...additionalArtifacts],
});
assert.ok(
  validateStoryFirstScenarioPack(productInput, overLeanBudgetPack, {
    budgetProfile: leanEvidenceBudget,
  }).errors.some((error) => /CANDIDATE_EVIDENCE_BUDGET_EXCEEDED/.test(error)),
  "story-first must use the resolved dynamic maximum, not a static four-artifact warning"
);
const hiddenArtifactPack = {
  ...overLeanBudgetPack,
  artifacts: overLeanBudgetPack.artifacts.map((entry) =>
    entry.id === "hidden_internal_note"
      ? { ...entry, candidateVisible: false }
      : entry
  ),
};
assert.equal(
  validateStoryFirstScenarioPack(productInput, hiddenArtifactPack, {
    budgetProfile: leanEvidenceBudget,
  }).errors.some((error) => /CANDIDATE_EVIDENCE_BUDGET_EXCEEDED/.test(error)),
  false,
  "evaluator-only artifacts must not consume the candidate evidence budget"
);
const storyEvidencePlan: CandidateEvidencePlan = {
  version: "candidate-evidence-redundancy-v1",
  budgetProfile: leanEvidenceBudget,
  coreArtifactIds: storyPack.artifacts.map((entry) => entry.id),
  supportingArtifactIds: [],
  redundantArtifactIds: [],
  artifactContributions: [],
  questionCoverage: [
    {
      questionId: "q_reply",
      coreArtifactIds: ["meeting_note"],
      supportingArtifactIds: [],
    },
  ],
};
assert.deepEqual(
  validateStoryFirstScenarioPack(productInput, storyPack, {
    budgetProfile: leanEvidenceBudget,
    evidencePlan: storyEvidencePlan,
  }),
  { errors: [], warnings: [] },
  "story-first must accept a matching server evidence plan with core-only coverage"
);
const missingCoreCoverage = validateStoryFirstScenarioPack(
  productInput,
  storyPack,
  {
    budgetProfile: leanEvidenceBudget,
    evidencePlan: {
      ...storyEvidencePlan,
      questionCoverage: [
        {
          questionId: "q_reply",
          coreArtifactIds: [],
          supportingArtifactIds: ["survey_snapshot"],
        },
      ],
    },
  }
);
assert.ok(
  missingCoreCoverage.errors.some((error) =>
    /QUESTION_CORE_EVIDENCE_UNAVAILABLE/.test(error)
  ),
  "story-first must fail when a required question has supporting-only evidence"
);

const technicalPack = packFixture({
  title: "API contract çalışma paketi",
  problem: "API contract, database schema ve SQL query tasarlanmalı.",
  task:
    "API contract, endpoint path, request/response schema, SQL query ve database schema üret.",
  artifacts: [
    artifact({
      id: "api",
      type: "api",
      title: "API contract",
      description: "Endpoint ve response schema.",
      content: { kind: "rest_contract", path: "/api/example" },
    }),
    artifact({
      id: "db",
      type: "database",
      title: "Database schema",
      description: "SQL tablo tasarımı.",
      content: { kind: "schema", tables: [] },
    }),
  ],
});
const technicalQuality = validateStoryFirstScenarioPack(fullStackInput, technicalPack);
assert.ok(
  technicalQuality.warnings.some((warning) => /no clear workplace surface/i.test(warning)),
  "technical-only pack should warn when it has no everyday workplace surface"
);
assert.ok(
  technicalQuality.warnings.some((warning) => /direct technical production/i.test(warning)),
  "technical-only pack should warn when candidate task is direct technical production"
);

function packFixture({
  title,
  problem,
  task,
  artifacts,
}: {
  title: string;
  problem: string;
  task: string;
  artifacts: ScenarioWorkPackV1["artifacts"];
}): ScenarioWorkPackV1 {
  return {
    version: "scenario-work-pack-v2",
    kind: "scenario_work_pack",
    caseId: "case_story",
    caseHash: "case_hash",
    packHash: "pack_hash",
    scenarioFormat: "workplace_story",
    durationMinutes: 35,
    title,
    description: "Story-first test pack",
    syntheticDataNotice: "Tüm veriler sentetiktir.",
    candidateBrief: {
      problem,
      task,
      expectedDeliverables: ["Kısa yanıt", "Kanıt", "Sonraki adım"],
    },
    roleCapabilityProfile: {
      version: "role-capability-taxonomy-v2",
      primaryFamilyId: "product_project_delivery",
      secondaryFamilyIds: [],
      specializations: ["Product delivery"],
      capabilityIds: ["product_reasoning"],
      preferredWorkModes: ["analyze", "plan_prioritize"],
      preferredArtifactTypes: ["document", "product_research"],
      confidence: 0.8,
      evidence: [],
    },
    workModes: {
      primary: "analyze",
      secondary: ["plan_prioritize"],
    },
    artifacts,
    answerSections: [
      {
        id: "q_reply",
        title: "Kısa yanıtını yaz",
        phase: "analysis",
        prompt: task,
        responseMode: "structured_text",
        expectedResponseParts: ["kanıt", "varsayım", "sonraki adım"],
        relevantArtifactIds: artifacts.map((artifact) => artifact.id),
        required: true,
        estimatedMinutes: 15,
      },
    ],
    ownershipPrompts: [
      {
        id: "own_decision",
        title: "Kararını savun",
        prompt: "Hangi kanıt kararını değiştirdi?",
        evidenceHint: "Verilen materyalden kısa referans ver.",
        relevantArtifactIds: artifacts.map((artifact) => artifact.id),
      },
    ],
    publicFacts: [problem],
    candidateVisibleNotes: ["Yalnızca verilen materyallere dayan."],
  } as ScenarioWorkPackV1;
}

function artifact({
  id,
  type,
  title,
  description,
  content,
}: {
  id: string;
  type: ScenarioArtifact["type"];
  title: string;
  description: string;
  content: unknown;
}): ScenarioArtifact {
  return {
    id,
    type,
    subtype: type,
    title,
    description,
    content,
    languageOrFormat: "application/json",
    downloadable: true,
    candidateVisible: true,
    sourceCaseHash: "story_first_case_hash",
  };
}

console.log("[story-first-scenario-layer] passed");
