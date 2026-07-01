import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { prisma } from "../lib/prisma";
import { prepareReadyScenarioPackageForSuggestion } from "../lib/scenario-packages-db";
import { isScenarioWorkPackGenerationFailedError } from "../lib/scenario-work-pack-ai";

const runId = `codex_atomic_${Date.now()}`;
const companyId = `${runId}_company`;
const invalidJobId = `${runId}_invalid_job`;
const validJobId = `${runId}_valid_job`;
const invalidSuggestionId = `${runId}_invalid_suggestion`;
const validSuggestionId = `${runId}_valid_suggestion`;
const successJobId = `${runId}_success_job`;
const successSuggestionId = `${runId}_success_suggestion`;
const validPackageId = `${runId}_valid_package`;

function json(value: unknown) {
  return JSON.stringify(value);
}

async function createJobAnalysis(id: string) {
  return prisma.jobAnalysis.create({
    data: {
      id,
      companyProfileId: companyId,
      jobTitle: "AI Chatbot Tester",
      roleFamily: "AI Evaluation",
      seniority: "Mid",
      jobPostText: "AI chatbot response evaluation role",
      firstMonthResponsibilities: "Evaluate AI chatbot responses.",
      successDefinition: "Structured evidence-based feedback.",
      techStack: "[]",
      mustHaveSkills: json(["AI chatbot response evaluation"]),
      niceToHaveSkills: "[]",
      criticalSkillAreas: json(["LLM çıktı değerlendirme"]),
      evaluationPriorities: "[]",
      analysisDepth: "STANDARD",
      candidateTimeLimit: "45 dakika",
      scenarioPreference: "AI / LLM workflow evaluation",
      analysisOutputJson: json({ recommendedScenarioType: "Yanıt değerlendirme senaryosu" }),
      scenarioBriefJson: json({ measuredSkillAreas: ["LLM çıktı değerlendirme"] }),
      draftInputJson: "{}",
    },
  });
}

async function createSuggestion(id: string, jobAnalysisId: string, selected: boolean) {
  return prisma.scenarioSuggestion.create({
    data: {
      id,
      jobAnalysisId,
      variant: "FAST",
      scenarioMode: "STANDARD_SCENARIO",
      title: "Halüsinasyon ve doğrulanmamış iddia tespiti",
      scenarioType: "Yanıt değerlendirme senaryosu",
      difficulty: "Orta",
      estimatedDurationMinutes: 35,
      companyContext: "AI chatbot evaluation context",
      problemContext:
        "Chatbot kaynak yokken uydurma teslim garantisi söylüyor.",
      reportedProblemJson: json(["Uydurma iddia var."]),
      candidateTask:
        "Doğrulanamayan iddiayı kanıtla işaretle ve güvenli düzeltme öner.",
      answerFieldsJson: json(["issue_category", "evidence_quote_or_turn_reference"]),
      measuredSkillAreasJson: json(["LLM çıktı değerlendirme"]),
      testedSkillsJson: json(["AI chatbot response evaluation"]),
      supportingSkillsJson: "[]",
      expectedStrongSignalsJson: json([
        "Aday yanıt içindeki iddiayı metin kanıtı veya verilen bağlamla karşılaştırır.",
      ]),
      weakSignalsJson: json([
        "Aday problemli iddianın hangi mesajdan geldiğini belirtmez.",
      ]),
      followUpQuestionsJson: json(["Hangi ek prompt ile doğrularsınız?"]),
      rubricProfile: "ai-evaluation-response-quality-mid-v1",
      companyExplanation: "AI Evaluation atomicity test suggestion",
      isSelected: selected,
      selectedAt: selected ? new Date() : null,
    },
  });
}

