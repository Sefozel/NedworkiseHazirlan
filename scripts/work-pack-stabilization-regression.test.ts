import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  AI_WORK_PACK_OUTPUT_JSON_SCHEMA,
  CandidateArtifactBoundaryValidationError,
  CandidateEvidencePlanValidationError,
  buildAiWorkPackPrompt,
  buildScenarioWorkPackCacheIdentity,
  compileAiWorkPackOutput,
  generateScenarioDataPack,
  generateScenarioDataPackWithRetry,
  isScenarioWorkPackGenerationFailedError,
  resolveCandidateEvidenceBudgetForWorkPack,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  ARTIFACT_PLANNER_VERSION,
  type ScenarioDataPackBuildInput,
} from "../lib/scenario-work-pack";
import {
  ARTIFACT_ASSESSMENT_ROLES,
  CANDIDATE_ARTIFACT_SEMANTIC_GATE_VERSION,
} from "../lib/candidate-artifact-policy";
import { ROLE_CAPABILITY_TAXONOMY_VERSION } from "../lib/role-capability-resolver";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

function requestPayload(input: ScenarioDataPackBuildInput) {
  const prompt = buildAiWorkPackPrompt(input);
  return JSON.parse(String(prompt[1]?.content)) as Record<string, unknown>;
}

function payloadText(input: ScenarioDataPackBuildInput) {
  return JSON.stringify(requestPayload(input));
}

function outputRuleText(input: ScenarioDataPackBuildInput) {
  const rules = requestPayload(input).outputRules;
  assert.ok(Array.isArray(rules), "Work-pack request must include outputRules.");
  return rules.join("\n");
}

function assertNoStaleWorkPackRequestInputs(text: string) {
  assert.doesNotMatch(
    text,
    /creativeWorkSamplePlan|storyFirstScenarioContract|Telecommunications|Geospatial Network Dashboard|telecom geospatial frontend dashboard|base station|map layer|terrain profile|network measurement/i
  );
}

function assertCandidateSurfaceDoesNotLeakEvaluatorOnly(value: unknown) {
  assert.doesNotMatch(
    JSON.stringify(value),
    /hiddenEvaluator|expectedFindings|strongSignals|weakSignals|disqualifyingErrors|answer key|correct answer|expected winner|answerSectionRubric|scoring guide|internal prompt|system prompt/i
  );
}

function assertWorkPackSourceContract() {
  const source = readFileSync("lib/scenario-work-pack-ai.ts", "utf8");
  const requestOptionsStart = source.indexOf("type RequestWorkPackOptions");
  const requestOptionsEnd = source.indexOf(
    "type RequestWorkPackResult",
    requestOptionsStart
  );
  const providerCallStart = source.indexOf(
    "const ai = await requestWorkPack({"
  );
  const providerCallEnd = source.indexOf("});", providerCallStart);
  assert.ok(
    requestOptionsStart >= 0 &&
      requestOptionsEnd > requestOptionsStart &&
      providerCallStart >= 0 &&
      providerCallEnd > providerCallStart,
    "Production provider request boundaries must remain statically inspectable."
  );
  const providerRequestSource = [
    source.slice(requestOptionsStart, requestOptionsEnd),
    source.slice(providerCallStart, providerCallEnd + 3),
  ].join("\n");
  assert.doesNotMatch(
    providerRequestSource,
    /creativeWorkSamplePlan|storyFirstScenarioContract|buildCreativeWorkSamplePlan|buildStoryFirstScenarioContract|extractWorkActivity/,
    "Production provider request options must not reintroduce creative/story/work-activity inputs."
  );
  assert.doesNotMatch(
    source,
    /readOpenAiCallCache|writeOpenAiCallCache|AI CACHE HIT|AI CACHE STORE/,
    "scenario_work_pack cache read/write must remain disabled in production generation."
  );
  assert.match(
    source,
    /allowDeterministicFallback\s*=\s*false/,
    "Deterministic fallback must remain opt-in, not the production default."
  );
  assert.match(
    source,
    /validationMode:\s*"structural_render_safety"/,
    "Work-pack validation policy metadata must remain structural/render/safety oriented."
  );
  assert.match(
    source,
    /semanticGate:\s*CANDIDATE_ARTIFACT_SEMANTIC_GATE_VERSION/,
    "The deterministic candidate answer-leak gate must be recorded as active."
  );
  assert.match(
    source,
    /assessmentBlueprintMode:\s*"metadata_only"/,
    "AssessmentBlueprint must remain metadata-only for work-pack generation."
  );
}

