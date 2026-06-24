import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import {
  dataAnalystJobPost,
  infonalJavaBackendJobPost,
  juniorDbaJobPost,
  legacyFrontendDemoJobPost,
  technicalSupportJobPost,
  unityGameDeveloperJobPost,
} from "./neda-job-post-import-fixtures";

function signature(raw: string) {
  const analysis = analyzeJobPostText(raw);
  return {
    rawJobPostHash: analysis.importContext.rawJobPostHash,
    importVersion: analysis.importContext.importVersion,
    roleFamily: analysis.role.family.value,
    roleSpecialization: analysis.role.specialization.value,
    primaryTechnologies: analysis.technologyGroups.primaryTechnologies.value ?? [],
    supportingTools: analysis.technologyGroups.supportingTools.value ?? [],
    adjacentTechnologies: analysis.technologyGroups.adjacentTechnologies.value ?? [],
    preferredTechnologies: analysis.technologyGroups.preferredTechnologies.value ?? [],
    scenarioDomains: analysis.nedaSuggestions.scenarioDomains.value ?? [],
    scenarioTypes: analysis.nedaSuggestions.scenarioTypes.value ?? [],
    reviewFields: analysis.warnings.reviewFields,
  };
}

function assertNoMatch(values: readonly string[], pattern: RegExp, message: string) {
  assert.ok(!values.some((value) => pattern.test(value)), message);
}

const fixtures = [
  legacyFrontendDemoJobPost,
  juniorDbaJobPost,
  infonalJavaBackendJobPost,
  unityGameDeveloperJobPost,
  dataAnalystJobPost,
  technicalSupportJobPost,
];

const forward = fixtures.map(signature);
const reverse = [...fixtures].reverse().map(signature).reverse();
const fresh = fixtures.map(signature);

assert.deepEqual(forward, reverse, "Analysis output must not depend on previous fixture order");
assert.deepEqual(forward, fresh, "Fresh analysis and sequential analysis must be deterministic");

const [legacyFrontend, dba, backend, game, data, support] = forward;

assert.equal(legacyFrontend.roleFamily, "Frontend");
assertNoMatch(
  legacyFrontend.scenarioDomains,
  /Patroni|replication|backup|recovery/i,
  "Frontend analysis should not keep DBA scenario domains"
);

assert.equal(dba.roleFamily, "DevOps/Platform");
assert.match(dba.scenarioDomains.join(" "), /Patroni|Backup|Replication|PostgreSQL/i);

assert.equal(backend.roleFamily, "Backend");
assertNoMatch(
  backend.scenarioDomains,
  /React component|browser|responsive|marketplace/i,
  "Backend analysis should not keep frontend scenario domains"
);

assert.equal(game.roleFamily, "Game Development");
assert.equal(game.roleSpecialization, "Unity / Mobile Game Development");
assert.ok(game.primaryTechnologies.includes("Unity"));
assert.ok(game.primaryTechnologies.includes("C#"));
assert.ok(game.supportingTools.includes("Git"));
assertNoMatch(
  game.scenarioDomains,
  /Patroni|replication|backup|recovery|API response \/ UI|component state|Ürün\/veri/i,
  "Game Developer analysis should not inherit DBA/frontend/product-data fallback domains"
);
assertNoMatch(
  game.reviewFields,
  /Patroni|operasyon problemi/i,
  "Game Developer clarification questions should be current-role specific"
);

assert.equal(data.roleFamily, "Data/Analytics");
assertNoMatch(
  data.scenarioDomains,
  /Unity|gameplay|component state|Patroni/i,
  "Data analysis should not keep game/frontend/DBA domains"
);

assert.equal(support.roleFamily, "Other");
assertNoMatch(
  support.scenarioDomains,
  /Java\/Spring|Unity|Patroni|component state/i,
  "Technical support analysis should not be upgraded by SQL or stale domains"
);

assert.notEqual(
  signature(juniorDbaJobPost).rawJobPostHash,
  signature(unityGameDeveloperJobPost).rawJobPostHash,
  "Different raw job posts need distinct analysis identity hashes"
);

const wizardSource = readFileSync(
  "components/company/job-analysis/job-analysis-wizard.tsx",
  "utf8"
);
assert.match(
  wizardSource,
  /onRawJobPostTextChange=\{updateRawJobPostText\}/,
  "Textarea changes should reset stale import analysis state"
);
assert.match(
  wizardSource,
  /criticalSkillAreas:[\s\S]*\?\?\s*\[\]/,
  "Role-dependent critical skill areas should not fall back to previous form state"
);

console.log("neda-job-post-import-state-isolation regression passed");
