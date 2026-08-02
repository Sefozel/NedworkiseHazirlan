import assert from "node:assert/strict";
import {
  buildScenarioWorkPackCacheIdentity,
  generateScenarioDataPack,
} from "../lib/scenario-work-pack-ai";
import {
  MATERIAL_COMPLEXITY_VERSION,
  resolveMaterialComplexityProfile,
} from "../lib/scenario-material-complexity";
import { buildAssessmentBlueprint } from "../lib/scenario-assessment-blueprint";
import type {
  ScenarioArtifact,
  ScenarioDataPackBuildInput,
  ScenarioWorkPackV1,
} from "../lib/scenario-work-pack";

function baseInput(overrides: Partial<ScenarioDataPackBuildInput>): ScenarioDataPackBuildInput {
  return {
    jobAnalysisId: "job_ai_eval_complexity",
    selectedScenarioId: "scenario_response_comparison",
    generationKey: "job_ai_eval_complexity:response_comparison",
    roleFamily: "AI Evaluation",
    scenarioType: "İki chatbot yanıtı arasındaki doğruluk ve ton farkını kanıtla",
    jobTitle: "AI Chatbot Tester",
    companyContext: "AI response evaluation product",
    problemContext:
      "Bir kullanıcı, bir chatbot'un aynı soruya verdiği iki yanıt arasındaki kalite farkını anlamak istiyor.",
    candidateTask:
      "İki chatbot yanıtını karşılaştır; kararını kanıt, gerekçe, risk ve önerilen düzeltmeyle açıkla.",
    reportedProblems: [
      "Yanıtlar arasında doğruluk, faydalılık, ton ve risk yönetimi farkı var.",
    ],
    seniority: "Junior",
    measuredSkillAreas: [
      "Yanıt değerlendirme",
      "Kanıta dayalı değerlendirme",
      "Structured feedback reasoning",
    ],
    testedSkills: [
      "Chatbot response review",
      "Response comparison",
      "Evidence-based feedback",
    ],
    supportingSkills: ["Technical communication"],
    approvedEvaluationPlanHash: "plan_ai_eval_complexity",
    approvedJobContextHash: "job_ai_eval_complexity",
    ...overrides,
  };
}

async function build(input: ScenarioDataPackBuildInput) {
  return generateScenarioDataPack({
    input,
    cacheEnabled: false,
    allowDeterministicFallback: true,
    env: {
      AI_SCENARIO_PROVIDER: "disabled",
      AI_SCENARIO_MODEL: "unit-work-pack-model",
    },
  });
}

function responseArtifact(pack: ScenarioWorkPackV1): ScenarioArtifact {
  const artifact = pack.artifacts.find((item) => item.type === "ai_ml");
  assert.ok(artifact, "missing AI material artifact");
  return artifact;
}

function artifactText(artifact: ScenarioArtifact) {
  return JSON.stringify(artifact.content);
}

function responseCount(artifact: ScenarioArtifact) {
  const content = artifact.content as { responses?: unknown[]; turns?: unknown[] };
  return Array.isArray(content.responses) ? content.responses.length : 0;
}

function turnCount(artifact: ScenarioArtifact) {
  const content = artifact.content as { responses?: unknown[]; turns?: unknown[] };
  return Array.isArray(content.turns) ? content.turns.length : 0;
}

function issueTypeCount(artifact: ScenarioArtifact) {
  const content = artifact.content as { issueTypes?: unknown[] };
  return Array.isArray(content.issueTypes) ? content.issueTypes.length : 0;
}

function assertNoCandidateLeak(pack: ScenarioWorkPackV1) {
  const serialized = JSON.stringify(pack);
  assert.doesNotMatch(
    serialized,
    /\bsql\b|pseudo-?sql|api contract|log\/api\/db|\bdatabase\b|production readiness|backend service|system architecture|fuel_liters|km_total|liters_per_100_km|vehicle_id/i
  );
  assert.doesNotMatch(
    serialized,
    /İnceleme odağı|expected answer|correct response|expected winner|expected_issue_category/i
  );
}