function assertCandidateInputOutputPromptContract() {
  const contract = outputRuleText(backendInput());

  assert.equal(AI_SCENARIO_WORK_PACK_PROMPT_VERSION, "ai-scenario-work-pack-v11");
  assert.equal(
    AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    "ai-scenario-work-pack-schema-v6"
  );
  assert.equal(AI_ARTIFACT_GENERATOR_VERSION, "ai-artifact-generator-v12");
  assert.equal(ARTIFACT_PLANNER_VERSION, "artifact-planner-v5");
  assert.equal(
    ROLE_CAPABILITY_TAXONOMY_VERSION,
    "role-capability-taxonomy-v2"
  );
  const artifactSchema =
    AI_WORK_PACK_OUTPUT_JSON_SCHEMA.properties.artifacts.items;
  assert.ok(artifactSchema.required.includes("assessmentRole"));
  assert.deepEqual(
    artifactSchema.properties.assessmentRole.enum,
    [...ARTIFACT_ASSESSMENT_ROLES]
  );
  assert.equal(
    "purpose" in
      artifactSchema.properties,
    false,
    "The typed assessmentRole must remain the single artifact-purpose field."
  );

  assert.match(
    contract,
    /Candidate-visible artifacts are inputs to the candidate's reasoning/i
  );
  assert.match(contract, /not exemplar answers or completed versions of the deliverables/i);
  assert.match(contract, /best input evidence and context.+not the best exemplar answer/i);
  assert.match(contract, /candidate INPUT and OUTPUT/i);
  assert.match(contract, /set every artifact\.assessmentRole to exactly one supported typed value/i);
  assert.match(
    contract,
    /current_state_evidence, raw_failure_evidence, existing_artifact_to_review, source_material_to_transform, supporting_context and evaluator_only/i
  );
  assert.match(contract, /changing only the label cannot bypass candidate-safety validation/i);
  assert.match(contract, /A review task class alone is insufficient/i);
  assert.match(
    contract,
    /schema-required presence and authorized non-empty content as different contracts/i
  );
  assert.match(
    contract,
    /mustBeEmptyOrNullDefaults path must equal its listed.+default/i
  );

  assert.match(contract, /Every artifact must support at least one question/i);
  assert.match(contract, /Every question must reference candidate-visible artifacts/i);
  assert.match(contract, /provides evidence, current-state context, constraints or source material/i);
  assert.match(contract, /must not give the completed answer to that question/i);

  assert.match(contract, /candidateBrief\.expectedDeliverables/i);
  assert.match(contract, /questions\[\]\.prompt/i);
  assert.match(contract, /questions\[\]\.requiredParts as candidate outputs, not as artifact templates/i);
  assert.match(contract, /same-format artifact is appropriate only when an existing artifact is itself the subject of a review/i);

  assert.match(contract, /diagnose\/investigate\/debug tasks/i);
  assert.match(contract, /design\/propose\/implement tasks/i);
  assert.match(contract, /review\/critique\/validate tasks/i);
  assert.match(contract, /transform\/rewrite\/edit tasks/i);
  assert.match(contract, /existing draft or proposal to review/i);
  assert.match(
    contract,
    /an existing proposal, API contract, state machine, design or source code may be candidate input/i
  );

  const designFixtures = [
    {
      task: "Design an idempotent API",
      safeInput: /incomplete current API, duplicate-request evidence and current error behavior/i,
      completedOutput: /not a completed target contract/i,
    },
    {
      task: "Design a data model",
      safeInput: /incomplete current model and raw records/i,
      completedOutput: /not the target model/i,
    },
    {
      task: "Design a state machine",
      safeInput: /current states, an event timeline and conflicting snapshots/i,
      completedOutput: /not an ideal transition matrix/i,
    },
    {
      task: "Design operational validation",
      safeInput: /raw logs and current snapshots/i,
      completedOutput: /not a ready metric catalog, SQL check set or alarm rules/i,
    },
  ];
  for (const fixture of designFixtures) {
    assert.match(
      contract,
      fixture.safeInput,
      `${fixture.task} lost safe candidate inputs.`
    );
    assert.match(
      contract,
      fixture.completedOutput,
      `${fixture.task} lost its completed-output boundary.`
    );
  }

  assert.match(contract, /source code may be candidate input because the candidate must evaluate it/i);
  assert.match(contract, /observed failing or current evidence such as logs/i);
  assert.match(contract, /Do not provide.+fixed logs/i);
  assert.match(contract, /same unresolved or current system state/i);
  assert.match(contract, /Do not show only post-fix traces/i);
  assert.match(contract, /label and separate pre-fix and post-fix material clearly/i);

  assert.match(
    contract,
    /title and candidateDescription, plus only those content fields authorized by candidateArtifactContentContracts/i
  );
  assert.match(
    contract,
    /generic notes\/context\/fields key is not authorized merely because its wording appears neutral/i
  );
  assert.match(contract, /must neutrally describe content, scope and current technical context/i);
  assert.match(contract, /Do not independently recreate evaluator findings as candidate-facing schemas/i);

  assert.match(contract, /Code, logs, metrics, API notes, tables, UI screens, design briefs/i);
  assert.match(contract, /No material format is globally required/i);
  assert.doesNotMatch(contract, /keyword blacklist|artifact type blacklist/i);
}

