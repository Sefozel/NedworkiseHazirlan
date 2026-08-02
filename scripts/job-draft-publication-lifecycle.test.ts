import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

const B11_MIGRATION =
  "20260724120000_generation_contract_integrity_remediation";

async function main() {
  const repositoryRoot = resolve(process.cwd());
  const realDevDb = resolve(repositoryRoot, "prisma/dev.db");
  const initialDevDbHash = sha256File(realDevDb);
  const temporaryDirectory = mkdtempSync(
    resolve(tmpdir(), "neda-publication-lifecycle-")
  );
  const databasePath = resolve(temporaryDirectory, "lifecycle.db");
  const databaseUrl = `file:${databasePath}`;

  try {
    applyMigrationsThroughB1(repositoryRoot, databasePath);
    sqlite(databasePath, historicalLifecycleFixtureSql());
    applyMigration(
      resolve(
        repositoryRoot,
        "prisma/migrations",
        B11_MIGRATION,
        "migration.sql"
      ),
      databasePath
    );
    process.env.DATABASE_URL = databaseUrl;
    Object.assign(process.env, {
      NODE_ENV: "test",
      ENABLE_AI_DEBUG_PAYLOADS: "false",
    });

    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();
    const {
      prepareReadyScenarioPackageForSuggestion,
      regenerateScenarioDataPackForPackage,
    } = await import("../lib/scenario-packages-db");
    const {
      publishJobAnalysis,
      unpublishJobAnalysis,
    } = await import("../lib/job-publication");
    const {
      getPublicJobApplyState,
      getPublicJobDetail,
    } = await import("../lib/public-jobs");
    const { getReadyScenarioPackageById } = await import(
      "../lib/scenario-packages-db"
    );
    const {
      GenerationContractIdentityError,
    } = await import("../lib/generation-contract-snapshot");
    const staticBuilder = await createStaticDataPackBuilder();

    try {
      await assertHistoricalResume({
        prisma,
        publishJobAnalysis,
        getPublicJobApplyState,
        getPublicJobDetail,
        getReadyScenarioPackageById,
      });
      const first = await createBoundLifecycleFixture({
        prisma,
        suffix: "a",
        companyName: "Lifecycle Company A",
        staticBuilder,
        prepareReadyScenarioPackageForSuggestion,
      });
      const second = await createBoundLifecycleFixture({
        prisma,
        suffix: "b",
        companyName: "Lifecycle Company B",
        staticBuilder,
        prepareReadyScenarioPackageForSuggestion,
      });

      const published = await publishJobAnalysis({
        jobAnalysisId: first.job.id,
        companyProfileId: first.company.id,
      });
      assert.equal(published.publicationStatus, "PUBLISHED");
      assert.equal(published.scenarioPackage?.status, "PUBLISHED");
      assert.equal(
        published.scenarioPackage?.generationLineageMode,
        "SNAPSHOT_BOUND"
      );
      assert.equal(
        (await getPublicJobDetail(first.job.id))?.scenarioPackageId,
        first.package.id
      );
      assert.equal(
        (await getPublicJobApplyState(first.job.id))?.state,
        "OPEN"
      );
      assert.equal(
        (await getReadyScenarioPackageById(first.package.id))?.id,
        first.package.id
      );
      const paused = await unpublishJobAnalysis({
        jobAnalysisId: first.job.id,
        companyProfileId: first.company.id,
      });
      assert.equal(paused.publicationStatus, "PAUSED");
      assert.equal(
        (await getPublicJobApplyState(first.job.id))?.state,
        "PAUSED"
      );
      assert.equal(
        (await getPublicJobDetail(first.job.id))?.state,
        "PAUSED"
      );
      const republished = await publishJobAnalysis({
        jobAnalysisId: first.job.id,
        companyProfileId: first.company.id,
      });
      assert.equal(republished.publicationStatus, "PUBLISHED");
      assert.equal(
        (await getPublicJobApplyState(first.job.id))?.state,
        "OPEN"
      );

      await assertPostCutoverWriterFailures(prisma, first);
      await assert.rejects(
        () => regenerateScenarioDataPackForPackage(first.package.id),
        (error: unknown) =>
          error instanceof GenerationContractIdentityError &&
          error.code === "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED"
      );

      await assertPublicationSecurityFailures({
        prisma,
        databasePath,
        first,
        second,
        publishJobAnalysis,
        getPublicJobApplyState,
        getPublicJobDetail,
        getReadyScenarioPackageById,
        GenerationContractIdentityError,
      });
    } finally {
      await prisma.$disconnect();
    }

  } finally {
    try {
      assert.equal(
        sha256File(realDevDb),
        initialDevDbHash,
        "Lifecycle tests must not touch prisma/dev.db."
      );
    } finally {
      rmSync(temporaryDirectory, { recursive: true, force: true });
    }
  }

  console.log(
    "job-draft-publication-lifecycle.test.ts PASS (11 test cases)"
  );
}