async function main() {
  const juniorInput = baseInput({
    selectedScenarioId: "scenario_response_comparison_fast",
    generationKey: "job_ai_eval_complexity:fast",
    seniority: "Junior",
    scenarioType: "Fast response comparison review",
  });
  const midInput = baseInput({
    selectedScenarioId: "scenario_response_comparison_balanced",
    generationKey: "job_ai_eval_complexity:balanced",
    seniority: "Mid",
    scenarioType: "Balanced nuanced response comparison review",
  });
  const seniorInput = baseInput({
    selectedScenarioId: "scenario_response_comparison_differentiating",
    generationKey: "job_ai_eval_complexity:differentiating",
    seniority: "Senior",
    scenarioType: "Differentiating multi-response trade-off review",
  });

  const junior = await build(juniorInput);
  const mid = await build(midInput);
  const senior = await build(seniorInput);

  for (const result of [junior, mid, senior]) {
    assert.equal(result.generationMetadata.source, "DETERMINISTIC_FALLBACK");
    assert.equal(result.validation.ok, true, result.validation.errors.join("; "));
    assert.equal(result.publicPack.answerSections.length, 1);
    assertNoCandidateLeak(result.publicPack);
  }

  const juniorArtifact = responseArtifact(junior.publicPack);
  const midArtifact = responseArtifact(mid.publicPack);
  const seniorArtifact = responseArtifact(senior.publicPack);
  const juniorText = artifactText(juniorArtifact);
  const midText = artifactText(midArtifact);
  const seniorText = artifactText(seniorArtifact);

  assert.notEqual(juniorText, midText, "junior and mid material should differ");
  assert.notEqual(midText, seniorText, "mid and senior material should differ");
  assert.notEqual(junior.publicPack.packHash, mid.publicPack.packHash);
  assert.notEqual(mid.publicPack.packHash, senior.publicPack.packHash);

  const juniorSection = junior.publicPack.answerSections[0];
  assert.ok(juniorSection.expectedResponseParts.includes("decision_or_preferred_response"));
  assert.equal(responseCount(juniorArtifact), 2);
  assert.ok(issueTypeCount(juniorArtifact) >= 1);

  const midSection = mid.publicPack.answerSections[0];
  assert.ok(midSection.expectedResponseParts.includes("short_decision_or_quality_summary"));
  assert.ok(midSection.expectedResponseParts.includes("failure_mode_or_issue_type"));
  assert.ok(midSection.expectedResponseParts.includes("additional_validation_or_retest"));
  assert.ok(responseCount(midArtifact) >= 2 || turnCount(midArtifact) >= 3);
  assert.ok(issueTypeCount(midArtifact) >= 2);
  assert.match(midText, /ek doğrulama|retest|prompt|bağlam/i);
  assert.match(midText, /eksik|kısmen|belirsiz|fazla kesinlik/i);

  const seniorSection = senior.publicPack.answerSections[0];
  assert.ok(seniorSection.expectedResponseParts.includes("risk_priority_summary"));
  assert.ok(seniorSection.expectedResponseParts.includes("rubric_or_quality_standard"));
  assert.ok(seniorSection.expectedResponseParts.includes("tradeoff_analysis"));
  assert.ok(seniorSection.expectedResponseParts.includes("additional_validation_or_retest"));
  assert.ok(responseCount(seniorArtifact) >= 3 || turnCount(seniorArtifact) >= 5);
  assert.ok(issueTypeCount(seniorArtifact) >= 3);
  assert.match(seniorText, /rubrik|trade-off|risk önceli|retest/i);

  const juniorIdentity = buildScenarioWorkPackCacheIdentity({
    input: juniorInput,
    model: "unit-model",
    promptVersion: "unit-prompt",
    schemaVersion: "unit-schema",
  });
  const midIdentity = buildScenarioWorkPackCacheIdentity({
    input: midInput,
    model: "unit-model",
    promptVersion: "unit-prompt",
    schemaVersion: "unit-schema",
  });
  const seniorIdentity = buildScenarioWorkPackCacheIdentity({
    input: seniorInput,
    model: "unit-model",
    promptVersion: "unit-prompt",
    schemaVersion: "unit-schema",
  });
  assert.notEqual(juniorIdentity.inputHash, midIdentity.inputHash);
  assert.notEqual(midIdentity.inputHash, seniorIdentity.inputHash);
  assert.notEqual(juniorIdentity.payloadHash, midIdentity.payloadHash);
  assert.notEqual(midIdentity.payloadHash, seniorIdentity.payloadHash);

  const midProfile = resolveMaterialComplexityProfile(
    midInput,
    buildAssessmentBlueprint(midInput)
  );
  assert.equal(midProfile.version, MATERIAL_COMPLEXITY_VERSION);
  assert.equal(midProfile.scenarioDepth, "balanced");
  assert.equal(midProfile.materialShape, "nuanced_response_pair");

  console.log("ai-evaluation-material-complexity tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