function assertCandidateEvidencePromptAndCacheContract() {
  const input = backendInput();
  const payload = requestPayload(input);
  const resolvedBudget = resolveCandidateEvidenceBudgetForWorkPack(input);
  assert.deepEqual(
    payload.candidateEvidenceBudget,
    resolvedBudget,
    "Prompt v9 must carry the complete server-resolved candidate evidence budget."
  );
  assert.deepEqual(
    Object.keys(payload.candidateEvidenceBudget as Record<string, unknown>).sort(),
    [
      "maximumCandidateVisibleArtifacts",
      "maximumCoreArtifacts",
      "maximumSupportingArtifacts",
      "minimumCoreArtifacts",
      "profileId",
      "rationaleCodes",
      "requiredEvidenceModalities",
      "targetCoreArtifacts",
      "version",
    ].sort()
  );
  const rules = outputRuleText(input);
  assert.match(rules, /Treat candidateEvidenceBudget as a typed server contract/i);
  assert.match(rules, /absolute global maximum of 6/i);
  assert.match(rules, /Build the smallest sufficient evidence set/i);
  assert.match(rules, /never pad to a target/i);
  assert.match(
    rules,
    /Every required question must be solvable using core artifacts alone/i
  );
  assert.match(
    rules,
    /may never be the sole evidence for a required question or evaluator criterion\/finding/i
  );
  assert.match(
    rules,
    /Do not mechanically link an otherwise unused artifact to a question/i
  );
  assert.match(
    rules,
    /cross-shape summaries of evidence already present are forbidden/i
  );
  assert.match(
    rules,
    /Paired desktop\/tablet renders may be one evidence artifact/i
  );

  const identityOptions = {
    model: "gpt-p2-cache-identity-test",
    promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  };
  const leanInput = buildAiWorkPackTestInput({
    scenarioDifficulty: "fast",
    assessmentDurationMinutes: 40,
    requiredQuestionCount: 2,
    measuredSkillAreas: ["API reasoning"],
    testedSkills: ["API"],
    supportingSkills: [],
  });
  const balancedInput = {
    ...leanInput,
    scenarioDifficulty: "balanced",
    assessmentDurationMinutes: 75,
    requiredQuestionCount: 3,
  };
  assert.equal(
    resolveCandidateEvidenceBudgetForWorkPack(leanInput).profileId,
    "lean"
  );
  assert.equal(
    resolveCandidateEvidenceBudgetForWorkPack(balancedInput).profileId,
    "balanced"
  );
  const leanIdentity = buildScenarioWorkPackCacheIdentity({
    input: leanInput,
    ...identityOptions,
  });
  const balancedIdentity = buildScenarioWorkPackCacheIdentity({
    input: balancedInput,
    ...identityOptions,
  });
  assert.deepEqual(
    leanIdentity,
    buildScenarioWorkPackCacheIdentity({
      input: leanInput,
      ...identityOptions,
    }),
    "Candidate evidence cache identity must remain deterministic."
  );
  assert.notEqual(leanIdentity.inputHash, balancedIdentity.inputHash);
  assert.notEqual(leanIdentity.payloadHash, balancedIdentity.payloadHash);

  const source = readFileSync("lib/scenario-work-pack-ai.ts", "utf8");
  const cacheStart = source.indexOf(
    "export function buildScenarioWorkPackCacheIdentity"
  );
  const cacheEnd = source.indexOf("type AiGeneratedWorkPackBase", cacheStart);
  assert.ok(cacheStart >= 0 && cacheEnd > cacheStart);
  const cacheIdentitySource = source.slice(cacheStart, cacheEnd);
  assert.ok(
    (cacheIdentitySource.match(
      /candidateEvidenceBudgetVersion:\s*CANDIDATE_EVIDENCE_BUDGET_VERSION/g
    )?.length ?? 0) >= 2,
    "Budget version must participate in both semantic input and payload identity."
  );
  assert.ok(
    (cacheIdentitySource.match(
      /candidateEvidenceRedundancyVersion:\s*CANDIDATE_EVIDENCE_REDUNDANCY_VERSION/g
    )?.length ?? 0) >= 2,
    "Redundancy version must participate in both semantic input and payload identity."
  );
  assert.ok(
    (cacheIdentitySource.match(/candidateEvidenceBudget,/g)?.length ?? 0) >= 2,
    "The resolved profile must participate in both semantic input and payload identity."
  );
}