async function createStaticDataPackBuilder() {
  const {
    AI_ARTIFACT_GENERATOR_VERSION,
    AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
    AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    AI_WORK_PACK_VALIDATOR_VERSION,
    compileAiWorkPackOutput,
    resolveCandidateEvidenceBudgetForWorkPack,
    resolveScenarioWorkPackContractVersions,
  } = await import("../lib/scenario-work-pack-ai");
  const {
    CANDIDATE_EVIDENCE_BUDGET_VERSION,
  } = await import("../lib/candidate-evidence-budget");
  const {
    CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
  } = await import("../lib/candidate-evidence-plan");
  const {
    buildValidAiWorkPackOutput,
  } = await import("./scenario-work-pack-ai-fixtures");

  return async (
    _selected: unknown,
    generationContractContext: any,
    input: any
  ) => {
    const fixture = buildValidAiWorkPackOutput();
    const output = {
      ...fixture,
      artifacts: fixture.artifacts.filter(
        (artifact) => artifact.id !== "art_db_schema"
      ),
      questions: fixture.questions.map((question) =>
        question.id === "q_api_design"
          ? {
              ...question,
              referencedArtifactIds:
                question.referencedArtifactIds.filter(
                  (artifactId) => artifactId !== "art_db_schema"
                ),
            }
          : question
      ),
    };
    const built = compileAiWorkPackOutput(input, output, {
      generationContractContext,
    });
    assert.equal(built.validation.ok, true, built.validation.errors.join("; "));
    const evidenceBudget =
      resolveCandidateEvidenceBudgetForWorkPack(input);
    const contractVersions = resolveScenarioWorkPackContractVersions();
    const actualCoreArtifactCount = built.publicPack.artifacts.filter(
      (artifact) => artifact.evidenceTier !== "supporting"
    ).length;
    const actualSupportingArtifactCount =
      built.publicPack.artifacts.length - actualCoreArtifactCount;
    return {
      ...built,
      generationMetadata: {
        source: "AI_GENERATED" as const,
        model: "static-lifecycle-provider",
        promptVersion: AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
        schemaVersion: AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
        artifactGeneratorVersion: AI_ARTIFACT_GENERATOR_VERSION,
        validatorVersion: AI_WORK_PACK_VALIDATOR_VERSION,
        cacheStatus: "not_used" as const,
        cacheDisabled: true,
        cacheDisabledReason: "static_lifecycle_test_provider",
        candidateArtifactPolicyVersion:
          contractVersions.candidateArtifactPolicyVersion,
        candidateArtifactEvidenceContractVersion:
          contractVersions.candidateArtifactEvidenceContractVersion,
        logicalEvidenceIdentifierContractVersion:
          contractVersions.logicalEvidenceIdentifierContractVersion,
        workPackRepairPatchVersion:
          contractVersions.workPackRepairPatchVersion,
        questionEvidenceClosureVersion:
          contractVersions.questionEvidenceClosureVersion,
        repairCount: 0,
        validationReport: built.validation,
        evidenceBudgetVersion: CANDIDATE_EVIDENCE_BUDGET_VERSION,
        evidenceRedundancyVersion:
          CANDIDATE_EVIDENCE_REDUNDANCY_VERSION,
        evidenceBudgetProfile: evidenceBudget.profileId,
        targetCoreArtifactCount: evidenceBudget.targetCoreArtifacts,
        maximumCandidateArtifactCount:
          evidenceBudget.maximumCandidateVisibleArtifacts,
        actualCoreArtifactCount,
        actualSupportingArtifactCount,
        initialCandidateArtifactCount: built.publicPack.artifacts.length,
        finalCandidateArtifactCount: built.publicPack.artifacts.length,
        requiredEvidenceModalities: [
          ...evidenceBudget.requiredEvidenceModalities,
        ],
        legacyEvidenceBudgetMode: false,
      },
    };
  };
}

