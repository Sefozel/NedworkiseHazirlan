import assert from "node:assert/strict";
import {
  buildAssessmentBlueprint,
  isAiEvaluationScenarioInput,
} from "../lib/scenario-assessment-blueprint";
import {
  buildAiWorkPackPrompt,
  compileAiWorkPackOutput,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import {
  artifactContent,
  artifactRow,
} from "./scenario-work-pack-ai-fixtures";

const generalAiEngineeringInput: ScenarioDataPackBuildInput = {
  jobAnalysisId: "job-ai-engineering",
  selectedScenarioId: "scenario-rl-prototype",
  selectedScenarioTitle: "RL prototip değerlendirmesi",
  generationKey: "test",
  roleFamily: "AI Engineering",
  scenarioType: "model_prototype_debugging",
  jobTitle: "Machine Learning Engineer",
  problemContext:
    "Model eğitim pipeline'ında reward signal, SQL feature table, API inference contract ve benchmark metric birlikte incelenmeli.",
  candidateTask:
    "SQL feature snapshot, API response ve benchmark metric üzerinden model davranışını yorumla.",
  companyContext: "AI product team",
  reportedProblems: ["Training metric drift"],
  seniority: "Mid",
  measuredSkillAreas: ["ML debugging", "SQL", "API", "benchmark analysis"],
  testedSkills: ["Python", "PyTorch", "SQL", "API contract"],
  supportingSkills: ["system architecture awareness"],
  approvedEvaluationPlanHash: "plan",
  approvedJobContextHash: "job",
};

const explicitAiEvaluationInput: ScenarioDataPackBuildInput = {
  ...generalAiEngineeringInput,
  jobAnalysisId: "job-ai-eval",
  selectedScenarioId: "scenario-response-review",
  selectedScenarioTitle: "Chatbot response quality evaluation",
  roleFamily: "AI Response Evaluation",
  scenarioType: "response_pair_review",
  jobTitle: "AI Response Evaluator",
  problemContext:
    "Aday iki chatbot response çıktısını conversation evidence ile değerlendirecek.",
  candidateTask:
    "Response pair içinden daha güvenli yanıtı seçip turn evidence ile gerekçelendir.",
  measuredSkillAreas: ["AI response evaluation"],
  testedSkills: ["response quality review", "evidence-based feedback"],
  supportingSkills: ["conversation review"],
};

const gameDeveloperInput: ScenarioDataPackBuildInput = {
  jobAnalysisId: "job-loop-games-game-dev",
  selectedScenarioId: "scenario-unity-gameplay-rule",
  selectedScenarioTitle: "Unity gameplay item rule bug",
  generationKey: "game-test",
  roleFamily: "Mobile",
  scenarioType: "gameplay_rule_debugging",
  jobTitle: "Game Developer",
  problemContext:
    "Unity/C# casual puzzle oyununda level completion sırasında item rule hatası oluşuyor.",
  candidateTask:
    "Unity callback sırası, coroutine/event tetiklenmesi ve gameplay state kanıtıyla bug nedenini açıkla.",
  companyContext: "Loop Games / mobil oyun / casual puzzle",
  reportedProblems: ["Level completion bug"],
  seniority: "Mid",
  measuredSkillAreas: ["Unity gameplay debugging", "C#", "state reasoning"],
  testedSkills: ["Unity", "C#", "Gameplay systems"],
  supportingSkills: ["Debugging", "Test planning"],
  approvedEvaluationPlanHash: "plan-game",
  approvedJobContextHash: "job-game",
};

const generalPrompt = buildAiWorkPackPrompt(generalAiEngineeringInput);
const generalUserPayload = JSON.parse(String(generalPrompt[1]?.content));
const generalPayloadText = JSON.stringify(generalUserPayload);

assert.equal(
  isAiEvaluationScenarioInput(generalAiEngineeringInput),
  false,
  "General AI Engineering / ML / SQL / API / benchmark context must not become AI Evaluation."
);
assert.equal(
  buildAssessmentBlueprint(generalAiEngineeringInput).domain,
  "generic",
  "General AI Engineering must use generic guidance, not ai_evaluation blueprint."
);
assert.equal(
  generalUserPayload.assessmentBlueprint,
  null,
  "General work-pack prompt must not include an AI Evaluation assessment blueprint."
);
assert.equal(
  generalUserPayload.assessmentMetadata?.assessmentBlueprintMode,
  "metadata_only",
  "Assessment metadata should be present only as rubric/debug metadata."
);
assert.equal(
  generalUserPayload.assessmentMetadata?.influencesWorkPackGeneration,
  false,
  "Assessment metadata must not influence work-pack generation."
);
assert.equal(
  generalUserPayload.assessmentMetadata?.explicitAiEvaluation,
  false,
  "General AI Engineering must not activate the explicit AI Evaluation guard."
);
assert.equal(
  generalUserPayload.materialRequirements,
  null,
  "General work-pack prompt must not include AI Evaluation material requirements."
);
assert.deepEqual(
  generalUserPayload.requiredIssueTypes,
  [],
  "General work-pack prompt must not include AI Evaluation issue requirements."
);
assert.doesNotMatch(
  generalPayloadText,
  /conversation_issue_classification|multi_turn_conversation_review|response_pair_comparison|issue_taxonomy|Do not ask for SQL|Do not ask for API contract|database schema/i,
  "General work-pack prompt must not carry AI Evaluation or global forbidden-word instructions."
);
assert.match(
  generalPayloadText,
  /SQL|API|benchmark|system architecture/,
  "Technical terms should remain allowed context in the general prompt."
);

const gamePrompt = buildAiWorkPackPrompt(gameDeveloperInput);
const gameUserPayload = JSON.parse(String(gamePrompt[1]?.content));
const gamePayloadText = JSON.stringify(gameUserPayload);
assert.equal(
  gameUserPayload.assessmentBlueprint,
  null,
  "Game Developer work-pack prompt must not include AssessmentBlueprint guidance."
);
assert.equal(
  gameUserPayload.assessmentMetadata?.explicitAiEvaluation,
  false,
  "Game Developer must not activate AI Evaluation metadata."
);
assert.doesNotMatch(
  gamePayloadText,
  /creativeWorkSamplePlan|storyFirstScenarioContract|conversation_issue_classification|response_pair_comparison|issue_taxonomy/i,
  "Game Developer prompt must not carry stale creative/story or AI Evaluation blueprint guidance."
);
assert.match(
  gamePayloadText,
  /Unity|gameplay|callback|coroutine|Loop Games/i,
  "Selected scenario remains the primary work-pack context."
);

assert.equal(
  isAiEvaluationScenarioInput(explicitAiEvaluationInput),
  true,
  "Explicit AI response evaluation scenarios must still activate the AI Evaluation guard."
);
assert.equal(
  buildAssessmentBlueprint(explicitAiEvaluationInput).domain,
  "ai_evaluation",
  "Explicit AI Evaluation should still get the AI Evaluation blueprint."
);
const explicitPrompt = buildAiWorkPackPrompt(explicitAiEvaluationInput);
const explicitUserPayload = JSON.parse(String(explicitPrompt[1]?.content));
assert.equal(
  explicitUserPayload.assessmentBlueprint,
  null,
  "Explicit AI Evaluation should not send the full AssessmentBlueprint as material/format guidance."
);
assert.equal(
  explicitUserPayload.assessmentMetadata?.explicitAiEvaluation,
  true,
  "Explicit AI Evaluation guard should remain visible in metadata."
);
assert.equal(
  explicitUserPayload.assessmentMetadata?.rubricUseOnly,
  true,
  "Assessment metadata should be rubric/evaluator metadata only."
);
assert.equal(
  explicitUserPayload.assessmentMetadata?.influencesWorkPackGeneration,
  false,
  "Assessment metadata must not drive material selection."
);
assert.equal(
  "scenarioIntent" in explicitUserPayload.assessmentMetadata,
  false,
  "Assessment metadata must not expose scenarioIntent/defaultResponseMode style guidance."
);

const aiOutput: AiWorkPackOutput = {
  packageTitle: "ML pipeline davranış incelemesi",
  scenarioFormat: "technical_work_sample",
  durationMinutes: 30,
  syntheticDataNotice: "Tüm veriler sentetiktir.",
  candidateBrief: {
    problem:
      "SQL feature table, API inference response ve benchmark metric arasında drift görülüyor.",
    task:
      "Kod ve metrik materyaline bakarak olası nedeni, doğrulama adımını ve güvenli sonraki aksiyonu yaz.",
    expectedDeliverables: ["Kısa teknik değerlendirme", "Doğrulama adımları"],
  },
  businessRules: [],
  artifacts: [
    {
      id: "artifact_code",
      type: "source_code",
      assessmentRole: "current_state_evidence",
      subtype: "python_feature_pipeline",
      title: "Feature pipeline kodu",
      candidateDescription:
        "SQL feature snapshot'ı API inference akışına bağlayan örnek Python kodu.",
      mimeType: "text/x-python",
      fileName: "feature_pipeline.py",
      content: {
        language: "python",
        code:
          "def build_payload(row):\n    return {'score': row['score'], 'segment': row['segment']}\n",
        notes: [],
        columns: [],
        rows: [],
        tableName: null,
        method: null,
        path: null,
        query: [],
        requestSchema: null,
        successResponseSchema: null,
        errorResponseSchema: null,
        tables: [],
        relationships: [],
        component: null,
        states: [],
        fields: [],
        requirements: [],
        testCases: [],
        reproObservations: [],
        existingTestCases: [],
        documentSections: [],
        configurationEntries: [],
        logLines: [],
        architectureComponents: [],
        timelineEvents: [],
        aiMlExamples: [],
        device: null,
        screenName: null,
        context: null,
        visibleElements: [],
        annotations: [],
        problems: [],
        accessibilityNotes: [],
        microcopyNotes: [],
        layoutBlocks: [],
        hierarchyNotes: [],
        frictionPoints: [],
        proposedFocusAreas: [],
        flowSteps: [],
        flowEdges: [],
        branchStates: [],
        breakpoints: [],
        platformDifferences: [],
        stateCards: [],
        componentAudits: [],
        accessibilityIssues: [],
        decisionBoards: [],
      },
      referencedEntityIds: [],
      referencedFieldIds: [],
      referencedMetricIds: [],
      referencedRuleIds: [],
    },
    {
      id: "artifact_api_trace",
      type: "api_contract",
      assessmentRole: "current_state_evidence",
      subtype: "inference_request_response",
      title: "Inference API sözleşmesi",
      candidateDescription:
        "Feature payload alanlarını inference yanıtıyla ilişkilendiren sentetik API sözleşmesi.",
      mimeType: "application/json",
      fileName: "inference-api.json",
      content: artifactContent({
        method: "POST",
        path: "/v1/inference",
        requestSchema: "Body: { score: number, segment: string }",
        successResponseSchema:
          "200 body: { prediction: number, modelVersion: string }",
        errorResponseSchema: "400 body: { errorCode: string, message: string }",
      }),
      referencedEntityIds: ["inference_api"],
      referencedFieldIds: ["score", "segment", "prediction", "modelVersion"],
      referencedMetricIds: [],
      referencedRuleIds: [],
    },
    {
      id: "artifact_benchmark",
      type: "data_table",
      assessmentRole: "raw_failure_evidence",
      subtype: "benchmark_runs",
      title: "Benchmark koşu sonuçları",
      candidateDescription:
        "Payload değişikliği öncesi ve sonrasındaki sentetik benchmark ölçümleri.",
      mimeType: "application/json",
      fileName: "benchmark-runs.json",
      content: artifactContent({
        tableName: "benchmark_runs",
        columns: [
          {
            id: "run_id",
            label: "Run ID",
            description: "Sentetik benchmark koşusu.",
          },
          {
            id: "accuracy",
            label: "Accuracy",
            description: "Koşu doğruluk metriği.",
          },
        ],
        rows: [
          artifactRow({ run_id: "baseline", accuracy: 0.84 }),
          artifactRow({ run_id: "current", accuracy: 0.71 }),
        ],
      }),
      referencedEntityIds: ["benchmark_runs"],
      referencedFieldIds: ["run_id", "accuracy"],
      referencedMetricIds: ["accuracy"],
      referencedRuleIds: [],
    },
  ],
  questions: [
    {
      id: "q1",
      title: "Teknik nedeni ayır",
      phase: "analysis",
      prompt:
        "SQL feature snapshot, API payload ve benchmark metric bağlamında ilk kontrol edeceğin nedeni ve kanıtı yaz.",
      responseMode: "code_and_explanation",
      requiredParts: ["evidence", "diagnosis", "next_step"],
      required: true,
      estimatedMinutes: 15,
      referencedArtifactIds: [
        "artifact_code",
        "artifact_api_trace",
        "artifact_benchmark",
      ],
      referencedEvidenceIds: [],
      measuredCapabilityIds: ["technical_diagnosis"],
      rubricCriteria: [
        {
          id: "criterion_technical_diagnosis",
          capabilityId: "technical_diagnosis",
          evidenceRefs: [{ artifactId: "artifact_code", fieldId: "code" }],
          strongSignal:
            "SQL feature snapshot, API payload ve benchmark metriği arasındaki olası nedeni kod kanıtına bağlayarak açıklar.",
          weakSignal: "Teknik bir tahmin sunar ancak bunu artifact_code içindeki koda bağlamaz.",
          disqualifyingError: "Materyalde bulunmayan bir answer key veya teknik davranış uydurur.",
        },
      ],
    },
  ],
  ownershipPrompts: [
    {
      id: "owner1",
      title: "Sahiplenme",
      prompt: "Belirsizliği nasıl azaltacağını yaz.",
      evidenceHint: "artifact_code içindeki kod ve notlar",
      relevantArtifactIds: [
        "artifact_code",
        "artifact_api_trace",
        "artifact_benchmark",
      ],
    },
  ],
  expectedFindings: [
    {
      id: "finding1",
      description: "Aday SQL/API/benchmark kelimelerini normal teknik kanıt olarak kullanabilir.",
      derivationMode: "explain",
      requiredEvidenceRefs: [{ artifactId: "artifact_code", fieldId: "code" }],
      requiredRuleIds: [],
      candidateVisible: false,
    },
  ],
  hiddenEvaluator: {
    strongSignals: ["Kanıtı artifact_code'a bağlar."],
    weakSignals: ["Genel tahmin yapar."],
    disqualifyingErrors: ["Answer key uydurur."],
  },
  allowedAssumptions: ["Kod örneği sentetiktir."],
  forbiddenConcepts: [],
};

const compiled = compileAiWorkPackOutput(generalAiEngineeringInput, aiOutput);
assert.equal(
  compiled.validation.ok,
  true,
  `Technical terms must not fail global semantic validation: ${compiled.validation.errors.join("; ")}`
);
assert.match(
  JSON.stringify(compiled.publicPack),
  /SQL|API|benchmark/,
  "Final candidate-visible package should preserve legitimate technical context."
);

console.log("scenario-work-pack-cleanup.test.ts PASS");
