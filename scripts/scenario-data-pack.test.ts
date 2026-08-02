import assert from "node:assert/strict";
import {
  buildScenarioDataPack,
  dataPackTableToCsv,
  parseScenarioDataPack,
  requiresScenarioDataPack,
  SCENARIO_DATA_PACK_VERSION,
  validateScenarioDataPack,
} from "../lib/scenario-data-pack";
import { buildTrustedEvaluatorSourceLedgerIdentity } from "../lib/evaluator-provenance";

function main() {
  const input = {
    jobAnalysisId: "job_fullstack_fleet_001",
    selectedScenarioId: "scenario_fleet_fuel_001",
    scenarioDifficulty: "deep",
    assessmentDurationMinutes: 75,
    requiredQuestionCount: 4,
    generationKey: "job_fullstack_fleet_001:selected",
    roleFamily: "Full Stack Development",
    scenarioType: "Araç Bazlı Yakıt Tüketimini Gösteren Raporlama ve Tutarsızlık Kontrolü",
    jobTitle: "Junior Full-Stack Developer",
    companyContext: "Lojistik ve taşımacılık operasyonları",
    problemContext:
      "Araç bazlı yakıt tüketimi raporunda bazı araçların km ve litre değerleri tutarsız görünüyor.",
    candidateTask:
      "API, veri modeli ve UI validation akışını düşünerek araç/yakıt/km tutarsızlığını çözün.",
    reportedProblems: ["Yakıt/km raporunda araç bazlı tutarsızlık"],
    seniority: "Junior",
    measuredSkillAreas: ["Full-stack implementation", "Validation thinking"],
    testedSkills: ["API", "Database schema", "React UI state", "Test"],
    supportingSkills: ["SQL awareness"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  };

  assert.equal(
    requiresScenarioDataPack({
      roleFamily: input.roleFamily,
      scenarioType: input.scenarioType,
      measuredSkillAreas: input.measuredSkillAreas,
      testedSkills: input.testedSkills,
    }),
    true
  );

  const first = buildScenarioDataPack(input);
  const second = buildScenarioDataPack(input);
  const third = buildScenarioDataPack({
    ...input,
    selectedScenarioId: "scenario_fleet_fuel_002",
    generationKey: "job_fullstack_fleet_001:selected:rerun",
  });

  assert.equal(first.validation.ok, true, first.validation.errors.join("; "));
  assert.deepEqual(first.publicPack, second.publicPack);
  assert.equal(first.publicPack.packHash, second.publicPack.packHash);
  assert.notEqual(first.publicPack.packHash, third.publicPack.packHash);
  assert.equal(first.publicPack.version, SCENARIO_DATA_PACK_VERSION);
  assert.equal(first.publicPack.kind, "scenario_work_pack");
  assert.equal(first.evaluatorPack.caseHash, first.publicPack.caseHash);
  assert.equal(first.evaluatorPack.candidatePackHash, first.publicPack.packHash);

  const trustedEvaluatorSourceLedger = [
    {
      id: "manual_review_policy",
      sourceType: "manual_override" as const,
      sourcePath: "approvedEvaluationApproach.reviewPolicy",
      statement:
        "Candidate answers must ground every decision in the supplied work-pack evidence.",
    },
  ];
  const trustedLedgerBuild = buildScenarioDataPack({
    ...input,
    trustedEvaluatorSourceLedger,
  });
  assert.equal(
    trustedLedgerBuild.evaluatorPack.trustedSourceLedgerIdentity,
    buildTrustedEvaluatorSourceLedgerIdentity(trustedEvaluatorSourceLedger)
  );
  assert.equal(
    trustedLedgerBuild.validation.ok,
    true,
    trustedLedgerBuild.validation.errors.join("; ")
  );

  const artifactTypes = first.publicPack.artifacts.map((artifact) => artifact.type);
  assert.ok(artifactTypes.length <= 5, "discriminating evidence budget should cap material at five");
  assert.ok(artifactTypes.includes("data"), "analysis task should include raw data");
  assert.ok(artifactTypes.includes("api"), "full-stack pack should include api");
  assert.ok(artifactTypes.includes("database"), "full-stack pack should include database");
  assert.ok(artifactTypes.includes("ui_ux"), "full-stack pack should include UI state");
  assert.ok(artifactTypes.includes("testing"), "full-stack pack should include testing");

  const serializedPublic = JSON.stringify(first.publicPack);
  assert.doesNotMatch(
    serializedPublic,
    /users|events|purchases|purchase_funnel|payment_provider|store_opened|item_selected|payment_initiated|purchase_completed/i
  );
  assert.doesNotMatch(
    serializedPublic,
    /expectedFindings|hiddenAnomalies|answerSectionRubric|scoringGuidance/i
  );
  assert.doesNotMatch(serializedPublic, /@/);
  assert.match(serializedPublic, /vehicle|fuel|yakıt|km/i);

  const artifactIds = new Set(first.publicPack.artifacts.map((artifact) => artifact.id));
  for (const section of first.publicPack.answerSections) {
    assert.ok(section.relevantArtifactIds.length > 0, `${section.id} references artifacts`);
    for (const artifactId of section.relevantArtifactIds) {
      assert.ok(artifactIds.has(artifactId), `${section.id} missing ${artifactId}`);
    }
  }

  for (const prompt of first.publicPack.ownershipPrompts) {
    assert.equal(/expected|answer key|scoring/i.test(prompt.prompt), false);
    assert.ok(prompt.relevantArtifactIds.every((artifactId) => artifactIds.has(artifactId)));
  }

  const validation = validateScenarioDataPack(
    first.publicPack,
    first.evaluatorPack
  );
  assert.equal(validation.ok, true, validation.errors.join("; "));

  const tableArtifact = first.publicPack.artifacts.find(
    (artifact) => artifact.type === "data"
  );
  if (tableArtifact) {
    const csv = dataPackTableToCsv(tableArtifact);
    assert.match(csv, /vehicle|fuel|km|event_id/i);
  }

  const invalid = structuredClone(first.publicPack);
  invalid.answerSections[0].relevantArtifactIds.push("missing_artifact");
  assert.equal(validateScenarioDataPack(invalid, first.evaluatorPack).ok, false);

  const legacy = parseScenarioDataPack(
    JSON.stringify({
      version: "scenario-data-pack-v1",
      datasetId: "legacy_001",
      datasetHash: "1234567890abcdef",
      title: "Legacy Funnel",
      description: "Old pack",
      syntheticDataNotice: "Synthetic",
      candidateBrief: {
        problem: "Old problem",
        task: "Old task",
        expectedDeliverables: ["SQL"],
      },
      tables: [
        {
          name: "users",
          description: "Legacy table",
          columns: [{ name: "user_id" }],
          rows: [{ user_id: "user_001" }],
        },
      ],
      answerSections: [],
      ownershipPrompts: [],
    })
  );
  assert.equal(legacy?.legacyAdapterSource, "scenario-data-pack-v1");
  assert.equal(legacy?.version, SCENARIO_DATA_PACK_VERSION);

  console.log("scenario-data-pack tests passed");
}

main();
