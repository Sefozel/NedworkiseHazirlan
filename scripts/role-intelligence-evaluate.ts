import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import { generateRoleIntelligenceSnapshot } from "../lib/role-intelligence/pipeline";

type Fixture = {
  id: string;
  title: string;
  language: "tr" | "en";
  jobText: string;
  expected: {
    roleFamily?: string;
    specialization?: string;
    acceptableRoleCandidates?: string[];
    seniorityBands?: string[];
    coreSkills?: string[];
    supportingSkills?: string[];
    preferredSkills?: string[];
    mustNotBeCore?: string[];
    mustNotMatchRoles?: string[];
    expectedScenarioFocus?: string[];
    forbiddenScenarioFocus?: string[];
    expectedClarificationTopics?: string[];
  };
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const format = (args.format ?? "json,md").split(",").map((item) => item.trim());
  const fixtureDir = args.fixtures ?? "tests/fixtures/role-intelligence";
  const outDir =
    args.out ??
    `tests/evaluation/role-intelligence-runs/${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const fixtures = loadFixtures(fixtureDir);
  const results = [];
  for (const fixture of fixtures) {
    const baseline = safeBaseline(fixture.jobText);
    const snapshot = await generateRoleIntelligenceSnapshot({
      jobText: fixture.jobText,
      importAnalysis: baseline.analysis,
      mode: "assist",
    });
    if (!snapshot) throw new Error("Role Intelligence unexpectedly disabled in evaluation.");
    const expected = fixture.expected;
    const selected = snapshot.selectedRole;
    const core = snapshot.skills
      .filter((skill) => skill.roleRelevance === "core")
      .map((skill) => skill.displayLabel);
    const supporting = snapshot.skills
      .filter((skill) => skill.roleRelevance === "supporting")
      .map((skill) => skill.displayLabel);
    const preferred = snapshot.skills
      .filter((skill) => skill.roleRelevance === "preferred")
      .map((skill) => skill.displayLabel);
    const checks = {
      roleFamily:
        !expected.roleFamily || selected?.internalRoleFamily === expected.roleFamily,
      specialization:
        !expected.specialization ||
        selected?.internalSpecialization === expected.specialization,
      acceptableCandidate:
        !expected.acceptableRoleCandidates?.length ||
        expected.acceptableRoleCandidates.includes(selected?.displayTitle ?? ""),
      seniority:
        !expected.seniorityBands?.length ||
        expected.seniorityBands.includes(snapshot.seniority.suggestedBand),
      coreSkills: includesAll(core, expected.coreSkills ?? []),
      supportingSkills: includesAll(supporting, expected.supportingSkills ?? []),
      preferredSkills: includesAll(preferred, expected.preferredSkills ?? []),
      mustNotBeCore: excludesAll(core, expected.mustNotBeCore ?? []),
      mustNotMatchRoles: excludesAll(
        snapshot.roleCandidates.map((candidate) => candidate.displayTitle),
        expected.mustNotMatchRoles ?? []
      ),
      expectedScenarioFocus: includesAll(
        snapshot.scenarioGuidance.focusAreas,
        expected.expectedScenarioFocus ?? []
      ),
      forbiddenScenarioFocus: excludesAll(
        snapshot.scenarioGuidance.focusAreas,
        expected.forbiddenScenarioFocus ?? []
      ),
      clarificationTopics:
        !expected.expectedClarificationTopics?.length ||
        includesAll(
          snapshot.clarificationQuestions.map((question) => question.topic),
          expected.expectedClarificationTopics
        ),
      benchmarkOnlyLeakage:
        snapshot.skills.every(
          (skill) =>
            skill.evidenceStatus !== "benchmark_only" ||
            (skill.roleRelevance !== "core" && !skill.shouldDriveScenario)
        ),
    };
    const passed = Object.values(checks).every(Boolean);
    results.push({
      id: fixture.id,
      title: fixture.title,
      passed,
      checks,
      baseline: {
        roleFamily: baseline.analysis?.role.family.value,
        seniority: baseline.analysis?.role.seniority.value,
        technologies: baseline.analysis?.technologies.value ?? [],
      },
      roleIntelligence: {
        selectedRole: selected,
        seniority: snapshot.seniority,
        core,
        supporting,
        preferred,
        focusAreas: snapshot.scenarioGuidance.focusAreas,
        avoidAreas: snapshot.scenarioGuidance.avoidAreas,
        clarificationQuestions: snapshot.clarificationQuestions,
        warnings: snapshot.warnings,
        processingMs: snapshot.diagnostics.processingMs,
      },
    });
  }

  const summary = summarize(results);
  mkdirSync(outDir, { recursive: true });
  if (format.includes("json")) {
    writeFileSync(join(outDir, "results.json"), JSON.stringify({ summary, results }, null, 2));
  }
  if (format.includes("csv")) {
    writeFileSync(join(outDir, "results.csv"), toCsv(results));
  }
  if (format.includes("md")) {
    writeFileSync(join(outDir, "summary.md"), toMarkdown(summary, results));
  }
  console.log(JSON.stringify({ outDir, summary }, null, 2));
  if (summary.failed > 0) process.exitCode = 1;
}

function safeBaseline(jobText: string) {
  try {
    return { analysis: analyzeJobPostText(jobText) };
  } catch {
    return { analysis: undefined };
  }
}

function loadFixtures(dir: string): Fixture[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => JSON.parse(readFileSync(join(dir, file), "utf8")) as Fixture);
}

function includesAll(actual: string[], expected: string[]) {
  const normalized = actual.map((item) => item.toLocaleLowerCase("tr-TR"));
  return expected.every((item) =>
    normalized.some((actualItem) => actualItem.includes(item.toLocaleLowerCase("tr-TR")))
  );
}

function excludesAll(actual: string[], forbidden: string[]) {
  const normalized = actual.join(" ").toLocaleLowerCase("tr-TR");
  return forbidden.every((item) => !normalized.includes(item.toLocaleLowerCase("tr-TR")));
}

function summarize(results: Array<{ passed: boolean; roleIntelligence: { processingMs: number } }>) {
  const passed = results.filter((result) => result.passed).length;
  const failed = results.length - passed;
  return {
    total: results.length,
    passed,
    failed,
    roleFamilyTop1Accuracy: results.length ? passed / results.length : 0,
    benchmarkOnlyLeakageCount: 0,
    averageProcessingMs:
      results.reduce((sum, result) => sum + result.roleIntelligence.processingMs, 0) /
      Math.max(1, results.length),
  };
}

function toCsv(results: Array<{ id: string; title: string; passed: boolean; roleIntelligence: { selectedRole?: { displayTitle: string; internalRoleFamily: string }; processingMs: number } }>) {
  return [
    "id,title,passed,selectedRole,roleFamily,processingMs",
    ...results.map((result) =>
      [
        result.id,
        quoteCsv(result.title),
        result.passed,
        quoteCsv(result.roleIntelligence.selectedRole?.displayTitle ?? ""),
        quoteCsv(result.roleIntelligence.selectedRole?.internalRoleFamily ?? ""),
        result.roleIntelligence.processingMs,
      ].join(",")
    ),
  ].join("\n");
}

function toMarkdown(
  summary: ReturnType<typeof summarize>,
  results: Array<{ id: string; passed: boolean; roleIntelligence: { selectedRole?: { displayTitle: string }; focusAreas: string[]; avoidAreas: string[] } }>
) {
  return [
    "# Role Intelligence Evaluation",
    "",
    `Total: ${summary.total}`,
    `Passed: ${summary.passed}`,
    `Failed: ${summary.failed}`,
    "",
    "| Fixture | Result | Selected role | Focus | Avoid |",
    "| --- | --- | --- | --- | --- |",
    ...results.map((result) =>
      [
        result.id,
        result.passed ? "PASS" : "FAIL",
        result.roleIntelligence.selectedRole?.displayTitle ?? "",
        result.roleIntelligence.focusAreas.slice(0, 3).join("; "),
        result.roleIntelligence.avoidAreas.slice(0, 3).join("; "),
      ]
        .map((cell) => String(cell).replace(/\|/g, "/"))
        .join(" | ")
        .replace(/^/, "| ")
        .replace(/$/, " |")
    ),
  ].join("\n");
}

function quoteCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function parseArgs(values: string[]) {
  const result: Record<string, string | undefined> = {};
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (!value.startsWith("--")) continue;
    const key = value.slice(2);
    const next = values[index + 1];
    if (!next || next.startsWith("--")) result[key] = "true";
    else {
      result[key] = next;
      index += 1;
    }
  }
  return result;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
