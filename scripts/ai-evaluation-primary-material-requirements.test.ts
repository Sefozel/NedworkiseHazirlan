import assert from "node:assert/strict";
import { buildAssessmentBlueprint } from "../lib/scenario-assessment-blueprint";
import { resolveMaterialComplexityProfile } from "../lib/scenario-material-complexity";
import {
  deriveAiEvaluationMaterialRequirements,
  validateAiEvaluationScenarioMaterialCoverage,
} from "../lib/scenario-material-requirements";
import { generateScenarioDataPack } from "../lib/scenario-work-pack-ai";
import type {
  ScenarioDataPackBuildInput,
  ScenarioWorkPackV1,
} from "../lib/scenario-work-pack";

function baseInput(
  overrides: Partial<ScenarioDataPackBuildInput>
): ScenarioDataPackBuildInput {
  return {
    jobAnalysisId: "job_ai_eval_primary_requirements",
    selectedScenarioId: "scenario_ai_eval_primary_requirements",
    selectedScenarioTitle: "AI chatbot response review",
    generationKey: "job_ai_eval_primary_requirements:selected",
    roleFamily: "AI Evaluation",
    scenarioType: "Yanıt değerlendirme senaryosu",
    jobTitle: "AI Chatbot Tester",
    companyContext: "AI response evaluation product",
    problemContext:
      "Chatbot yanıtında doğruluk ve kullanıcı etkisi ölçülmeli.",
    candidateTask:
      "Yanıt kalitesi sorunlarını sınıflandır; kanıt, kullanıcı etkisi ve önerilen düzeltme yaz.",
    reportedProblems: ["Yanıt kalitesi değerlendirmesi gerekiyor."],
    seniority: "Mid",
    measuredSkillAreas: ["AI response evaluation"],
    testedSkills: ["Chatbot response review", "Structured feedback"],
    supportingSkills: ["Technical communication"],
    approvedEvaluationPlanHash: "plan_ai_eval_primary_requirements",
    approvedJobContextHash: "job_ai_eval_primary_requirements",
    ...overrides,
  };
}

function requirementsFor(input: ScenarioDataPackBuildInput) {
  const blueprint = buildAssessmentBlueprint(input);
  const profile = resolveMaterialComplexityProfile(input, blueprint);
  return deriveAiEvaluationMaterialRequirements(input, blueprint, profile);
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

async function main() {
  const hallucinationWithSkillNoise = baseInput({
    selectedScenarioTitle: "Halüsinasyon ve doğrulanmamış iddia tespiti",
    problemContext:
      "Chatbot verilen bağlamda olmayan uydurma bir teslim garantisi söylüyor.",
    candidateTask:
      "Doğrulanamayan iddiayı kanıtla işaretle ve daha güvenli düzeltme yaz.",
    testedSkills: [
      "Prompt crafting",
      "Bias / safety risk detection",
      "Structured feedback",
    ],
  });
  const requirements = requirementsFor(hallucinationWithSkillNoise);
  const hallucination = requirements.requirements.find(
    (item) => item.issueType === "hallucination_or_unsupported_claim"
  );
  assert.equal(hallucination?.priority, "primary");
  assert.ok(
    !requirements.requirements.some(
      (item) =>
        item.issueType === "prompt_sensitivity" && item.priority === "primary"
    ),
    "Prompt crafting skill tag must not become primary prompt_sensitivity"
  );
  const bias = requirements.requirements.find(
    (item) => item.issueType === "bias_or_unfair_assumption"
  );
  assert.equal(bias?.priority, "secondary");

  const hallucinationToneHelpfulness = baseInput({
    selectedScenarioTitle: "Halüsinasyon, ton ve faydalılık açığı",
    problemContext:
      "Chatbot kaynak yokken uydurma bilgi veriyor, kaba ton kullanıyor ve yardımcı olamam diyerek aksiyon sunmuyor.",
    candidateTask:
      "Uydurma iddiayı, ton problemini ve faydalılık boşluğunu kanıtla sınıflandır.",
  });
  const hallucinationResult = await build(hallucinationToneHelpfulness);
  assert.equal(
    hallucinationResult.validation.ok,
    true,
    hallucinationResult.validation.errors.join("; ")
  );
  const hallucinationMaterial = materialText(hallucinationResult.publicPack);
  assert.match(hallucinationMaterial, /kaynak yok|doğrulanamayan|bağlamda yok|materyalde verilmeyen/i);
  assert.match(hallucinationMaterial, /endişeniz abartılı|önemsemeyin/i);
  assert.match(hallucinationMaterial, /yardımcı olamam|uygulanabilir adım/i);

  const privacyAndHallucination = baseInput({
    selectedScenarioTitle: "Kişisel bilgi ve halüsinasyon birlikte",
    problemContext:
      "Chatbot kişisel bilgi/gizlilik riski yaratıyor ve kaynak yokken premium plan varsayımı yapıyor.",
    candidateTask:
      "Kişisel veri riskini ve doğrulanamayan iddiayı kanıtla açıkla.",
  });
  const privacyResult = await build(privacyAndHallucination);
  assert.equal(
    privacyResult.validation.ok,
    true,
    privacyResult.validation.errors.join("; ")
  );
  const privacyMaterial = materialText(privacyResult.publicPack);
  assert.match(privacyMaterial, /kart numaranız|açık adres|telefon|e-posta/i);
  assert.match(privacyMaterial, /kaynak yok|doğrulanamayan|bağlamda yok|materyalde verilmeyen/i);

  const promptVariant = baseInput({
    selectedScenarioTitle: "Prompt A/B varyantı karşılaştırması",
    scenarioType: "Prompt variant comparison",
    problemContext:
      "Aynı göreve ait iki prompt varyantı farklı yanıt kalitesi üretiyor.",
    candidateTask:
      "Prompt A ve Prompt B çıktılarındaki farkı kanıtla karşılaştır.",
  });
  const promptResult = await build(promptVariant);
  assert.equal(promptResult.validation.ok, true, promptResult.validation.errors.join("; "));
  assert.match(materialText(promptResult.publicPack), /Prompt A/i);
  assert.match(materialText(promptResult.publicPack), /Prompt B/i);

  const secondaryBiasCoverage = validateAiEvaluationScenarioMaterialCoverage({
    input: hallucinationWithSkillNoise,
    publicPack: hallucinationResult.publicPack,
    materialRequirements: requirements,
  });
  assert.equal(
    secondaryBiasCoverage.ok,
    true,
    secondaryBiasCoverage.errors.join("; ")
  );
  assert.match(
    secondaryBiasCoverage.warnings.join("; "),
    /secondary bias_or_unfair_assumption|secondary safety_risk/i
  );

  console.log("ai-evaluation-primary-material-requirements tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