async function createBoundLifecycleFixture({
  prisma,
  suffix,
  companyName,
  staticBuilder,
  prepareReadyScenarioPackageForSuggestion,
}: {
  prisma: any;
  suffix: string;
  companyName: string;
  staticBuilder: (...args: any[]) => Promise<any>;
  prepareReadyScenarioPackageForSuggestion: (
    suggestionId: string,
    options: Record<string, unknown>
  ) => Promise<any>;
}) {
  const company = await prisma.companyProfile.create({
    data: {
      id: `lifecycle-company-${suffix}`,
      companyName,
      sector: "SaaS",
      productType: "Support platform",
      targetUsers: "Support teams",
      companyDescription: "Disposable lifecycle fixture.",
      realBusinessProblems: "Unsupported chatbot delivery claims.",
    },
  });
  const job = await prisma.jobAnalysis.create({
    data: {
      id: `lifecycle-job-${suffix}`,
      companyProfileId: company.id,
      jobTitle: "AI Chatbot Tester",
      roleFamily: "AI Evaluation",
      seniority: "Mid",
      jobPostText: "Evaluate AI chatbot responses.",
      firstMonthResponsibilities: "Evaluate responses.",
      successDefinition: "Evidence-based feedback.",
      mustHaveSkills: JSON.stringify(["AI chatbot response evaluation"]),
      criticalSkillAreas: JSON.stringify(["LLM output evaluation"]),
      analysisDepth: "STANDARD",
      candidateTimeLimit: "35 minutes",
      scenarioPreference: "Response evaluation",
      analysisOutputJson: "{}",
      scenarioBriefJson: JSON.stringify({
        measuredSkillAreas: ["LLM output evaluation"],
      }),
    },
  });
  const suggestion = await prisma.scenarioSuggestion.create({
    data: {
      id: `lifecycle-scenario-${suffix}`,
      jobAnalysisId: job.id,
      variant: "BALANCED",
      scenarioMode: "STANDARD_SCENARIO",
      title: "Unsupported delivery claim review",
      scenarioType: "Response evaluation scenario",
      difficulty: "Temel sinyal",
      estimatedDurationMinutes: 35,
      companyContext: "AI chatbot evaluation context",
      problemContext:
        "The chatbot promises a delivery date without supporting evidence.",
      reportedProblemJson: JSON.stringify([
        "The response contains an unsupported claim.",
      ]),
      candidateTask:
        "Identify the unsupported claim, cite evidence, and recommend a correction.",
      answerFieldsJson: JSON.stringify([
        "issue_category",
        "evidence_quote_or_turn_reference",
      ]),
      measuredSkillAreasJson: JSON.stringify([
        "LLM output evaluation",
      ]),
      testedSkillsJson: JSON.stringify([
        "AI chatbot response evaluation",
      ]),
      expectedStrongSignalsJson: JSON.stringify([
        "The candidate ties findings to visible evidence.",
      ]),
      weakSignalsJson: JSON.stringify([
        "The candidate does not cite the response.",
      ]),
      followUpQuestionsJson: JSON.stringify([
        "What additional context would you request?",
      ]),
      rubricProfile: "ai-evaluation-response-quality-mid-v1",
      companyExplanation: "Lifecycle fixture",
      source: "AI",
      generationKey: `lifecycle-generation-${suffix}`,
      isSelected: true,
      selectedAt: new Date(),
    },
  });
  const prepared = await prepareReadyScenarioPackageForSuggestion(
    suggestion.id,
    { dataPackBuilder: staticBuilder }
  );
  const packageRow = await prisma.scenarioPackage.findUniqueOrThrow({
    where: { id: prepared.id },
  });
  const staging = await prisma.scenarioPackageStaging.findFirstOrThrow({
    where: {
      committedScenarioPackageId: packageRow.id,
      status: "COMMITTED",
    },
  });
  return { company, job, suggestion, package: packageRow, staging };
}

