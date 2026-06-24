import assert from "node:assert/strict";
import {
  buildScenarioDataPack,
  dataPackTableToCsv,
  requiresScenarioDataPack,
  validateScenarioDataPack,
} from "../lib/scenario-data-pack";

function main() {
  const input = {
    jobAnalysisId: "job_data_001",
    selectedScenarioId: "scenario_data_001",
    generationKey: "job_data_001:selected",
    roleFamily: "Data/Analytics",
    scenarioType: "Veri ve metrik analizi",
    jobTitle: "Data Analyst",
    problemContext:
      "Satın alma funnel’ında ödeme adımına geçiş oranında düşüş var.",
    candidateTask:
      "Event ve ödeme verilerini SQL ile inceleyerek düşüşün kaynağını bulun.",
    measuredSkillAreas: ["Veri analizi", "SQL"],
    testedSkills: ["SQL", "Funnel analysis", "Segment analysis"],
    supportingSkills: ["Product analytics"],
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
    generationKey: "job_data_001:selected:rerun",
  });

  assert.equal(first.validation.ok, true, first.validation.errors.join("; "));
  assert.deepEqual(first.publicPack, second.publicPack);
  assert.equal(first.publicPack.datasetHash, second.publicPack.datasetHash);
  assert.notEqual(first.publicPack.datasetHash, third.publicPack.datasetHash);

  assert.equal(first.publicPack.tables.length, 3);
  const rowCount = first.publicPack.tables.reduce(
    (sum, table) => sum + table.rows.length,
    0
  );
  assert.ok(rowCount >= 30 && rowCount <= 200, `rowCount=${rowCount}`);

  const serializedPublic = JSON.stringify(first.publicPack);
  assert.equal(serializedPublic.includes("expectedFindings"), false);
  assert.equal(serializedPublic.includes("hiddenDataQualityIssues"), false);
  assert.equal(serializedPublic.includes("scoringGuidance"), false);
  assert.equal(/@/.test(serializedPublic), false);

  for (const table of first.publicPack.tables) {
    if (table.primaryKey?.length) {
      const keys = new Set(
        table.rows.map((row) =>
          table.primaryKey?.map((column) => String(row[column])).join("|")
        )
      );
      assert.equal(keys.size, table.rows.length, `${table.name} PK unique`);
    }
  }

  for (const section of first.publicPack.answerSections) {
    for (const ref of section.relevantColumns) {
      const table = first.publicPack.tables.find((item) => item.name === ref.table);
      assert.ok(table, `${section.id} missing table ${ref.table}`);
      for (const column of ref.columns) {
        assert.ok(
          table.columns.some((item) => item.name === column),
          `${section.id} missing column ${ref.table}.${column}`
        );
      }
    }
  }

  for (const prompt of first.publicPack.ownershipPrompts) {
    assert.equal(/expected|answer key|scoring/i.test(prompt.prompt), false);
  }

  const validation = validateScenarioDataPack(
    first.publicPack,
    first.evaluatorPack
  );
  assert.equal(validation.ok, true, validation.errors.join("; "));

  const usersCsv = dataPackTableToCsv(first.publicPack.tables[0]);
  assert.ok(usersCsv.startsWith("user_id,signup_date"));
  assert.ok(usersCsv.includes("user_001"));

  const invalid = structuredClone(first.publicPack);
  invalid.answerSections[0].relevantColumns[0].columns.push("missing_column");
  assert.equal(validateScenarioDataPack(invalid, first.evaluatorPack).ok, false);

  console.log("scenario-data-pack tests passed");
}

main();