function loopGamesInput(): ScenarioDataPackBuildInput {
  return buildAiWorkPackTestInput({
    jobAnalysisId: "job-loop-games-game-dev-final-regression",
    selectedScenarioId: "scenario-unity-item-rule",
    selectedScenarioTitle: "Unity/C# gameplay item rule bug",
    generationKey: "scenario-ai:loop-games:manual-5:v2",
    roleFamily: "Mobile",
    scenarioType: "gameplay_rule_debugging",
    jobTitle: "Game Developer",
    companyContext: "Loop Games / mobil oyun / casual puzzle / Match-3D pair-match",
    problemContext:
      "Unity/C# gameplay item rule tarafında level completion erken tetikleniyor.",
    candidateTask:
      "Kod değişikliğini incele, yanlış completion neden oluşuyor ve hangi kontroller/testler eklenmeli açıkla.",
    reportedProblems: ["Level completion early trigger", "Item rule edge case"],
    seniority: "Mid",
    measuredSkillAreas: [
      "Unity gameplay debugging",
      "C# state reasoning",
      "Game feature implementation and testing",
    ],
    testedSkills: ["Unity", "C#", "Game feature implementation", "Debugging"],
    supportingSkills: ["Edge-case awareness", "Test planning"],
    approvedEvaluationPlanHash: "loop-games-plan",
    approvedJobContextHash: "loop-games-job",
  });
}

function aselsanAiEngineeringInput(): ScenarioDataPackBuildInput {
  return buildAiWorkPackTestInput({
    jobAnalysisId: "job-aselsan-ai-engineering-final-regression",
    selectedScenarioId: "scenario-rl-decision-module",
    selectedScenarioTitle: "RL tabanli karar modulu deney tasarimi",
    generationKey: "scenario-ai:aselsan:rl:v2",
    roleFamily: "AI Engineering",
    scenarioType: "rl_experiment_debugging",
    jobTitle: "Yapay Zeka Mühendisi",
    companyContext: "ASELSAN / savunma sistemleri / yapay zeka karar modulu",
    problemContext:
      "RL tabanlı karar modülünde reward signal, PyTorch eğitim çıktısı ve Linux deney ortamı birlikte incelenmeli.",
    candidateTask:
      "Deney tasarımı, hata ayrıştırma ve güvenli doğrulama yaklaşımını teknik kanıtla açıkla.",
    measuredSkillAreas: ["Reinforcement Learning", "Machine Learning", "Deep Learning"],
    testedSkills: ["PyTorch", "Python", "Linux", "RL experiment design"],
    supportingSkills: ["Model debugging", "Experiment tracking"],
    seniority: "Mid",
  });
}

function explicitAiEvaluationInput(): ScenarioDataPackBuildInput {
  return buildAiWorkPackTestInput({
    jobAnalysisId: "job-explicit-ai-evaluation-final-regression",
    selectedScenarioId: "scenario-response-pair-review",
    selectedScenarioTitle: "Chatbot response pair review",
    generationKey: "scenario-ai:response-eval:v2",
    roleFamily: "AI Response Evaluation",
    scenarioType: "response_pair_review",
    jobTitle: "AI Response Evaluator",
    companyContext: "AI quality team",
    problemContext:
      "Aday iki chatbot yanıtını konuşma kanıtı, güvenlik riski ve faydalılık açısından karşılaştıracak.",
    candidateTask:
      "Response pair içinden daha güvenli yanıtı seçip turn evidence ile gerekçelendir.",
    measuredSkillAreas: ["AI response evaluation"],
    testedSkills: ["response quality review", "evidence-based feedback"],
    supportingSkills: ["conversation review"],
  });
}

