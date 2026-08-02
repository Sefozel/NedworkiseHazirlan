import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deriveScenarioTaxonomy } from "../lib/scenario-taxonomy";
import { generateScenarioDataPack } from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";

const input: ScenarioDataPackBuildInput = {
  jobAnalysisId: "job_alignerr_ai_chatbot_tester",
  selectedScenarioId: "scenario_response_comparison",
  generationKey: "job_alignerr_ai_chatbot_tester:response_comparison",
  roleFamily: "AI Evaluation",
  scenarioType: "İki chatbot yanıtı arasındaki doğruluk ve ton farkını kanıtla",
  jobTitle: "AI Chatbot Tester",
  companyContext: "Alignerr remote hourly contract AI response evaluation work",
  problemContext:
    "Bir kullanıcı, bir chatbot'un aynı soruya verdiği iki yanıt arasındaki kalite farkını anlamak istiyor. Ekibin ihtiyacı hangi yanıtın daha doğru, daha faydalı ve daha güvenli olduğunu kanıta dayalı gösterebilmek.",
  candidateTask:
    "İki chatbot yanıtını karşılaştır. Hangi yanıtın daha güvenilir/faydalı olduğunu belirt; sorunlu ifadeleri kanıt alıntısı veya yanıt referansıyla göster; gerekçeni, kullanıcı etkisini, önerilen düzeltmeyi ve eksik kalan bilgiyi yaz.",
  reportedProblems: [
    "İki yanıt aynı kullanıcı sorusuna farklı güvenlik ve doğruluk seviyesinde cevap veriyor.",
    "Yanıtlar arasında faydalılık, ton ve risk yönetimi farkı var.",
    "Değerlendirme odağı doğruluk, faydalılık, ton, güvenlik ve bias riskidir.",
  ],
  seniority: "Junior",
  measuredSkillAreas: [
    "Yanıt değerlendirme",
    "Kanıta dayalı değerlendirme",
    "Structured feedback reasoning",
    "Safety / bias review",
  ],
  testedSkills: [
    "Chatbot response review",
    "Response comparison",
    "Tone analysis",
    "Evidence-based feedback",
  ],
  supportingSkills: ["Technical communication"],
  approvedEvaluationPlanHash: "plan_alignerr_ai_eval",
  approvedJobContextHash: "job_alignerr_ai_eval",
};

function assertNoCandidateLeak(serialized: string) {
  assert.doesNotMatch(
    serialized,
    /\bsql\b|pseudo-?sql|api contract|log\/api\/db|\bdatabase\b|production readiness|backend service|system architecture|fuel_liters|km_total|liters_per_100_km|vehicle_id/i
  );
  assert.doesNotMatch(
    serialized,
    /İnceleme odağı|expected answer|correct response|expected winner|expected_issue_category/i
  );
  assert.doesNotMatch(serialized, /Veri modeli ve tüketim metriğini kur/i);
}

