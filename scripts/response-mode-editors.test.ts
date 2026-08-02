import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";

function main() {
  const pack = buildScenarioDataPack({
    jobAnalysisId: "job_response_modes",
    selectedScenarioId: "scenario_response_modes",
    generationKey: "job_response_modes:selected",
    roleFamily: "Full Stack Development",
    scenarioType: "Araç Bazlı Yakıt Tüketimini Gösteren Raporlama ve Tutarsızlık Kontrolü",
    jobTitle: "Full Stack Developer",
    companyContext: "Fleet operations software",
    problemContext: "Araç yakıt/km raporunda tutarsızlık var.",
    candidateTask: "API, code, database, UI state and tests should be usable.",
    reportedProblems: ["Fleet fuel inconsistency"],
    seniority: "Mid",
    measuredSkillAreas: ["Implementation", "Validation"],
    testedSkills: ["React", "API", "Database", "Test", "SQL"],
    supportingSkills: ["Performance"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  }).publicPack;

  const modes = new Set(pack.answerSections.map((section) => section.responseMode));
  for (const mode of ["sql_and_findings", "api_design", "code_and_explanation"] as const) {
    assert.ok(modes.has(mode), `missing response mode ${mode}`);
  }
  assert.equal(
    pack.artifacts.length,
    4,
    "response-mode fixture must follow the balanced candidate evidence budget"
  );

  const source = readFileSync(
    "components/candidate/dynamic-scenario-application.tsx",
    "utf8"
  );
  const artifactPresentationSource = readFileSync(
    "lib/candidate-artifact-presentation-model.ts",
    "utf8"
  );
  assert.match(source, /responseModeGuidance/);
  assert.match(source, /const codeField = dataPack \? undefined/);
  assert.match(source, /function ResponseModeEditor/);
  assert.match(source, /answer-api-method-path/);
  assert.match(source, /answer-ui-loading/);
  assert.match(source, /case "test_plan"/);
  assert.match(source, /ui_decision/);
  assert.match(source, /isScenarioAnswerComplete/);
  assert.match(source, /return value \? `### \$\{part\.label\}\\n\$\{value\}` : ""/);
  assert.doesNotMatch(source, /const value = values\[part\.id\]\?\.trim\(\)/);
  assert.doesNotMatch(source, /3-6 net cümle yeterli/);
  assert.match(artifactPresentationSource, /artifactDisplayLabel/);

  console.log("response-mode-editors tests passed");
}

main();