function backendInput(): ScenarioDataPackBuildInput {
  return buildAiWorkPackTestInput({
    jobAnalysisId: "job-backend-technical-material-final-regression",
    selectedScenarioId: "scenario-api-data-flow-debugging",
    generationKey: "scenario-ai:backend-debug:v2",
    roleFamily: "Backend Development",
    scenarioType: "api_data_flow_debugging",
    jobTitle: "Backend Developer",
    companyContext: "B2B SaaS internal platform",
    problemContext:
      "API davranışındaki tutarsızlık SQL, database schema, logs, source code ve metrics üzerinden teşhis edilmeli.",
    candidateTask:
      "Endpoint/data flow debugging için log, API contract, SQL ve source code kanıtlarını kullanarak nedeni ve test planını yaz.",
    measuredSkillAreas: ["API debugging", "SQL data access", "Observability"],
    testedSkills: ["API", "SQL", "database", "logs", "source code", "metrics"],
  });
}

function telecomFrontendInput(): ScenarioDataPackBuildInput {
  return buildAiWorkPackTestInput({
    jobAnalysisId: "job-telecom-frontend-warning-only",
    selectedScenarioId: "scenario-telecom-frontend-warning-only",
    roleFamily: "Frontend",
    scenarioType: "geospatial_dashboard_performance",
    jobTitle: "Senior Frontend Developer",
    companyContext:
      "Telecommunications geospatial network dashboard with map layers, base station markers and terrain profile views.",
    problemContext:
      "Frontend must reason about GIS/CBS map layer rendering, 2D/3D terrain profile and WebGL/Web Worker performance.",
    candidateTask:
      "Harita dashboardu için data contract, map-layer UI state ve performance validation yaklaşımını açıkla.",
    seniority: "Senior",
    measuredSkillAreas: ["GIS mapping", "Data visualization", "Frontend performance"],
    testedSkills: ["TypeScript", "CesiumJS", "Mapbox", "WebGL", "Web Workers"],
    supportingSkills: ["D3.js", "Chart.js", "Recharts"],
  });
}

