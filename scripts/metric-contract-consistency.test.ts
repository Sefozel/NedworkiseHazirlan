import assert from "node:assert/strict";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";

function main() {
  const result = buildScenarioDataPack({
    jobAnalysisId: "job_metric_contract",
    selectedScenarioId: "scenario_metric_contract",
    generationKey: "job_metric_contract:selected",
    roleFamily: "Full Stack Development",
    scenarioType: "Araç Bazlı Yakıt Tüketimini Gösteren Raporlama ve Tutarsızlık Kontrolü",
    jobTitle: "Full Stack Developer",
    companyContext: "Fleet operations software",
    problemContext: "Araç yakıt/km raporunda tutarsızlık var.",
    candidateTask: "API, code, database, UI state and tests should use the same fuel metric.",
    reportedProblems: ["Fleet fuel inconsistency"],
    seniority: "Mid",
    measuredSkillAreas: ["Implementation", "Validation", "Metric consistency"],
    testedSkills: ["React", "API", "Database", "Test", "SQL"],
    supportingSkills: ["Performance awareness"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  });
  assert.equal(result.validation.ok, true, result.validation.errors.join("; "));
  const serialized = JSON.stringify(result.publicPack);
  assert.match(serialized, /liters_per_100_km/);
  assert.match(serialized, /\(fuel_liters \/ km_total\) \* 100/);
  assert.match(serialized, /L\/100 km/);
  assert.match(serialized, /17 L\/100 km/);
  assert.match(serialized, /vehicleId/);
  assert.match(serialized, /from/);
  assert.match(serialized, /to/);
  assert.doesNotMatch(serialized, /Invalid date range or entity id/i);
  assert.doesNotMatch(serialized, /km\/litre|km\/liter|km_per_liter|kilometers_per_liter|litres_per_100_km/i);
  assert.doesNotMatch(serialized, /için\s+[a-z0-9_]+\s+alanı/i);
  for (const type of ["data", "database", "api", "code"]) {
    const artifact = result.publicPack.artifacts.find((item) => item.type === type);
    assert.ok(artifact, `missing ${type}`);
    assert.match(JSON.stringify(artifact), /liters_per_100_km/, `${type} misses canonical metric`);
  }
  assert.equal(
    result.publicPack.artifacts.length,
    4,
    "the balanced evidence budget must not be treated as a six-item target"
  );

  console.log("metric-contract-consistency tests passed");
}

main();
