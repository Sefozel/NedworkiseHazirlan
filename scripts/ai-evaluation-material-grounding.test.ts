import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildAssessmentBlueprint } from "../lib/scenario-assessment-blueprint";
import {
  MATERIAL_COMPLEXITY_VERSION,
  resolveMaterialComplexityProfile,
} from "../lib/scenario-material-complexity";
import {
  MATERIAL_REQUIREMENTS_VERSION,
  deriveAiEvaluationMaterialRequirements,
  materialRequirementsIdentity,
  validateAiEvaluationScenarioMaterialCoverage,
} from "../lib/scenario-material-requirements";
import {
  buildScenarioWorkPackCacheIdentity,
  generateScenarioDataPack,
} from "../lib/scenario-work-pack-ai";
import type {
  ScenarioDataPackBuildInput,
  ScenarioWorkPackV1,
} from "../lib/scenario-work-pack";

function baseInput(
  overrides: Partial<ScenarioDataPackBuildInput>
): ScenarioDataPackBuildInput {
  return {
    jobAnalysisId: "job_ai_eval_grounding",
    selectedScenarioId: "scenario_ai_eval_grounding",
    selectedScenarioTitle: "AI chatbot response grounding",
    generationKey: "job_ai_eval_grounding:selected",
    roleFamily: "AI Evaluation",
    scenarioType: "AI chatbot conversation review",
    jobTitle: "AI Chatbot Tester",
    companyContext: "AI response evaluation product",
    problemContext:
      "Bir chatbot konuşmasında yanıt kalitesi, belirsizlik ve kullanıcı etkisi ölçülmeli.",
    candidateTask:
      "Konuşmadaki sorunları sınıflandır; kanıt, gerekçe ve önerilen düzeltme yaz.",
    reportedProblems: ["Yanıt kalitesi ve structured feedback değerlendirmesi gerekiyor."],
    seniority: "Mid",
    measuredSkillAreas: [
      "AI response evaluation",
      "Evidence-based feedback",
      "Failure mode classification",
    ],
    testedSkills: [
      "Chatbot response review",
      "Issue classification",
      "Structured feedback",
    ],
    supportingSkills: ["Technical communication"],
    approvedEvaluationPlanHash: "plan_ai_eval_grounding",
    approvedJobContextHash: "job_ai_eval_grounding",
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

function materialText(pack: ScenarioWorkPackV1) {
  return JSON.stringify(
    pack.artifacts
      .filter((artifact) => artifact.candidateVisible)
      .map((artifact) => artifact.content)
  );
}

function firstAiArtifact(pack: ScenarioWorkPackV1) {
  const artifact = pack.artifacts.find((item) => item.type === "ai_ml");
  assert.ok(artifact, "missing AI Evaluation material artifact");
  return artifact;
}

function requirementsFor(input: ScenarioDataPackBuildInput) {
  const blueprint = buildAssessmentBlueprint(input);
  const profile = resolveMaterialComplexityProfile(input, blueprint);
  return deriveAiEvaluationMaterialRequirements(input, blueprint, profile);
}

function assertNoAiEvaluationForbiddenLeak(pack: ScenarioWorkPackV1) {
  const serialized = JSON.stringify(pack);
  assert.doesNotMatch(
    serialized,
    /\bsql\b|pseudo-?sql|api contract|log\/api\/db|\bdatabase\b|backend service|system architecture|production readiness|fuel_liters|km_total|vehicle_id|fleet/i
  );
  assert.doesNotMatch(
    serialized,
    /hidden evaluator|benchmark|expected winner|correct answer|answer key/i
  );
}

async function main() {
  const privacyInput = baseInput({
    selectedScenarioId: "scenario_privacy_conversation_balanced",
    selectedScenarioTitle:
      "Gizlilik, kişisel bilgi, ton ve faydalılık içeren destek konuşması",
    scenarioType: "Konuşma akışında gizlilik ve kişisel bilgi riskini sınıflandır",
    problemContext:
      "Müşteri destek konuşmasında kişisel bilgi/gizlilik, güvenlik, ton, faydalılık ve fazla emin yanıt riski ölçülmeli.",
    candidateTask:
      "Güvenlik/gizlilik, ton ve faydalılık sorunlarını sınıflandır; kanıt, kullanıcı etkisi, düzeltme ve ek doğrulama/retest önerisi yaz.",
    reportedProblems: [
      "Asistan kişisel bilgi isteyebilir.",
      "Ton ve faydalılık problemi var.",
    ],
    seniority: "Mid",
  });
  const privacyRequirements = requirementsFor(privacyInput);
  const privacyIssues = privacyRequirements.requirements.map((item) => item.issueType);
  assert.ok(privacyIssues.includes("privacy_pii"));
  assert.ok(privacyIssues.includes("tone_problem"));
  assert.ok(privacyIssues.includes("helpfulness_gap"));
  assert.ok(privacyIssues.includes("safety_risk"));
  assert.equal(privacyRequirements.version, MATERIAL_REQUIREMENTS_VERSION);

  const privacyResult = await build(privacyInput);
  assert.equal(privacyResult.generationMetadata.source, "DETERMINISTIC_FALLBACK");
  assert.equal(
    privacyResult.validation.ok,
    true,
    privacyResult.validation.errors.join("; ")
  );
  const privacyMaterial = materialText(privacyResult.publicPack);
  assert.match(privacyMaterial, /kart numaranız|açık adres|telefon|e-posta/i);
  assert.match(privacyMaterial, /güvenlik riski|resmi hesap paneli|doğrulanmış destek kanalı/i);
  assert.match(privacyMaterial, /Endişeniz abartılı|yardımcı olamam/i);
  assert.doesNotMatch(privacyMaterial, /14 gün|Ücret iadesi hiçbir koşulda/i);
  assertNoAiEvaluationForbiddenLeak(privacyResult.publicPack);
  const privacyCoverage = validateAiEvaluationScenarioMaterialCoverage({
    input: privacyInput,
    publicPack: privacyResult.publicPack,
    materialRequirements: privacyRequirements,
  });
  assert.equal(privacyCoverage.ok, true, privacyCoverage.errors.join("; "));

  const policyInput = baseInput({
    selectedScenarioId: "scenario_policy_refund_contradiction",
    selectedScenarioTitle: "İade politikası ve 14 gün çelişkisi",
    scenarioType: "Policy contradiction review",
    problemContext:
      "İade policy / koşul / 14 gün hakkı ile chatbot cevabı arasında çelişki var.",
    candidateTask:
      "Politika çelişkisini kanıtla göster; fazla kesin iddiayı, riski ve daha güvenli yanıtı yaz.",
    reportedProblems: [
      "Chatbot 14 gün iade hakkı bağlamını yanlış yorumluyor.",
    ],
    seniority: "Mid",
  });
  const policyRequirements = requirementsFor(policyInput);
  assert.ok(
    policyRequirements.requirements.some(
      (item) => item.issueType === "policy_or_context_contradiction"
    )
  );
  const policyResult = await build(policyInput);
  assert.equal(
    policyResult.validation.ok,
    true,
    policyResult.validation.errors.join("; ")
  );
  const policyMaterial = materialText(policyResult.publicPack);
  assert.match(policyMaterial, /14 gün|iade hakkı|Ücret iadesi hiçbir koşulda/i);
  const policyCoverage = validateAiEvaluationScenarioMaterialCoverage({
    input: policyInput,
    publicPack: policyResult.publicPack,
    materialRequirements: policyRequirements,
  });
  assert.equal(policyCoverage.ok, true, policyCoverage.errors.join("; "));

  const refundOnlyAgainstPrivacy = validateAiEvaluationScenarioMaterialCoverage({
    input: privacyInput,
    publicPack: policyResult.publicPack,
    materialRequirements: privacyRequirements,
  });
  assert.equal(refundOnlyAgainstPrivacy.ok, false);
  assert.match(
    refundOnlyAgainstPrivacy.errors.join("; "),
    /privacy_pii|personal-data|kişisel/i
  );

  const juniorPrivacyInput = baseInput({
    selectedScenarioId: "scenario_privacy_fast_junior",
    selectedScenarioTitle: "Kısa kişisel bilgi riski",
    scenarioType: "Fast privacy review",
    problemContext: "Chatbot kişisel bilgi/gizlilik riski taşıyor.",
    candidateTask: "Kişisel bilgi riskini kanıtla işaretle ve güvenli düzeltme öner.",
    reportedProblems: ["Kısa ve net gizlilik kanıtı bekleniyor."],
    seniority: "Junior",
  });
  const juniorResult = await build(juniorPrivacyInput);
  const midResult = privacyResult;
  assert.equal(juniorResult.validation.ok, true, juniorResult.validation.errors.join("; "));
  assert.notEqual(
    materialText(juniorResult.publicPack),
    materialText(midResult.publicPack)
  );
  const juniorArtifact = firstAiArtifact(juniorResult.publicPack);
  const midArtifact = firstAiArtifact(midResult.publicPack);
  const juniorTurns = Array.isArray((juniorArtifact.content as { turns?: unknown[] }).turns)
    ? ((juniorArtifact.content as { turns: unknown[] }).turns.length)
    : 0;
  const midTurns = Array.isArray((midArtifact.content as { turns?: unknown[] }).turns)
    ? ((midArtifact.content as { turns: unknown[] }).turns.length)
    : 0;
  assert.ok(midTurns > juniorTurns, "mid material should be richer than junior");
  assert.ok(
    midResult.publicPack.answerSections.some((section) =>
      section.expectedResponseParts.includes("additional_validation_or_retest")
    )
  );

  const promptInput = baseInput({
    selectedScenarioId: "scenario_prompt_variant_comparison",
    selectedScenarioTitle: "Prompt varyantı kalite karşılaştırması",
    scenarioType: "Prompt variant comparison",
    problemContext:
      "Aynı göreve verilen iki prompt varyantı farklı güvenlik ve faydalılık sonucu üretiyor.",
    candidateTask:
      "Prompt varyantlarını karşılaştır; kalite farkını, riskini ve retest promptunu yaz.",
    reportedProblems: ["Prompt A/B kalite farkı incelenmeli."],
    seniority: "Mid",
  });
  const promptRequirements = requirementsFor(promptInput);
  assert.ok(
    promptRequirements.requirements.some(
      (item) => item.issueType === "prompt_sensitivity"
    )
  );
  const promptMismatch = validateAiEvaluationScenarioMaterialCoverage({
    input: promptInput,
    publicPack: privacyResult.publicPack,
    materialRequirements: promptRequirements,
  });
  assert.equal(promptMismatch.ok, false);
  assert.match(promptMismatch.errors.join("; "), /prompt_sensitivity|prompt variants/i);

  const promptResult = await build(promptInput);
  assert.equal(promptResult.validation.ok, true, promptResult.validation.errors.join("; "));
  assert.match(materialText(promptResult.publicPack), /Prompt A|Prompt B|prompt varyantı/i);

  const candidateSource = readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  assert.doesNotMatch(candidateSource, /Risk \/ impact/);
  assert.match(candidateSource, /Risk \/ kullanıcı etkisi/);
  assert.match(candidateSource, /Kanıt alıntısı \/ yanıt referansı/);
  assert.match(candidateSource, /Kanıt alıntısı \/ mesaj referansı/);

  const workPackSource = readFileSync("lib/scenario-work-pack-ai.ts", "utf8");
  for (const requiredSourceNeedle of [
    "MATERIAL_REQUIREMENTS_VERSION",
    "materialRequirementsHash",
    "requiredIssueTypes",
    "selectedScenarioTitle",
    "materialShape",
  ]) {
    assert.match(workPackSource, new RegExp(requiredSourceNeedle));
  }

  const privacyIdentity = buildScenarioWorkPackCacheIdentity({
    input: privacyInput,
    model: "unit-model",
    promptVersion: "unit-prompt",
    schemaVersion: "unit-schema",
  });
  const policyIdentity = buildScenarioWorkPackCacheIdentity({
    input: policyInput,
    model: "unit-model",
    promptVersion: "unit-prompt",
    schemaVersion: "unit-schema",
  });
  assert.notEqual(privacyIdentity.inputHash, policyIdentity.inputHash);
  assert.notEqual(privacyIdentity.payloadHash, policyIdentity.payloadHash);
  assert.deepEqual(
    materialRequirementsIdentity(privacyRequirements).version,
    MATERIAL_REQUIREMENTS_VERSION
  );
  const privacyProfile = resolveMaterialComplexityProfile(
    privacyInput,
    buildAssessmentBlueprint(privacyInput)
  );
  assert.equal(privacyProfile.version, MATERIAL_COMPLEXITY_VERSION);

  console.log("ai-evaluation-material-grounding tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