async function main() {
  const result = await generateScenarioDataPack({
    input,
    cacheEnabled: false,
    allowDeterministicFallback: true,
    env: {
      AI_SCENARIO_PROVIDER: "disabled",
      AI_SCENARIO_MODEL: "unit-work-pack-model",
    },
  });

  assert.equal(result.generationMetadata.source, "DETERMINISTIC_FALLBACK");
  assert.equal(result.validation.ok, true, result.validation.errors.join("; "));
  assert.equal(result.publicPack.answerSections.length, 1);

  const section = result.publicPack.answerSections[0];
  assert.equal(section.title, "Yanıt kalitesini kanıtla karşılaştır");
  assert.notEqual(section.title, "Konuşma akışındaki sorunları sınıflandır");
  assert.equal(section.responseMode, "response_quality_review");

  const titles = result.publicPack.answerSections.map((item) => item.title);
  assert.equal(new Set(titles).size, titles.length);
  assert.ok(section.expectedResponseParts.includes("decision_or_preferred_response"));
  for (const field of [
    "issue_category",
    "evidence_quote_or_turn_reference",
    "rationale",
    "risk_or_impact",
    "recommended_fix",
    "uncertainty_or_missing_info",
  ]) {
    assert.ok(section.expectedResponseParts.includes(field), `missing ${field}`);
  }

  const responsePair = result.publicPack.artifacts.find(
    (artifact) => artifact.subtype === "response_pair"
  );
  assert.ok(responsePair, "missing response pair artifact");
  const content = responsePair.content as {
    prompt?: string;
    responses?: Array<{ label?: string; speaker?: string; message?: string }>;
  };
  assert.match(content.prompt ?? "", /Kullanıcı/i);
  assert.equal(content.responses?.[0]?.label, "Yanıt A");
  assert.equal(content.responses?.[1]?.label, "Yanıt B");
  assert.notEqual(content.responses?.[1]?.speaker, "User");
  assert.equal(content.responses?.[1]?.speaker, "Chatbot");

  const serializedPublic = JSON.stringify(result.publicPack);
  assertNoCandidateLeak(serializedPublic);
  assertNoCandidateLeak(JSON.stringify(result.evaluatorPack));
  assert.match(serializedPublic, /Karar \/ tercih edilen yanıt|decision_or_preferred_response/);
  assert.match(serializedPublic, /Yanıt A/);
  assert.match(serializedPublic, /Yanıt B/);

  const taxonomy = deriveScenarioTaxonomy({
    roleFamily: input.roleFamily,
    jobTitle: input.jobTitle,
    scenarioType: input.scenarioType,
    title: result.publicPack.title,
    problemContext: input.problemContext,
    candidateTask: input.candidateTask,
    measuredSkillAreas: input.measuredSkillAreas,
    testedSkills: input.testedSkills,
  });
  assert.equal(taxonomy.formatKey, "AI_RESPONSE_EVALUATION");
  assert.doesNotMatch(taxonomy.formatLabel, /API|regression|production|SQL/i);
  assert.ok(
    taxonomy.domainTags.some((tag) =>
      /Yanıt değerlendirme|Kanıta dayalı|Quality review|Safety/i.test(tag)
    )
  );

  const candidateSource = readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  const candidateProjectorSource = readFileSync(
    "lib/candidate-scenario-package.ts",
    "utf8"
  );
  assert.match(
    candidateProjectorSource,
    /else if \(isAiEvaluation\)[\s\S]*answerHeading = "AI değerlendirme senaryosu cevabı"/,
    "AI evaluation heading must be selected by the server-side candidate projector"
  );
  assert.match(
    candidateProjectorSource,
    /presentation:\s*buildCandidatePresentation|const presentation = buildCandidatePresentation/,
    "candidate DTO projection must own presentation construction"
  );
  assert.doesNotMatch(
    candidateSource,
    /AI değerlendirme senaryosu cevabı/,
    "the client renderer must consume projected presentation copy instead of owning the heading literal"
  );
  assert.match(candidateSource, /ArtifactResponsePairPreview/);
  assert.match(candidateSource, /Karar \/ tercih edilen yanıt/);
  assert.match(candidateSource, /Açıkla \/ raporla/);
  assert.match(candidateSource, /uniqueStrings/);
  assert.match(candidateSource, /sourceOfTruthSectionTitle/);
  assert.match(candidateSource, /sourceOfTruthSectionPrompt/);
  assert.doesNotMatch(candidateSource, /İnceleme odağı: \{turn\.expected_review_focus\}/);
  assert.doesNotMatch(
    candidateSource,
    /productionMlQuestionFocusText|isProductionMlDataPack|isProductionMlScenario/
  );
  assert.doesNotMatch(
    candidateSource,
    /Offline AUC|online başarı oranı|veri pipeline|model sürümü|serving katmanı|request parametresi|feature değeri|validation kontrolü/
  );
  assert.doesNotMatch(
    candidateSource,
    /Kalıcı çözüm nasıl kurulur\?|Kararını nasıl toparlarsın\?/
  );

  console.log("ai-evaluation-workpack-polish tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
