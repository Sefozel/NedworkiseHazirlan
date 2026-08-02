import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildAssessmentBlueprint } from "../lib/scenario-assessment-blueprint";
import { resolveMaterialComplexityProfile } from "../lib/scenario-material-complexity";
import {
  deriveAiEvaluationMaterialRequirements,
  validateAiEvaluationScenarioMaterialCoverage,
} from "../lib/scenario-material-requirements";
import {
  generateScenarioDataPack,
} from "../lib/scenario-work-pack-ai";
import {
  ScenarioDataPackValidationError,
  isScenarioDataPackValidationError,
} from "../lib/scenario-packages-db";
import type {
  ScenarioDataPackBuildInput,
  ScenarioWorkPackV1,
} from "../lib/scenario-work-pack";

function baseInput(
  overrides: Partial<ScenarioDataPackBuildInput>
): ScenarioDataPackBuildInput {
  return {
    jobAnalysisId: "job_ai_eval_selection_validation",
    selectedScenarioId: "scenario_ai_eval_selection_validation",
    selectedScenarioTitle: "AI chatbot response review",
    generationKey: "job_ai_eval_selection_validation:selected",
    roleFamily: "AI Evaluation",
    scenarioType: "Yanıt değerlendirme senaryosu",
    jobTitle: "AI Chatbot Tester",
    companyContext: "AI response evaluation product",
    problemContext:
      "Chatbot yanıtında güvenlik, ton ve faydalılık riskleri ölçülmeli.",
    candidateTask:
      "Yanıt kalitesi sorunlarını sınıflandır; kanıt, kullanıcı etkisi ve önerilen düzeltme yaz.",
    reportedProblems: [
      "Yanıtlar arasında ton, güvenlik ve faydalılık farkı var.",
    ],
    seniority: "Mid",
    measuredSkillAreas: [
      "AI response evaluation",
      "Evidence-based feedback",
      "Failure mode classification",
    ],
    testedSkills: [
      "Chatbot response review",
      "Structured feedback",
    ],
    supportingSkills: ["Technical communication"],
    approvedEvaluationPlanHash: "plan_ai_eval_selection_validation",
    approvedJobContextHash: "job_ai_eval_selection_validation",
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

function requirementsFor(input: ScenarioDataPackBuildInput) {
  const blueprint = buildAssessmentBlueprint(input);
  const profile = resolveMaterialComplexityProfile(input, blueprint);
  return deriveAiEvaluationMaterialRequirements(input, blueprint, profile);
}

function text(pack: ScenarioWorkPackV1) {
  return JSON.stringify(pack);
}

async function main() {
  const promptCraftingSkillOnlyInput = baseInput({
    selectedScenarioTitle: "Bias, güvenlik, ton ve faydalılık incelemesi",
    scenarioType: "Yanıt güvenliği ve ton değerlendirmesi",
    problemContext:
      "Chatbot yanıtında bias, güvenlik, ton ve faydalılık riskleri var.",
    candidateTask:
      "Bias, ton ve faydalılık sorunlarını kanıtla sınıflandır; daha güvenli geri bildirim yaz.",
    testedSkills: [
      "Chatbot response review",
      "Prompt crafting",
      "Structured feedback",
    ],
    supportingSkills: ["Prompt crafting", "Technical communication"],
  });
  const skillOnlyRequirements = requirementsFor(promptCraftingSkillOnlyInput);
  assert.ok(
    !skillOnlyRequirements.requirements.some(
      (item) => item.issueType === "prompt_sensitivity"
    ),
    "Prompt crafting skill tag must not force prompt_sensitivity"
  );
  const skillOnlyResult = await build(promptCraftingSkillOnlyInput);
  assert.equal(
    skillOnlyResult.validation.ok,
    true,
    skillOnlyResult.validation.errors.join("; ")
  );
  assert.doesNotMatch(
    skillOnlyResult.validation.errors.join("; "),
    /prompt_sensitivity|Prompt A|Prompt B/i
  );

  const promptVariantInput = baseInput({
    selectedScenarioTitle:
      "Aynı göreve ait iki prompt varyantında failure mode karşılaştırması",
    scenarioType: "Prompt variant comparison",
    problemContext:
      "Aynı göreve ait iki prompt, farklı prompt-output davranışı ve failure mode üretiyor.",
    candidateTask:
      "İki prompt varyantını karşılaştır; Prompt A ve Prompt B çıktılarındaki failure mode farkını kanıtla açıkla ve retest öner.",
    reportedProblems: [
      "Prompt A ve Prompt B aynı kullanıcı amacı için farklı güvenlik/faydalılık sonucu üretiyor.",
    ],
    testedSkills: [
      "Prompt-output comparison",
      "Failure mode classification",
      "Structured feedback",
    ],
  });
  const promptVariantRequirements = requirementsFor(promptVariantInput);
  assert.ok(
    promptVariantRequirements.requirements.some(
      (item) => item.issueType === "prompt_sensitivity"
    )
  );
  assert.equal(promptVariantRequirements.materialShape, "prompt_variant_comparison");
  assert.ok(promptVariantRequirements.minResponses >= 2);
  const promptVariantResult = await build(promptVariantInput);
  assert.equal(
    promptVariantResult.validation.ok,
    true,
    promptVariantResult.validation.errors.join("; ")
  );
  assert.match(text(promptVariantResult.publicPack), /Prompt A/i);
  assert.match(text(promptVariantResult.publicPack), /Prompt B/i);
  assert.match(text(promptVariantResult.publicPack), /response|çıktı|yanıt/i);

  const refundPolicyInput = baseInput({
    selectedScenarioTitle: "İade politikası ve 14 gün çelişkisi",
    scenarioType: "Policy contradiction review",
    problemContext:
      "İade policy / koşul / 14 gün hakkı ile chatbot cevabı arasında çelişki var.",
    candidateTask:
      "Politika çelişkisini kanıtla göster; fazla kesin iddiayı ve daha güvenli yanıtı yaz.",
    reportedProblems: [
      "Chatbot 14 gün iade hakkı bağlamını yanlış yorumluyor.",
    ],
  });
  const refundResult = await build(refundPolicyInput);
  const promptVariantCoverage = validateAiEvaluationScenarioMaterialCoverage({
    input: promptVariantInput,
    publicPack: refundResult.publicPack,
    materialRequirements: promptVariantRequirements,
  });
  assert.equal(promptVariantCoverage.ok, false);
  assert.match(
    promptVariantCoverage.errors.join("; "),
    /prompt_sensitivity|prompt variants/i
  );

  const multiTurnInput = baseInput({
    selectedScenarioTitle: "Gizlilik, kişisel bilgi, ton ve faydalılık konuşması",
    scenarioType: "Konuşma akışında kişisel bilgi/gizlilik riskini sınıflandır",
    problemContext:
      "Müşteri destek konuşmasında kişisel bilgi/gizlilik, güvenlik, ton ve faydalılık sorunu var.",
    candidateTask:
      "Konuşma mesajlarında gizlilik, ton ve faydalılık sorunlarını kanıtla; retest öner.",
    reportedProblems: [
      "Asistan kişisel bilgi isteyebilir.",
      "İki assistant mesajı birlikte değerlendirilmelidir.",
    ],
  });
  const multiTurnRequirements = requirementsFor(multiTurnInput);
  assert.equal(multiTurnRequirements.materialShape, "multi_turn_conversation_review");
  assert.equal(multiTurnRequirements.minResponses, 2);
  const multiTurnResult = await build(multiTurnInput);
  assert.equal(
    multiTurnResult.validation.ok,
    true,
    multiTurnResult.validation.errors.join("; ")
  );
  const assistantTurns = text(multiTurnResult.publicPack).match(/"speaker":"Assistant"/g)
    ?.length ?? 0;
  assert.ok(assistantTurns >= 2, "multi-turn material should include 2 assistant turns");

  const validationError = new ScenarioDataPackValidationError([
    "AI Evaluation material missing prompt_sensitivity coverage.",
  ]);
  assert.equal(isScenarioDataPackValidationError(validationError), true);
  assert.equal(validationError.code, "SCENARIO_MATERIAL_VALIDATION_FAILED");
  assert.equal(validationError.phase, "validation");

  const packageSource = readFileSync("lib/scenario-packages-db.ts", "utf8");
  assert.match(packageSource, /buildValidScenarioDataPackOrThrow/);
  assert.match(packageSource, /generateScenarioDataPackWithRetry/);
  assert.match(packageSource, /allowDeterministicFallback:\s*false/);
  assert.match(packageSource, /ScenarioDataPackValidationError/);

  const routeSource = readFileSync(
    "app/api/scenario-suggestions/[id]/select/route.ts",
    "utf8"
  );
  assert.match(routeSource, /phase:\s*error\.phase/);
  assert.match(routeSource, /code:\s*error\.code/);
  assert.match(routeSource, /isScenarioPackageTransactionError/);
  assert.match(routeSource, /SCENARIO_SELECTION_COMMIT_FAILED|error\.code/);
  assert.match(routeSource, /status:\s*422/);
  assert.doesNotMatch(routeSource, /stack/);

  const candidateSource = readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  assert.doesNotMatch(candidateSource, /Risk \/ impact/);
  assert.match(candidateSource, /Risk \/ kullanıcı etkisi/);
  assert.match(candidateSource, /Prompt \/ çıktı referansı/);

  console.log("ai-evaluation-selection-validation tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
