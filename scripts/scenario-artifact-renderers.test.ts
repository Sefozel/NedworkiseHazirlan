import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ARTIFACT_TYPES,
  buildScenarioDataPack,
  dataPackTableToCsv,
} from "../lib/scenario-work-pack";

function main() {
  const pack = buildScenarioDataPack({
    jobAnalysisId: "job_renderer_001",
    selectedScenarioId: "scenario_renderer_001",
    generationKey: "job_renderer_001:selected",
    roleFamily: "Full Stack Development",
    scenarioType: "Araç Bazlı Yakıt Tüketimini Gösteren Raporlama ve Tutarsızlık Kontrolü",
    jobTitle: "Full Stack Developer",
    companyContext: "Fleet operations software",
    problemContext: "Araç yakıt/km raporunda tutarsızlık var.",
    candidateTask: "API, code, database, UI state and test materials should be usable.",
    reportedProblems: ["Fleet fuel inconsistency"],
    seniority: "Junior",
    measuredSkillAreas: ["Implementation", "Validation"],
    testedSkills: ["React", "API", "Database", "Test"],
    supportingSkills: ["SQL"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  }).publicPack;

  for (const artifact of pack.artifacts) {
    assert.ok(
      ARTIFACT_TYPES.includes(artifact.type),
      `${artifact.id} has supported artifact type`
    );
    assert.equal(artifact.candidateVisible, true);
    assert.equal(artifact.sourceCaseHash, pack.caseHash);
    assert.ok(artifact.downloadable);
    if (artifact.type === "data") {
      const csv = dataPackTableToCsv(artifact);
      assert.match(csv, /vehicle|fuel|km|event_id/i);
    }
  }

  const source = readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  const presentationModelSource = readFileSync(
    "lib/candidate-artifact-presentation-model.ts",
    "utf8"
  );
  const candidateSurfaceSource = `${source}\n${presentationModelSource}`;
  assert.match(source, /Senaryo çalışma paketi|Çalışma materyalleri/);
  assert.match(source, /ScenarioArtifactCard/);
  assert.match(source, /buildCandidateArtifactPresentationModel/);
  assert.match(candidateSurfaceSource, /candidateVisibleArtifacts/);
  assert.match(candidateSurfaceSource, /isCandidateVisibleMaterial/);
  assert.match(source, /ArtifactCodePreview/);
  assert.match(source, /ArtifactNotePreview/);
  assert.match(source, /SimpleMarkdownText/);
  assert.match(source, /ArtifactEmptyState/);
  assert.match(candidateSurfaceSource, /candidateArtifactDownloadDescriptor/);
  assert.match(candidateSurfaceSource, /candidateArtifactInlineText/);
  assert.match(candidateSurfaceSource, /isCandidateArtifactDownloadFirst/);
  assert.match(source, /descriptor\.fileName/);
  assert.match(source, /descriptor\.formatLabel/);
  assert.match(source, /descriptor\.recordSummary/);
  assert.match(source, /aria-label={`\$\{descriptor\.fileName\} dosyasını indir`}/);
  assert.match(source, />\s*İndir\s*</);
  assert.match(source, /Ek destekleyici materyal/);
  assert.match(source, /candidateArtifactMaterialLabel/);
  assert.match(candidateSurfaceSource, /return documentSections\.length \? \{ documentSections \} : null/);
  assert.match(candidateSurfaceSource, /isRenderableCodeArtifact/);
  assert.match(candidateSurfaceSource, /isDocumentLikeArtifact/);
  assert.match(candidateSurfaceSource, /artifact\.content\.code\.trim\(\)/);
  assert.match(source, /Bu materyal için gösterilecek içerik bulunamadı/);
  assert.match(candidateSurfaceSource, /prompt: "Yönerge"/);
  assert.match(candidateSurfaceSource, /responseMode: "Yanıt biçimi"/);
  assert.match(source, /Veri açıklamasını göster/);
  assert.doesNotMatch(source, /Düşünebileceğin kaynaklar/);
  assert.doesNotMatch(source, /dataPackHintChips/);
  assert.doesNotMatch(source, />\s*Veriyi indir\s*</);
  assert.doesNotMatch(source, /productionMlQuestionFocusText/);
  assert.doesNotMatch(source, /Offline AUC iyi görünürken online başarı oranı düştü/);
  assert.doesNotMatch(source, /veri pipeline’ı, model sürümü veya serving katmanından/);
  assert.doesNotMatch(source, /Teknik not JSON|Örnek veri CSV|Değerlendirme notu JSON/);
  assert.doesNotMatch(source, />\s*JSON\s*</);
  assert.doesNotMatch(source, /Sentetik veri uyarısı/);
  assert.doesNotMatch(source, /Çalışma modu|Ölçülen çıktı|Materyal türleri/);
  assert.doesNotMatch(source, /Değerlendirme odağı/);
  assert.doesNotMatch(source, /dataPack\.tables|users\.csv|events\.csv|purchases\.csv/);
  assert.doesNotMatch(source, /purchase_funnel|store_opened|payment_initiated/);

  console.log("scenario-artifact-renderers tests passed");
}

main();