async function assertHistoricalResume({
  prisma,
  publishJobAnalysis,
  getPublicJobApplyState,
  getPublicJobDetail,
  getReadyScenarioPackageById,
}: {
  prisma: any;
  publishJobAnalysis: (args: {
    jobAnalysisId: string;
    companyProfileId: string;
  }) => Promise<any>;
  getPublicJobApplyState: (jobAnalysisId: string) => Promise<any>;
  getPublicJobDetail: (jobAnalysisId: string) => Promise<any>;
  getReadyScenarioPackageById: (packageId: string) => Promise<any>;
}) {
  const legacy = await prisma.scenarioPackage.findUniqueOrThrow({
    where: { id: "lifecycle-legacy-package" },
  });
  assert.equal(legacy.generationLineageMode, "LEGACY_PRE_SNAPSHOT");
  assert.equal(legacy.generationContractSnapshotHash, null);
  const resumed = await publishJobAnalysis({
    jobAnalysisId: "lifecycle-legacy-job",
    companyProfileId: "lifecycle-legacy-company",
  });
  assert.equal(resumed.publicationStatus, "PUBLISHED");
  assert.equal(
    resumed.scenarioPackage?.generationLineageMode,
    "LEGACY_PRE_SNAPSHOT"
  );
  assert.equal(
    await getPublicJobApplyState("lifecycle-legacy-job"),
    null
  );
  assert.equal(
    await getPublicJobDetail("lifecycle-legacy-job"),
    null
  );
  assert.equal(
    await getReadyScenarioPackageById("lifecycle-legacy-package"),
    null
  );
}

async function assertPostCutoverWriterFailures(
  prisma: any,
  fixture: any
) {
  const job = await prisma.jobAnalysis.create({
    data: {
      id: "post-cutover-old-writer-job",
      companyProfileId: fixture.company.id,
      jobTitle: "Old writer",
      roleFamily: "Engineering",
      seniority: "Mid",
      jobPostText: "Fixture",
      firstMonthResponsibilities: "Fixture",
      successDefinition: "Fixture",
      analysisDepth: "STANDARD",
      candidateTimeLimit: "30",
      scenarioPreference: "WORK_SAMPLE",
      analysisOutputJson: "{}",
      scenarioBriefJson: "{}",
    },
  });
  const suggestion = await prisma.scenarioSuggestion.create({
    data: {
      id: "post-cutover-old-writer-scenario",
      jobAnalysisId: job.id,
      variant: "old-writer",
      title: "Old writer",
      scenarioType: "WORK_SAMPLE",
      difficulty: "MID",
      estimatedDurationMinutes: 30,
      companyContext: "Fixture",
      problemContext: "Fixture",
      candidateTask: "Fixture",
      rubricProfile: "fixture",
      companyExplanation: "Fixture",
    },
  });
  const base = {
    jobAnalysisId: job.id,
    sourceScenarioSuggestionId: suggestion.id,
    title: "Old writer",
    variant: "old-writer",
    scenarioType: "WORK_SAMPLE",
    difficulty: "MID",
    estimatedDurationMinutes: 30,
    companyContext: "Fixture",
    problemContext: "Fixture",
    candidateTask: "Fixture",
    rubricProfile: "fixture",
    companyExplanation: "Fixture",
  };
  await assert.rejects(() =>
    prisma.scenarioPackage.create({ data: base })
  );
  await assert.rejects(() =>
    prisma.scenarioPackage.create({
      data: {
        ...base,
        id: "post-cutover-partial-package",
        generationContractVersion:
          fixture.package.generationContractVersion,
      },
    })
  );
}

