import assert from "node:assert/strict";
import { parseTaxonomySource } from "../lib/role-intelligence/importer";

const parsed = parseTaxonomySource({
  provider: "esco",
  source: "tests/fixtures/role-intelligence-taxonomy/esco-fixture.json",
  dryRun: true,
});

assert.equal(parsed.metadata.provider, "esco");
assert.equal(parsed.metadata.version, "esco-fixture-v1");
assert.equal(parsed.concepts.length, 2);
assert.equal(parsed.relations.length, 1);
assert.equal(parsed.concepts[0].labels[0].labelType, "alternative");
assert.ok(parsed.sourceChecksum.length >= 32);

const escoOfficialMini = parseTaxonomySource({
  provider: "esco",
  source: "tests/fixtures/role-intelligence-taxonomy/esco-official-mini",
  dryRun: true,
});

assert.equal(escoOfficialMini.metadata.provider, "esco");
assert.equal(escoOfficialMini.metadata.version, "esco-official-mini-v1");
assert.equal(escoOfficialMini.concepts.filter((concept) => concept.conceptType === "occupation").length, 1);
assert.equal(escoOfficialMini.concepts.filter((concept) => concept.conceptType === "skill").length, 2);
assert.equal(escoOfficialMini.concepts.filter((concept) => concept.conceptType === "knowledge").length, 1);
assert.equal(escoOfficialMini.relations.length, 3);
assert.ok(escoOfficialMini.metadata.sourceFileNames.includes("occupations_en.csv"));
assert.ok(escoOfficialMini.metadata.sourceFileNames.includes("skills_en.csv"));
assert.ok(escoOfficialMini.metadata.sourceFileNames.includes("occupationSkillRelations_en.csv"));

const onetOfficialMini = parseTaxonomySource({
  provider: "onet",
  source: "tests/fixtures/role-intelligence-taxonomy/onet-official-mini",
  dryRun: true,
});

assert.equal(onetOfficialMini.metadata.provider, "onet");
assert.equal(onetOfficialMini.metadata.version, "onet-official-mini-v1");
assert.equal(onetOfficialMini.concepts.filter((concept) => concept.conceptType === "occupation").length, 1);
assert.equal(onetOfficialMini.concepts.filter((concept) => concept.conceptType === "task").length, 1);
assert.equal(onetOfficialMini.concepts.filter((concept) => concept.conceptType === "skill").length, 1);
assert.equal(onetOfficialMini.concepts.filter((concept) => concept.conceptType === "knowledge").length, 1);
assert.equal(onetOfficialMini.concepts.filter((concept) => concept.conceptType === "technology").length, 1);
assert.ok(onetOfficialMini.relations.some((relation) => relation.relationType === "occupation_uses_technology"));
assert.equal(
  onetOfficialMini.concepts.find((concept) => concept.conceptType === "occupation")?.metadata?.jobZone,
  "4"
);

console.log("role-intelligence-importer.test.ts PASS");
