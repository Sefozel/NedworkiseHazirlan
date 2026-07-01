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
  assert.match(source, /Senaryo çalışma paketi|Çalışma materyalleri/);
  assert.match(source, /ScenarioArtifactCard/);
  assert.doesNotMatch(source, /dataPack\.tables|users\.csv|events\.csv|purchases\.csv/);
  assert.doesNotMatch(source, /purchase_funnel|store_opened|payment_initiated/);

  console.log("scenario-artifact-renderers tests passed");
}

main();