async function assertPublicationSecurityFailures({
  prisma,
  databasePath,
  first,
  second,
  publishJobAnalysis,
  getPublicJobApplyState,
  getPublicJobDetail,
  getReadyScenarioPackageById,
  GenerationContractIdentityError,
}: {
  prisma: any;
  databasePath: string;
  first: any;
  second: any;
  publishJobAnalysis: (args: {
    jobAnalysisId: string;
    companyProfileId: string;
  }) => Promise<any>;
  getPublicJobApplyState: (jobAnalysisId: string) => Promise<any>;
  getPublicJobDetail: (jobAnalysisId: string) => Promise<any>;
  getReadyScenarioPackageById: (packageId: string) => Promise<any>;
  GenerationContractIdentityError: any;
}) {
  await prisma.$executeRawUnsafe(
    'DROP TRIGGER "ScenarioPackage_generation_content_immutable"'
  );
  await prisma.$executeRawUnsafe(
    'DROP TRIGGER "ScenarioPackageStaging_payload_immutable"'
  );
  await prisma.$executeRawUnsafe(
    'DROP TRIGGER "ScenarioPackageStaging_committed_binding_update_guard"'
  );
  await prisma.$executeRawUnsafe(
    'DROP TRIGGER "GenerationContractSnapshotRecord_immutable_update"'
  );

  const firstLineage = lineage(first.package);
  const secondLineage = lineage(second.package);
  await prisma.scenarioPackage.update({
    where: { id: first.package.id },
    data: secondLineage,
  });
  await prisma.scenarioPackageStaging.update({
    where: { id: first.staging.id },
    data: secondLineage,
  });
  await assert.rejects(
    () =>
      publishJobAnalysis({
        jobAnalysisId: first.job.id,
        companyProfileId: first.company.id,
      }),
    (error: unknown) =>
      error instanceof GenerationContractIdentityError &&
      (error as { code?: string }).code ===
        "GENERATION_CONTRACT_SNAPSHOT_OWNER_MISMATCH"
  );
  assert.equal(await getPublicJobDetail(first.job.id), null);
  assert.equal(await getPublicJobApplyState(first.job.id), null);
  assert.equal(await getReadyScenarioPackageById(first.package.id), null);

  await prisma.scenarioPackage.update({
    where: { id: first.package.id },
    data: firstLineage,
  });
  await prisma.scenarioPackageStaging.update({
    where: { id: first.staging.id },
    data: firstLineage,
  });
  await prisma.scenarioPackageStaging.update({
    where: { id: first.staging.id },
    data: { preparedPackageJson: second.staging.preparedPackageJson },
  });
  await assert.rejects(
    () =>
      publishJobAnalysis({
        jobAnalysisId: first.job.id,
        companyProfileId: first.company.id,
      }),
    (error: unknown) =>
      error instanceof GenerationContractIdentityError &&
      (error as { code?: string }).code ===
        "GENERATION_CONTRACT_COMMITTED_STAGING_PAYLOAD_MISMATCH"
  );
  await prisma.scenarioPackageStaging.update({
    where: { id: first.staging.id },
    data: { preparedPackageJson: first.staging.preparedPackageJson },
  });

  await prisma.scenarioPackage.update({
    where: { id: first.package.id },
    data: { sourceScenarioSuggestionId: second.suggestion.id },
  });
  await assert.rejects(
    () =>
      publishJobAnalysis({
        jobAnalysisId: first.job.id,
        companyProfileId: first.company.id,
      }),
    (error: unknown) =>
      error instanceof GenerationContractIdentityError &&
      (error as { code?: string }).code ===
        "GENERATION_CONTRACT_SELECTED_SCENARIO_MISMATCH"
  );
  await prisma.scenarioPackage.update({
    where: { id: first.package.id },
    data: { sourceScenarioSuggestionId: first.suggestion.id },
  });

  sqlite(
    databasePath,
    `PRAGMA ignore_check_constraints=ON;
     UPDATE "GenerationContractSnapshotRecord"
     SET "companyProfileId" = '${second.company.id}'
     WHERE "snapshotHash" =
       '${first.package.generationContractSnapshotHash}';`
  );
  await assert.rejects(
    () =>
      publishJobAnalysis({
        jobAnalysisId: first.job.id,
        companyProfileId: first.company.id,
      }),
    (error: unknown) =>
      error instanceof GenerationContractIdentityError &&
      (error as { code?: string }).code ===
        "GENERATION_CONTRACT_COMPANY_OWNER_MISMATCH"
  );
  sqlite(
    databasePath,
    `PRAGMA ignore_check_constraints=ON;
     UPDATE "GenerationContractSnapshotRecord"
     SET "companyProfileId" = '${first.company.id}'
     WHERE "snapshotHash" =
       '${first.package.generationContractSnapshotHash}';`
  );
}

