import assert from "node:assert/strict";
import { parseQualifierContext } from "../lib/role-intelligence/qualifiers";
import { generateRoleIntelligenceSnapshot } from "../lib/role-intelligence/pipeline";
import { EscoTaxonomyProvider } from "../lib/role-intelligence/providers";
import { hasRoleTextMatch, normalizeRoleText } from "../lib/role-intelligence/text";

assert.equal(normalizeRoleText("İş Geliştirme / Çözüm"), "is gelistirme / cozum");
assert.equal(hasRoleTextMatch("Technical feedback writing", "dba"), false);
assert.equal(hasRoleTextMatch("PostgreSQL DBA operations", "dba"), true);
assert.equal(hasRoleTextMatch("API response", "api"), true);
assert.equal(hasRoleTextMatch("capitalization", "api"), false);

const frontendQualifier = parseQualifierContext(
  "React, Angular veya Vue.js gibi modern frontend teknolojilerinden en az biriyle çalışmaya istekli",
  "required",
  "React"
);
assert.equal(frontendQualifier.requirementType, "willingness");
assert.equal(frontendQualifier.groupId, "frontend_framework_group");
assert.deepEqual(frontendQualifier.alternatives, ["React", "Angular", "Vue.js"]);

const databaseQualifier = parseQualifierContext(
  "SQL (PostgreSQL, MySQL) veya NoSQL (MongoDB) veritabanlarıyla çalışmış",
  "required",
  "PostgreSQL"
);
assert.equal(databaseQualifier.requirementType, "alternative");
assert.equal(databaseQualifier.groupId, "database_experience");

async function main() {
  const esco = new EscoTaxonomyProvider();
  const restApiEscoMatches = await esco.searchSkills({
    query: "REST API development",
    limit: 5,
  });
  assert.equal(
    restApiEscoMatches.some((match) => match.score >= 0.85),
    false
  );
  const feedbackDbaMatches = await esco.searchOccupations({
    query: "technical feedback writing",
    limit: 5,
  });
  assert.equal(
    feedbackDbaMatches.some((match) => /database administrator|dba/i.test(match.preferredLabel)),
    false
  );
  const realDbaMatches = await esco.searchOccupations({
    query: "database administrator",
    limit: 3,
  });
  assert.equal(realDbaMatches[0]?.preferredLabel, "database administrator");
  assert.ok(realDbaMatches[0]?.score >= 0.85);

  const aiSnapshot = await generateRoleIntelligenceSnapshot({
    mode: "assist",
    jobText:
      "Software Engineer - AI Training / Code Evaluation. AI-generated code review, debugging, edge-case analysis, technical feedback writing and validation thinking.",
  });
  assert.equal(aiSnapshot?.selectedRole?.displayTitle, "AI Code Evaluation Engineer");
  assert.equal(
    aiSnapshot?.roleCandidates.some((candidate) => candidate.displayTitle === "Database Administrator"),
    false
  );
  assert.equal(
    aiSnapshot?.skills.some(
      (skill) => skill.evidenceStatus === "benchmark_only" && skill.roleRelevance === "core"
    ),
    false
  );

  const dbaSnapshot = await generateRoleIntelligenceSnapshot({
    mode: "assist",
    jobText:
      "PostgreSQL DBA / Database Administrator. Database operations, backup and recovery, replication, WAL monitoring and Patroni failover.",
  });
  assert.equal(dbaSnapshot?.selectedRole?.displayTitle, "Database Administrator");

  const restApiSnapshot = await generateRoleIntelligenceSnapshot({
    mode: "assist",
    jobText:
      "Backend Developer. Required: REST API development, validation, error handling and Java service debugging.",
  });
  assert.equal(restApiSnapshot?.selectedRole?.displayTitle, "Java Backend Developer");
  assert.equal(
    restApiSnapshot?.scenarioGuidance.focusAreas.some((focus) => /restore upholstery/i.test(focus)),
    false
  );
  assert.equal(
    restApiSnapshot?.diagnostics.externalMatchSummary?.ignoredExternalMatchCount !== undefined,
    true
  );

  console.log("role-intelligence-unit.test.ts PASS");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