async function main() {
  const routeSource = readFileSync(
    "app/api/scenario-suggestions/[id]/select/route.ts",
    "utf8"
  );
  assert.match(routeSource, /prepareReadyScenarioPackageForSuggestion/);
  assert.doesNotMatch(routeSource, /selectScenarioSuggestion/);
  assert.ok(
    routeSource.indexOf("prepareReadyScenarioPackageForSuggestion") <
      routeSource.indexOf("listScenarioSuggestions"),
    "route must prepare/validate package before reading selected suggestion state"
  );

  const packageSource = readFileSync("lib/scenario-packages-db.ts", "utf8");
  assert.ok(
    packageSource.indexOf("buildValidScenarioDataPackOrThrow(selected)") <
      packageSource.indexOf("tx.scenarioSuggestion.updateMany"),
    "package finalizer must validate material before writing selection state"
  );

  await prisma.companyProfile.create({
    data: {
      id: companyId,
      companyName: runId,
      sector: "AI / ML",
      productType: "AI chatbot evaluation",
      targetUsers: "AI research teams",
      companyDescription: "Synthetic test company",
      realBusinessProblems: "AI response quality evaluation",
    },
  });
  await createJobAnalysis(invalidJobId);
  await createSuggestion(invalidSuggestionId, invalidJobId, true);
  await createJobAnalysis(validJobId);
  await createSuggestion(validSuggestionId, validJobId, true);
  await createJobAnalysis(successJobId);
  await createSuggestion(successSuggestionId, successJobId, false);
  await prisma.scenarioPackage.create({
    data: {
      id: validPackageId,
      jobAnalysisId: validJobId,
      sourceScenarioSuggestionId: validSuggestionId,
      status: "READY",
      title: "Valid selected package",
      variant: "FAST",
      scenarioMode: "STANDARD_SCENARIO",
      scenarioType: "Yanıt değerlendirme senaryosu",
      difficulty: "Orta",
      estimatedDurationMinutes: 35,
      companyContext: "AI chatbot evaluation context",
      problemContext: "Valid package exists.",
      reportedProblemJson: "[]",
      candidateTask: "Evaluate response.",
      answerFieldsJson: "[]",
      measuredSkillAreasJson: "[]",
      testedSkillsJson: "[]",
      supportingSkillsJson: "[]",
      expectedStrongSignalsJson: "[]",
      weakSignalsJson: "[]",
      followUpQuestionsJson: "[]",
      rubricProfile: "ai-evaluation-response-quality-mid-v1",
      companyExplanation: "Valid selected package",
      candidatePreviewJson: "{}",
      companyEvidenceJson: "{}",
    },
  });

  try {
    const previousProvider = process.env.AI_SCENARIO_PROVIDER;
    process.env.AI_SCENARIO_PROVIDER = "disabled";
    try {
      await assert.rejects(
        () => prepareReadyScenarioPackageForSuggestion(successSuggestionId),
        (error) => {
          assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
          return true;
        }
      );
    } finally {
      if (previousProvider === undefined) {
        delete process.env.AI_SCENARIO_PROVIDER;
      } else {
        process.env.AI_SCENARIO_PROVIDER = previousProvider;
      }
    }
    const finalized = await prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: successSuggestionId },
      select: { isSelected: true, selectedAt: true },
    });
    assert.equal(finalized.isSelected, false);
    assert.equal(finalized.selectedAt, null);
    const blockedPackage = await prisma.scenarioPackage.findUnique({
      where: { jobAnalysisId: successJobId },
    });
    assert.equal(blockedPackage, null);

    const dryRun = spawnSync(
      "npm",
      [
        "run",
        "repair:invalid-scenario-selections",
        "--",
        "--analysis-id",
        invalidJobId,
      ],
      { encoding: "utf8" }
    );
    assert.equal(dryRun.status, 0, dryRun.stderr || dryRun.stdout);
    assert.match(dryRun.stdout, /mode=dry-run/);
    assert.match(dryRun.stdout, /invalid=1/);
    const stillSelected = await prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: invalidSuggestionId },
      select: { isSelected: true, selectedAt: true },
    });
    assert.equal(stillSelected.isSelected, true);
    assert.ok(stillSelected.selectedAt);

    const apply = spawnSync(
      "npm",
      [
        "run",
        "repair:invalid-scenario-selections",
        "--",
        "--analysis-id",
        invalidJobId,
        "--apply",
      ],
      { encoding: "utf8" }
    );
    assert.equal(apply.status, 0, apply.stderr || apply.stdout);
    assert.match(apply.stdout, /mode=apply/);
    assert.match(apply.stdout, /cleared=1/);
    const cleared = await prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: invalidSuggestionId },
      select: { isSelected: true, selectedAt: true },
    });
    assert.equal(cleared.isSelected, false);
    assert.equal(cleared.selectedAt, null);

    const valid = await prisma.scenarioSuggestion.findUniqueOrThrow({
      where: { id: validSuggestionId },
      select: { isSelected: true, selectedAt: true },
    });
    assert.equal(valid.isSelected, true);
    assert.ok(valid.selectedAt);
  } finally {
    await prisma.companyProfile.delete({ where: { id: companyId } }).catch(() => null);
  }

  console.log("ai-evaluation-selection-atomicity tests passed");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