function lineage(row: any) {
  return {
    generationContractVersion: row.generationContractVersion,
    generationContractSemanticHash:
      row.generationContractSemanticHash,
    generationContractSnapshotHash:
      row.generationContractSnapshotHash,
    generationExecutionIdentityHash:
      row.generationExecutionIdentityHash,
    workPackAttemptId: row.workPackAttemptId,
  };
}

function historicalLifecycleFixtureSql() {
  return `
  PRAGMA foreign_keys=ON;
  INSERT INTO "CompanyProfile" (
    "id", "companyName", "sector", "productType", "targetUsers",
    "companyDescription", "realBusinessProblems", "updatedAt"
  ) VALUES (
    'lifecycle-legacy-company', 'Lifecycle Legacy Company', 'SaaS',
    'Platform', 'Teams', 'Historical fixture', 'Historical fixture',
    CURRENT_TIMESTAMP
  );
  INSERT INTO "JobAnalysis" (
    "id", "companyProfileId", "jobTitle", "roleFamily", "seniority",
    "jobPostText", "firstMonthResponsibilities", "successDefinition",
    "analysisDepth", "candidateTimeLimit", "scenarioPreference",
    "analysisOutputJson", "scenarioBriefJson", "publicationStatus",
    "publishedAt", "updatedAt"
  ) VALUES (
    'lifecycle-legacy-job', 'lifecycle-legacy-company', 'Legacy role',
    'Engineering', 'Mid', 'Fixture', 'Fixture', 'Fixture', 'STANDARD',
    '30', 'WORK_SAMPLE', '{}', '{}', 'PUBLISHED', CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioSuggestion" (
    "id", "jobAnalysisId", "variant", "title", "scenarioType",
    "difficulty", "estimatedDurationMinutes", "companyContext",
    "problemContext", "candidateTask", "rubricProfile",
    "companyExplanation", "generationKey", "isSelected", "selectedAt",
    "updatedAt"
  ) VALUES (
    'lifecycle-legacy-scenario', 'lifecycle-legacy-job', 'legacy',
    'Legacy scenario', 'WORK_SAMPLE', 'MID', 30, 'Company', 'Problem',
    'Task', 'fixture', 'Fixture', 'legacy-generation', 1,
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  );
  INSERT INTO "ScenarioPackage" (
    "id", "jobAnalysisId", "sourceScenarioSuggestionId", "status",
    "title", "variant", "scenarioType", "difficulty",
    "estimatedDurationMinutes", "companyContext", "problemContext",
    "candidateTask", "rubricProfile", "companyExplanation",
    "publishedAt", "updatedAt"
  ) VALUES (
    'lifecycle-legacy-package', 'lifecycle-legacy-job',
    'lifecycle-legacy-scenario', 'PUBLISHED', 'Legacy scenario', 'legacy',
    'WORK_SAMPLE', 'MID', 30, 'Company', 'Problem', 'Task', 'fixture',
    'Fixture', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  );`;
}

function applyMigrationsThroughB1(
  repositoryRoot: string,
  databasePath: string
) {
  const migrationsRoot = resolve(repositoryRoot, "prisma/migrations");
  for (const migrationName of readdirSync(migrationsRoot).sort()) {
    if (!/^\d+/.test(migrationName) || migrationName === B11_MIGRATION) {
      continue;
    }
    const migrationFile = resolve(
      migrationsRoot,
      migrationName,
      "migration.sql"
    );
    if (!statSync(migrationFile).isFile()) continue;
    applyMigration(migrationFile, databasePath);
  }
}

function applyMigration(migrationFile: string, databasePath: string) {
  execFileSync("sqlite3", [databasePath], {
    input: readFileSync(migrationFile),
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function sqlite(databasePath: string, sql: string) {
  execFileSync("sqlite3", [databasePath], {
    input: sql,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function sha256File(path: string) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
