import assert from "node:assert/strict";
import { candidateReportedObservations } from "../lib/candidate-reported-observations";
import {
  buildAiWorkPackPrompt,
  generateScenarioDataPack,
} from "../lib/scenario-work-pack-ai";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

async function main() {
  const output = buildValidAiWorkPackOutput();
  const candidateProblem = output.candidateBrief.problem;
  const approvedObservation =
    "Kullanıcılar aynı kaydın farklı ekranlarda farklı durumunu görüyor.";
  const aiRuleDescription = "Aynı tenant kontrolü yapılmalıdır.";
  const selfLabeledCompanyRuleDescription =
    "Scenario pack ile application eşleşmesi doğrulanmalıdır.";
  const evaluatorFindingDescription =
    "Aday application ve scenario package eşleşmesindeki kök nedeni bulur.";
  const strongSignal = "EVALUATOR_ONLY_STRONG_SIGNAL";
  const weakSignal = "EVALUATOR_ONLY_WEAK_SIGNAL";
  const disqualifyingError = "EVALUATOR_ONLY_DISQUALIFYING_ERROR";

  output.businessRules = [
    ...output.businessRules,
    {
      id: "rule_tenant_match",
      description: aiRuleDescription,
      sourceType: "ai_proposed",
      value: true,
      unit: null,
      scope: "scenario_package_creation",
      rationale: "AI-generated evaluator guidance.",
      candidateVisible: false,
      sourceRefIds: [],
    },
    {
      id: "rule_self_labeled_company",
      description: selfLabeledCompanyRuleDescription,
      sourceType: "company_provided",
      value: true,
      unit: null,
      scope: "scenario_package_creation",
      rationale: "The model supplied this source label itself.",
      candidateVisible: false,
      sourceRefIds: [],
    },
  ];
  output.expectedFindings = [
    ...output.expectedFindings,
    {
      id: "finding_package_match",
      description: evaluatorFindingDescription,
      derivationMode: "diagnose",
      requiredEvidenceRefs: [
        { artifactId: "art_api_contract", fieldId: "path" },
      ],
      requiredRuleIds: ["rule_tenant_match"],
      candidateVisible: false,
    },
  ];
  output.hiddenEvaluator = {
    strongSignals: [
      ...output.hiddenEvaluator.strongSignals,
      "extra strong signal 1",
      "extra strong signal 2",
      strongSignal,
    ],
    weakSignals: [
      ...output.hiddenEvaluator.weakSignals,
      "extra weak signal 1",
      "extra weak signal 2",
      "extra weak signal 3",
      weakSignal,
    ],
    disqualifyingErrors: [
      ...output.hiddenEvaluator.disqualifyingErrors,
      "extra disqualifying error 1",
      "extra disqualifying error 2",
      "extra disqualifying error 3",
      disqualifyingError,
    ],
  };
  output.artifacts = [
    ...output.artifacts.filter((artifact) => artifact.id !== "art_db_schema"),
    {
      id: "art_request_logs",
      type: "logs",
      assessmentRole: "current_state_evidence",
      subtype: "request_trace",
      title: "İstek logları",
      candidateDescription: "Paket oluşturma isteğine ait sentetik log satırları.",
      mimeType: "application/json",
      fileName: "request-logs.json",
      content: artifactContent({
        logLines: [
          {
            timestamp: "2026-07-13T09:00:00Z",
            level: "error",
            message: "package relation mismatch",
            correlationId: "trace-package-1",
          },
        ],
      }),
      referencedEntityIds: ["scenario_package"],
      referencedFieldIds: ["application_id", "scenario_package_id"],
      referencedMetricIds: [],
      referencedRuleIds: [],
    },
  ];
  output.questions[1] = {
    ...output.questions[1],
    referencedArtifactIds: [
      ...output.questions[1].referencedArtifactIds.filter(
        (artifactId) => artifactId !== "art_db_schema"
      ),
      "art_request_logs",
    ],
  };

  const input = buildAiWorkPackTestInput({
    problemContext: `  ${candidateProblem}  `,
    reportedProblems: [
      candidateProblem,
      ` ${approvedObservation} `,
      approvedObservation,
    ],
  });
  const result = await generateScenarioDataPack({
    input,
    cacheEnabled: false,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      AI_SCENARIO_API_KEY: "test-key",
      AI_SCENARIO_MODEL: "unit-work-pack-model",
    },
    requestWorkPack: async () => ({
      ok: true,
      output,
      rawOutput: output,
      tokenUsage: { input_tokens: 100, output_tokens: 200 },
    }),
  });

  assert.equal(result.generationMetadata.source, "AI_GENERATED");
  assert.equal(result.generationMetadata.model, "unit-work-pack-model");
  assert.equal(result.generationMetadata.cacheStatus, "not_used");
  assert.equal(result.validation.ok, true, result.validation.errors.join("; "));
  assert.equal(result.publicPack.scenarioFormat, "internal_tool_implementation");

  const artifactTypes = result.publicPack.artifacts.map((artifact) => artifact.type);
  for (const required of [
    "data",
    "api",
    "ui_ux",
    "repro_observation",
    "observability",
  ] as const) {
    assert.ok(artifactTypes.includes(required), `missing ${required} artifact`);
  }
  assert.equal(
    artifactTypes.includes("testing"),
    false,
    "fresh generation must not emit the ambiguous legacy testing type"
  );

  const serialized = JSON.stringify(result.publicPack);
  assert.match(serialized, /liters_per_100_km/);
  assert.doesNotMatch(serialized, /14\.5 L\/100 km/);
  assert.doesNotMatch(
    serialized,
    /VH-014|VH-022|VH-031|TR-FLEET|REVIEW_THRESHOLD_LITERS_PER_100_KM|17 L\/100 km/
  );
  assert.doesNotMatch(serialized, /hiddenEvaluator|answerSectionRubric|expectedFindings/);
  assert.doesNotMatch(
    serialized,
    new RegExp(
      [
        aiRuleDescription,
        selfLabeledCompanyRuleDescription,
        evaluatorFindingDescription,
        strongSignal,
        weakSignal,
        disqualifyingError,
      ].join("|")
    )
  );
  assert.deepEqual(result.publicPack.reportedObservations, [
    candidateProblem,
    approvedObservation,
  ]);
  assert.deepEqual(result.publicPack.publicFacts, [
    candidateProblem,
    approvedObservation,
  ]);
  assert.equal(
    result.publicPack.artifacts.some(
      (artifact) =>
        typeof artifact.content === "object" &&
        artifact.content !== null &&
        Object.prototype.hasOwnProperty.call(artifact.content, "businessRules")
    ),
    false
  );

  const evaluatorSerialized = JSON.stringify(result.evaluatorPack);
  for (const evaluatorOnlyValue of [
    aiRuleDescription,
    selfLabeledCompanyRuleDescription,
    evaluatorFindingDescription,
    strongSignal,
    weakSignal,
    disqualifyingError,
  ]) {
    assert.match(evaluatorSerialized, new RegExp(evaluatorOnlyValue));
  }

  const dataArtifact = result.publicPack.artifacts.find(
    (artifact) => artifact.id === "art_usage_table"
  );
  assert.ok(dataArtifact);
  const rows = (dataArtifact.content as { rows?: Array<Record<string, unknown>> }).rows ?? [];
  assert.equal(rows[0]?.liters_per_100_km, 15.8);
  assert.equal(rows[0]?.status, "needs_review");
  assert.equal(rows[1]?.status, "ok");

  const apiArtifact = result.publicPack.artifacts.find(
    (artifact) => artifact.id === "art_api_contract"
  );
  assert.match(JSON.stringify(apiArtifact?.content), /month=YYYY-MM/);
  const logArtifact = result.publicPack.artifacts.find(
    (artifact) => artifact.id === "art_request_logs"
  );
  assert.equal(logArtifact?.fileName, "request-logs.json");
  assert.match(JSON.stringify(logArtifact?.content), /package relation mismatch/);

  const oldPackWithContaminatedPublicFacts = {
    candidateBrief: {
      problem: "Gerçek problem",
      task: "Görev",
      expectedDeliverables: ["Çıktı"],
    },
    publicFacts: [
      "Gerçek problem",
      "Aynı tenant doğrulanmalıdır",
      "422 dönmelidir",
    ],
  } as Parameters<typeof candidateReportedObservations>[0] & {
    publicFacts: string[];
  };
  assert.deepEqual(
    candidateReportedObservations(oldPackWithContaminatedPublicFacts),
    ["Gerçek problem"],
    "old packages must fall back only to candidateBrief.problem"
  );
  assert.deepEqual(
    candidateReportedObservations({
      candidateBrief: {
        problem: "Eski problem",
        task: "Görev",
        expectedDeliverables: ["Çıktı"],
      },
      reportedObservations: [" Gözlem ", "Gözlem", ""],
    }),
    ["Gözlem"],
    "new packages must use the explicit observation field with exact trim/dedupe"
  );

  const promptText = JSON.stringify(buildAiWorkPackPrompt(input));
  assert.match(promptText, /Every businessRule is evaluator-only/);
  assert.match(promptText, /Every expectedFinding is evaluator-only/);

  console.log("ai-artifact-generation tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