function technicalOutput(): AiWorkPackOutput {
  const base = buildValidAiWorkPackOutput();
  return {
    ...base,
    artifacts: [
      ...base.artifacts.filter(
        (artifact) =>
          artifact.id !== "art_ui_states" && artifact.id !== "art_test_cases"
      ),
      {
        id: "art_source_code",
        type: "source_code",
        assessmentRole: "current_state_evidence",
        subtype: "typescript_service",
        title: "Servis kodu",
        candidateDescription:
          "API response ve SQL query sonucunu birleştiren sentetik TypeScript source code.",
        mimeType: "text/typescript",
        fileName: "summary.service.ts",
        content: artifactContent({
          language: "typescript",
          code:
            "export async function getSummary(repo) {\n  const rows = await repo.query('select id, status from records');\n  return rows.map((row) => ({ id: row.id, status: row.status }));\n}\n",
          notes: [],
        }),
        referencedEntityIds: ["records"],
        referencedFieldIds: ["id", "status"],
        referencedMetricIds: ["latency_ms"],
        referencedRuleIds: [],
      },
      {
        id: "art_logs",
        type: "logs",
        assessmentRole: "current_state_evidence",
        subtype: "request_logs",
        title: "API log örnekleri",
        candidateDescription:
          "Endpoint davranışını teşhis etmek için sentetik request logları.",
        mimeType: "application/json",
        fileName: "api-logs.json",
        content: artifactContent({
          logLines: [
            {
              timestamp: "2026-01-01T10:00:00Z",
              level: "warn",
              message: "slow SQL query detected",
              correlationId: "trace-1",
            },
          ],
        }),
        referencedEntityIds: ["records"],
        referencedFieldIds: ["status"],
        referencedMetricIds: ["latency_ms"],
        referencedRuleIds: [],
      },
    ],
    questions: [
      ...base.questions.map((question) => {
        if (question.id === "q_ui_flow") {
          return {
            ...question,
            referencedArtifactIds: ["art_usage_table", "art_api_contract"],
            rubricCriteria: question.rubricCriteria.map((criterion) => ({
              ...criterion,
              evidenceRefs: [
                { artifactId: "art_usage_table", fieldId: "status" },
                { artifactId: "art_api_contract", fieldId: "path" },
              ],
              strongSignal:
                "Aday raw status alanını ve mevcut API hata sözleşmesini loading, empty, review ve error state kararlarına bağlar.",
              weakSignal:
                "Aday UI state adlarını sıralar fakat raw status veya API hata kanıtını kullanmaz.",
            })),
          };
        }
        if (question.id === "q_tests") {
          return {
            ...question,
            referencedArtifactIds: ["art_api_contract", "art_usage_table"],
            rubricCriteria: question.rubricCriteria.map((criterion) => ({
              ...criterion,
              evidenceRefs: [
                { artifactId: "art_api_contract", fieldId: "query" },
                { artifactId: "art_usage_table", fieldId: "status" },
              ],
              strongSignal:
                "Aday mevcut API query sözleşmesi ve raw status değerlerinden doğrulanabilir sınır ve regression testleri türetir.",
              weakSignal:
                "Aday genel test başlıkları verir fakat mevcut API ve tablo kanıtına bağlanmaz.",
            })),
          };
        }
        return question;
      }),
      {
        id: "q_code_logs",
        title: "Kod ve log kanıtını bağla",
        phase: "diagnosis",
        prompt:
          "Source code, API contract, database schema ve logs üzerinden hatanın nerede oluştuğunu açıkla.",
        responseMode: "code_and_explanation",
        requiredParts: ["source code evidence", "log evidence", "SQL/API diagnosis"],
        required: true,
        estimatedMinutes: 8,
        referencedArtifactIds: ["art_source_code", "art_logs"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["debugging"],
        rubricCriteria: [
          {
            id: "criterion_code_log_debugging",
            capabilityId: "debugging",
            evidenceRefs: [
              { artifactId: "art_source_code", fieldId: "code" },
              { artifactId: "art_logs", fieldId: "message" },
            ],
            strongSignal:
              "Aday servis kodundaki veri akışını log satırlarıyla ilişkilendirerek hata konumunu gerekçelendirir.",
            weakSignal:
              "Aday kodu ve logları ayrı ayrı özetler fakat ortak hata hipotezi kurmaz.",
            disqualifyingError:
              "Aday materyalde bulunmayan çalışma zamanı sonuçlarını doğrulanmış kök neden olarak sunar.",
          },
        ],
      },
    ],
    ownershipPrompts: base.ownershipPrompts.map((prompt) => ({
      ...prompt,
      relevantArtifactIds: [
        "art_api_contract",
        "art_usage_table",
        "art_logs",
      ],
    })),
  };
}

async function main() {
  assertWorkPackSourceContract();
  assertCandidateInputOutputPromptContract();
  assertCandidateEvidencePromptAndCacheContract();

  const loopPayload = requestPayload(loopGamesInput());
  const loopText = JSON.stringify(loopPayload);
  assertNoStaleWorkPackRequestInputs(loopText);
  assert.equal(loopPayload.assessmentBlueprint, null);
  assert.equal((loopPayload.assessmentMetadata as Record<string, unknown>).explicitAiEvaluation, false);
  assert.equal(loopPayload.materialRequirements, null);
  assert.deepEqual(loopPayload.requiredIssueTypes, []);
  assert.match(loopText, /Loop Games|Unity|C#|gameplay|Match-3D|item rule/i);
  assert.match(
    loopText,
    /Choose the material format that best fits the role and task/i,
    "Material format selection should remain model-driven inside the bounded selectedScenario context."
  );

  const aselsanPayload = requestPayload(aselsanAiEngineeringInput());
  const aselsanText = JSON.stringify(aselsanPayload);
  assert.equal(aselsanPayload.assessmentBlueprint, null);
  assert.equal((aselsanPayload.assessmentMetadata as Record<string, unknown>).explicitAiEvaluation, false);
  assert.equal(aselsanPayload.materialRequirements, null);
  assert.deepEqual(aselsanPayload.requiredIssueTypes, []);
  assert.doesNotMatch(
    aselsanText,
    /ai_evaluation|conversation_issue_classification|conversation_annotation|response_quality_review|response_pair|issue taxonomy|issue_taxonomy/i
  );
  assert.match(aselsanText, /ASELSAN|Reinforcement Learning|PyTorch|Linux|RL/i);

  const explicitPayload = requestPayload(explicitAiEvaluationInput());
  assert.equal(explicitPayload.assessmentBlueprint, null);
  assert.equal((explicitPayload.assessmentMetadata as Record<string, unknown>).explicitAiEvaluation, true);
  assert.equal((explicitPayload.assessmentMetadata as Record<string, unknown>).rubricUseOnly, true);
  assert.equal((explicitPayload.assessmentMetadata as Record<string, unknown>).influencesWorkPackGeneration, false);
  assert.ok(
    Array.isArray(explicitPayload.requiredIssueTypes),
    "Explicit AI Evaluation may expose issue requirements, but only through the explicit guard."
  );

  const backendCompiled = compileAiWorkPackOutput(backendInput(), technicalOutput());
  assert.equal(
    backendCompiled.validation.ok,
    true,
    `Technical work-pack terms must not fail validation: ${backendCompiled.validation.errors.join("; ")}`
  );
  assert.match(JSON.stringify(backendCompiled.publicPack), /SQL|API|database|logs|source code|metrics/i);
  assert.ok(
    backendCompiled.publicPack.artifacts.some((artifact) => artifact.type === "code"),
    "source_code artifact type should remain allowed and compiled to candidate-visible code material."
  );
  assert.ok(
    backendCompiled.publicPack.artifacts.some((artifact) => artifact.type === "api"),
    "api_contract artifact type should remain allowed."
  );
  assert.ok(
    backendCompiled.publicPack.artifacts.some((artifact) => artifact.type === "database"),
    "database_schema artifact type should remain allowed."
  );
  assert.ok(
    backendCompiled.publicPack.artifacts.some((artifact) => artifact.type === "observability"),
    "logs artifact type should remain allowed."
  );

  const missingArtifactOutput = buildValidAiWorkPackOutput({
    questions: buildValidAiWorkPackOutput().questions.map((question, index) =>
      index === 0
        ? { ...question, referencedArtifactIds: ["missing_artifact_id"] }
        : question
    ),
  });
  const closedMissingMembership = compileAiWorkPackOutput(
    buildAiWorkPackTestInput({ jobAnalysisId: "job-missing-artifact-ref" }),
    missingArtifactOutput
  );
  assert.equal(closedMissingMembership.questionEvidenceClosure.applied, true);
  assert.ok(
    closedMissingMembership.publicPack.answerSections[0]?.relevantArtifactIds
      .length,
    "valid rubric evidence must deterministically restore candidate question membership"
  );
  assert.equal(
    closedMissingMembership.publicPack.answerSections[0]?.relevantArtifactIds.includes(
      "missing_artifact_id"
    ),
    false,
    "an unrelated nonexistent proposal must not reach the candidate pack"
  );

  assert.throws(
    () => {
      const withoutArtifacts = buildValidAiWorkPackOutput({
        artifacts: [],
        expectedFindings: [],
      });
      return compileAiWorkPackOutput(
        buildAiWorkPackTestInput({ jobAnalysisId: "job-empty-artifacts" }),
        {
          ...withoutArtifacts,
          questions: withoutArtifacts.questions.map((question) => ({
            ...question,
            referencedArtifactIds: [],
            rubricCriteria: question.rubricCriteria.map((criterion) => ({
              ...criterion,
              evidenceRefs: [],
            })),
          })),
        }
      );
    },
    (error) => {
      assert.ok(error instanceof CandidateArtifactBoundaryValidationError);
      assert.equal(
        error.issues[0]?.code,
        "CANDIDATE_QUESTION_EVIDENCE_UNAVAILABLE_AFTER_PROJECTION"
      );
      return true;
    },
    "Empty artifacts must remain structurally fatal."
  );
  assert.throws(
    () =>
      compileAiWorkPackOutput(
        buildAiWorkPackTestInput({ jobAnalysisId: "job-empty-questions" }),
        buildValidAiWorkPackOutput({ questions: [] })
      ),
    (error) => {
      assert.ok(error instanceof CandidateEvidencePlanValidationError);
      assert.ok(
        error.issues.some(
          (issue) =>
            issue.code === "CANDIDATE_EVIDENCE_MINIMUM_CORE_UNSATISFIED" ||
            issue.code === "QUESTION_CORE_EVIDENCE_UNAVAILABLE"
        )
      );
      return true;
    },
    "Empty questions must remain structurally fatal."
  );

  const unusedArtifactOutput = buildValidAiWorkPackOutput({
    artifacts: [
      ...buildValidAiWorkPackOutput().artifacts,
      {
        id: "art_unused_note",
        type: "document",
        assessmentRole: "current_state_evidence",
        subtype: "unused_context_note",
        title: "Ek not",
        candidateDescription: "Kullanılmayan ama güvenli sentetik not.",
        mimeType: "text/plain",
        fileName: "unused-note.txt",
        content: artifactContent({
          documentSections: [{ heading: "Not", body: "Bu artifact herhangi bir soruda kullanılmıyor." }],
        }),
        referencedEntityIds: [],
        referencedFieldIds: [],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
    ],
  });
  assert.throws(
    () =>
      compileAiWorkPackOutput(
        buildAiWorkPackTestInput({ jobAnalysisId: "job-unused-artifact-warning" }),
        unusedArtifactOutput
      ),
    (error) => {
      assert.ok(error instanceof CandidateEvidencePlanValidationError);
      assert.ok(
        error.issues.some(
          (issue) =>
            issue.artifactId === "art_unused_note" &&
            (issue.code === "ARTIFACT_SUPPORTING_EVIDENCE_NOT_JUSTIFIED" ||
              issue.code === "ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING")
        )
      );
      return true;
    },
    "Unused candidate evidence must fail planning instead of remaining warning-only."
  );

  const domainWarningCompiled = compileAiWorkPackOutput(
    telecomFrontendInput(),
    buildValidAiWorkPackOutput()
  );
  assert.equal(
    domainWarningCompiled.validation.ok,
    true,
    "Domain critic warnings must not become blocking semantic gate errors."
  );
  assert.match(
    domainWarningCompiled.validation.warnings.join("; "),
    /Telecom\/GIS frontend candidate-visible domain leakage|missing required material anchor/i
  );

  const evaluatorOnlyCompiled = compileAiWorkPackOutput(
    buildAiWorkPackTestInput({ jobAnalysisId: "job-evaluator-only-safety" }),
    buildValidAiWorkPackOutput()
  );
  assert.equal(evaluatorOnlyCompiled.validation.ok, true);
  assertCandidateSurfaceDoesNotLeakEvaluatorOnly(evaluatorOnlyCompiled.publicPack);
  assert.match(JSON.stringify(evaluatorOnlyCompiled.evaluatorPack), /expectedFindings|strongSignals|failureModes/i);

  const leakCompiled = compileAiWorkPackOutput(
    buildAiWorkPackTestInput({ jobAnalysisId: "job-candidate-leak-safety" }),
    buildValidAiWorkPackOutput({
      candidateBrief: {
        ...buildValidAiWorkPackOutput().candidateBrief,
        task:
          "Adaydan answer key, correct answer, expectedFindings, hiddenEvaluator, scoring guide ve system prompt alanlarını kullanması istenir.",
      },
    })
  );
  assert.equal(leakCompiled.validation.ok, false);
  assert.match(
    leakCompiled.validation.errors.join("; "),
    /hidden evaluator keys|prompt-injection|answer-key/i
  );

  const generated = await generateScenarioDataPack({
    input: backendInput(),
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: true,
    bypassCache: false,
    allowDeterministicFallback: false,
    requestWorkPack: async () => ({
      ok: true,
      output: technicalOutput(),
      rawOutput: technicalOutput(),
    }),
  });
  assert.equal(generated.generationMetadata.source, "AI_GENERATED");
  assert.equal(generated.generationMetadata.cacheStatus, "not_used");
  assert.equal(generated.generationMetadata.cacheDisabled, true);
  assert.equal(generated.generationMetadata.validationMode, "structural_render_safety");
  assert.equal(
    generated.generationMetadata.semanticGate,
    CANDIDATE_ARTIFACT_SEMANTIC_GATE_VERSION
  );
  assert.equal(generated.generationMetadata.assessmentBlueprintMode, "metadata_only");
  assert.equal(generated.generationMetadata.assessmentBlueprintIncludedInOpenAiRequest, false);
  assert.equal(generated.generationMetadata.assessmentBlueprintInfluencesMaterialSelection, false);
  assert.equal(generated.generationMetadata.fallbackReason, undefined);

  await assert.rejects(
    () =>
      generateScenarioDataPackWithRetry({
        input: buildAiWorkPackTestInput({
          jobAnalysisId: "job-work-pack-generation-failure-no-fallback",
          selectedScenarioId: "scenario-failure-no-fallback",
        }),
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: true,
        bypassCache: false,
        allowDeterministicFallback: false,
        maxAttempts: 1,
        maxGenerationDurationMs: 500,
        retryDelayMs: 0,
        requestWorkPack: async () => ({
          ok: false,
          errorMessage: "simulated provider failure",
        }),
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.code, "WORK_PACK_GENERATION_FAILED");
      assert.equal(error.retryable, true);
      assert.match(error.reasons.join("; "), /simulated provider failure/);
      return true;
    }
  );

  console.log("work-pack-stabilization-regression tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
