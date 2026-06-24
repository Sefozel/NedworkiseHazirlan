import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AiScenarioGenerationContext } from "../lib/ai-scenario-generation/types";
import {
  enqueueScenarioGenerationJob,
  getScenarioGenerationJobStatus,
  processDueScenarioGenerationJobs,
  processScenarioGenerationJob,
} from "../lib/scenario-generation-jobs";
import { buildJobAnalysis, type JobAnalysisInput } from "../lib/job-analysis";
import { buildJobAnalysisCreateData } from "../lib/job-analysis-create-data";
import { buildEvaluationPlanInput } from "../lib/evaluation-framework/input";
import {
  approveEvaluationPlanDraft,
  buildManualEvaluationPlanDraft,
} from "../lib/evaluation-framework/plan";
import {
  ensureDefaultScenarioSuggestions,
  getScenarioGenerationUsage,
  listScenarioSuggestions,
} from "../lib/scenario-suggestions-db";
import { getScenarioSuggestionDisplayModel } from "../lib/scenario-suggestion-display";
import { prepareReadyScenarioPackage } from "../lib/scenario-packages-db";
import { listCompanyNotifications } from "../lib/company-notifications";
import { prisma } from "../lib/prisma";

const created = {
  companies: [] as string[],
  analyses: [] as string[],
};

function makeInput(overrides: Partial<JobAnalysisInput> = {}): JobAnalysisInput {
  const base: JobAnalysisInput = {
    companyName: "AsyncCo",
    sector: "SaaS",
    productType: "B2B operasyon paneli",
    targetUsers: "operasyon ekipleri",
    companyDescription: "AsyncCo operasyon ekipleri için teknik panel geliştirir.",
    realBusinessProblems:
      "Operasyon panelinde API state, event ordering ve kullanıcıya görünen veri tutarlılığı ölçülmeli.",
    jobTitle: "Junior Frontend Developer",
    roleFamily: "Frontend",
    seniority: "Junior",
    jobPostText: "React, API response, loading/error state ve UI render.",
    firstMonthResponsibilities:
      "API response ve UI state tutarlılığı problemlerini incelemek.",
    successDefinition:
      "Aday API response, component state ve UI render kanıt sırasını kurabilmeli.",
    techStack: ["React", "TypeScript", "REST API"],
    mustHaveSkills: ["React", "API response", "Debugging"],
    niceToHaveSkills: ["Testing", "Observability"],
    criticalSkillAreas: ["API ve veri akışı", "Kod okuma ve debugging"],
    evaluationPriorities: ["Test", "Teknik iletişim"],
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit: "40 dakika",
    scenarioPreference: "Debugging senaryosu",
    wantsCustomScenario: false,
    customScenarioText: "",
    customScenarioGoal: "",
    englishModuleEnabled: false,
    englishModuleUseCases: [],
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
    practicalHiringInfo: {
      location: "",
      workModel: "",
      salaryCurrency: "TRY",
      startDateType: "",
      startDate: "",
      onCallExpectation: "",
    },
    ...overrides,
  };
  return withApprovedPlan(base);
}

function withApprovedPlan(input: JobAnalysisInput): JobAnalysisInput {
  const planInput = buildEvaluationPlanInput({
    approvedJobAnalysisId: "pending-job-analysis",
    jobTitle: input.jobTitle,
    roleFamily: input.roleFamily,
    specialization: null,
    seniority: input.seniority,
    sector: input.sector,
    productType: input.productType,
    targetUsers: input.targetUsers,
    realJobProblem: input.realBusinessProblems,
    responsibilities: input.firstMonthResponsibilities,
    coreSkills: input.mustHaveSkills,
    supportingSkills: input.techStack,
    preferredSkills: input.niceToHaveSkills,
    evaluationIntent: input.evaluationIntent ?? "balanced_evidence",
    model: "test-model",
  });
  const draft = buildManualEvaluationPlanDraft({
    input: planInput,
    model: "test-model",
    planRunId: "scenario-background-plan",
  });
  return {
    ...input,
    approvedEvaluationPlan: approveEvaluationPlanDraft({
      draft,
      approvedJobAnalysisId: "pending-job-analysis",
      approvedBy: "test",
    }),
  };
}

async function createAnalysis(input = makeInput()) {
  const company = await prisma.companyProfile.create({
    data: {
      companyName: `AsyncCo ${Date.now()} ${Math.random()}`,
      sector: input.sector,
      productType: input.productType,
      targetUsers: input.targetUsers,
      companyDescription: input.companyDescription,
      realBusinessProblems: input.realBusinessProblems,
    },
  });
  created.companies.push(company.id);

  const { analysisOutput, scenarioBrief } = buildJobAnalysis(input);
  const job = await prisma.jobAnalysis.create({
    data: buildJobAnalysisCreateData({
      companyProfileId: company.id,
      input,
      analysisOutput,
      scenarioBrief,
      supportsPracticalHiringInfoJson: true,
    }),
  });
  created.analyses.push(job.id);
  return { company, job };
}

function mockAiSequence(statuses: Array<"validation_failed" | "success">) {
  let index = 0;
  return async ({ analysis, deterministicDrafts }: AiScenarioGenerationContext) => {
    const status = statuses[Math.min(index, statuses.length - 1)];
    index += 1;
    const base = {
      provider: "openai",
      model: "gpt-4.1",
      promptVersion: "test-prompt",
      schemaVersion: "test-schema",
      inputSnapshot: {
        jobAnalysisId: analysis.id,
        companyName: analysis.companyName,
        sector: analysis.sector,
        productType: analysis.productType,
        targetUsers: analysis.targetUsers,
        companyDescription: analysis.companyDescription,
        realBusinessProblems: analysis.realBusinessProblems,
        jobTitle: analysis.jobTitle,
        roleFamily: analysis.roleFamily,
        seniority: analysis.seniority,
        jobDescription: analysis.jobPostText,
        firstMonthResponsibilities: analysis.firstMonthResponsibilities,
        successfulCandidateDescription: analysis.successDefinition,
        techStack: analysis.techStack,
        mustHaveSkills: analysis.mustHaveSkills,
        niceToHaveSkills: analysis.niceToHaveSkills,
        selectedSkillAtlasAreas: analysis.criticalSkillAreas,
        evaluationPriorities: analysis.evaluationPriorities,
        evaluationPreference: analysis.analysisDepth,
        candidateDuration: analysis.candidateTimeLimit,
        scenarioPreference: analysis.scenarioPreference,
        deterministicSummary: {
          companyContextSummary: analysis.analysisOutput.companyContextSummary,
          scenarioBriefText: analysis.analysisOutput.scenarioBriefText,
          recommendedScenarioType: analysis.analysisOutput.recommendedScenarioType,
          measuredSkillAreas: analysis.scenarioBrief?.measuredSkillAreas ?? [],
          testedSkills: analysis.scenarioBrief?.testedSkills ?? [],
          supportingSkills: analysis.scenarioBrief?.supportingSkills ?? [],
        },
        constraints: {
          roleFamily: analysis.roleFamily,
          seniority: analysis.seniority,
          sector: analysis.sector,
          productType: analysis.productType,
        },
      },
      inputHash: "test-input-hash",
      validationWarnings: [] as string[],
      validationErrors: [] as string[],
    };

    if (status === "validation_failed") {
      return {
        ...base,
        status,
        validationErrors: ["scenarioOptions must include exactly 3 options."],
        errorMessage: "AI scenario output failed validation.",
      };
    }

    return {
      ...base,
      status,
      rawOutput: { ok: true },
      normalizedOutput: {
        companyContextSummary: "AI context",
        roleContextSummary: "AI role",
        highlightedBusinessProblems: [],
        testedSkillRecommendations: [],
        supportingSkillRecommendations: [],
        scenarioEngineBrief: "AI brief",
        guardrailWarnings: [],
        scenarioOptions: [
          { level: "fast", evidenceExpectations: [], scenarioEngineBrief: "fast" },
          {
            level: "balanced",
            evidenceExpectations: [],
            scenarioEngineBrief: "balanced",
          },
          {
            level: "differentiating",
            evidenceExpectations: [],
            scenarioEngineBrief: "differentiating",
          },
        ] as never,
      },
      drafts: deterministicDrafts.map((draft) => ({
        ...draft,
        title: `${draft.title} · AI`,
      })),
    };
  };
}

function countedMockAiSequence(statuses: Array<"validation_failed" | "success">) {
  let calls = 0;
  const generate = mockAiSequence(statuses);
  return {
    generate: async (context: AiScenarioGenerationContext) => {
      calls += 1;
      return generate(context);
    },
    get calls() {
      return calls;
    },
  };
}

function plusMs(date: Date, ms: number) {
  return new Date(date.getTime() + ms);
}

async function createManualGenerationJob({
  companyId,
  jobAnalysisId,
  overrides = {},
}: {
  companyId: string;
  jobAnalysisId: string;
  overrides?: Partial<{
    status: string;
    attemptCount: number;
    maxAttempts: number;
    nextAttemptAt: Date | null;
    startedAt: Date | null;
    updatedAt: Date;
    createdAt: Date;
  }>;
}) {
  return prisma.scenarioGenerationJob.create({
    data: {
      companyProfileId: companyId,
      jobAnalysisId,
      generationKey: `test-scenario-ai:${jobAnalysisId}:${Date.now()}:${Math.random()}`,
      status: "QUEUED",
      attemptCount: 0,
      maxAttempts: 3,
      source: "AUTO",
      nextAttemptAt: new Date(),
      ...overrides,
    },
  });
}

async function createLegacyAttempt(jobAnalysisId: string, attemptNumber: number) {
  return prisma.aiScenarioGenerationAttempt.create({
    data: {
      jobAnalysisId,
      attemptNumber,
      provider: "openai",
      model: "legacy-model",
      promptVersion: "legacy",
      schemaVersion: "legacy",
      status: "validation_failed",
      inputSnapshotJson: "{}",
      validationWarningsJson: "[]",
      validationErrorsJson: "[]",
      fallbackUsed: true,
      errorMessage: "Legacy attempt not linked to ScenarioGenerationJob.",
    },
  });
}

async function assertRetrySuccessQuotaAndNotification() {
  const { company, job } = await createAnalysis();
  const firstJob = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  const duplicate = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.ok(firstJob);
  assert.equal(duplicate?.id, firstJob.id);

  const defaults = await ensureDefaultScenarioSuggestions(job.id);
  assert.equal(defaults.filter((item) => item.source === "DEFAULT").length, 3);
  await prisma.scenarioSuggestion.update({
    where: { id: defaults[0].id },
    data: { isSelected: true, selectedAt: new Date() },
  });

  const mock = mockAiSequence([
    "validation_failed",
    "validation_failed",
    "success",
  ]);
  const startedAt = new Date();
  const first = await processScenarioGenerationJob(firstJob.id, {
    now: plusMs(startedAt, 1_000),
    generateAiDrafts: mock,
  });
  assert.equal(first.status, "RETRY_WAIT");
  assert.equal(first.attemptCount, 1);

  const second = await processScenarioGenerationJob(firstJob.id, {
    now: plusMs(startedAt, 15_000),
    generateAiDrafts: mock,
  });
  assert.equal(second.status, "RETRY_WAIT");
  assert.equal(second.attemptCount, 2);

  const third = await processScenarioGenerationJob(firstJob.id, {
    now: plusMs(startedAt, 40_000),
    generateAiDrafts: mock,
  });
  assert.equal(third.status, "READY");
  assert.equal(third.attemptCount, 3);

  const usage = await getScenarioGenerationUsage(job.id);
  assert.equal(usage.used, 1);

  const suggestions = await listScenarioSuggestions(job.id);
  assert.equal(suggestions.filter((item) => item.source === "DEFAULT").length, 3);
  assert.equal(suggestions.filter((item) => item.source === "AI").length, 3);
  const readyStatus = await getScenarioGenerationJobStatus({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(readyStatus?.status, "READY");
  assert.deepEqual(readyStatus?.resultScenarioIds, third.resultScenarioIds);

  await createManualGenerationJob({
    companyId: company.id,
    jobAnalysisId: job.id,
    overrides: {
      status: "FAILED",
      attemptCount: 0,
      nextAttemptAt: null,
    },
  });
  const statusWithNewerFailedJob = await getScenarioGenerationJobStatus({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(
    statusWithNewerFailedJob?.status,
    "READY",
    "Latest usable READY job should win over newer failed/missing-key jobs on refresh"
  );
  assert.deepEqual(statusWithNewerFailedJob?.resultScenarioIds, third.resultScenarioIds);

  assert.equal(
    suggestions.find((item) => item.isSelected)?.id,
    defaults[0].id,
    "AI completion should not change the selected default scenario"
  );

  const notifications = await listCompanyNotifications({
    companyProfileId: company.id,
  });
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].type, "SCENARIO_SUGGESTIONS_READY");
  assert.match(notifications[0].targetUrl, new RegExp(job.id));

  const linkedAttempts = await prisma.aiScenarioGenerationAttempt.findMany({
    where: { scenarioGenerationJobId: firstJob.id },
    orderBy: { attemptNumber: "asc" },
  });
  assert.equal(linkedAttempts.length, 3);
  assert.deepEqual(
    linkedAttempts.map((attempt) => attempt.attemptNumber),
    [1, 2, 3]
  );

  await processScenarioGenerationJob(firstJob.id, {
    generateAiDrafts: mockAiSequence(["success"]),
  });
  const notificationsAfterSecondRead = await listCompanyNotifications({
    companyProfileId: company.id,
  });
  assert.equal(
    notificationsAfterSecondRead.length,
    1,
    "The same READY job should not create duplicate notifications"
  );
}

async function assertManualRegenerateCreatesFreshJobAndLatestReadyWins() {
  const { company, job } = await createAnalysis(
    makeInput({ jobTitle: "Manual Regenerate Test" })
  );
  const firstJob = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.ok(firstJob);

  const firstReady = await processScenarioGenerationJob(firstJob.id, {
    now: new Date(Date.now() - 20_000),
    generateAiDrafts: mockAiSequence(["success"]),
  });
  assert.equal(firstReady.status, "READY");
  assert.equal(firstReady.resultScenarioIds.length, 3);
  await prisma.scenarioGenerationJob.update({
    where: { id: firstReady.id },
    data: { createdAt: new Date(Date.now() - 20_000) },
  });

  const manualJob = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
    source: "MANUAL",
    forceNew: true,
  });
  assert.ok(manualJob);
  assert.notEqual(manualJob.id, firstReady.id);
  assert.notEqual(manualJob.generationKey, firstReady.generationKey);
  assert.equal(manualJob.status, "QUEUED");
  assert.equal(manualJob.attemptCount, 0);

  const statusWhileManualPending = await getScenarioGenerationJobStatus({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(
    statusWhileManualPending?.id,
    manualJob.id,
    "A newer manual regeneration job should not be shadowed by an older READY job"
  );
  assert.equal(statusWhileManualPending?.status, "QUEUED");

  const secondReady = await processScenarioGenerationJob(manualJob.id, {
    now: new Date(),
    generateAiDrafts: mockAiSequence(["success"]),
  });
  assert.equal(secondReady.status, "READY");
  assert.equal(secondReady.resultScenarioIds.length, 3);
  assert.notDeepEqual(
    secondReady.resultScenarioIds,
    firstReady.resultScenarioIds,
    "Manual regeneration should persist a fresh AI scenario set"
  );

  const latestStatus = await getScenarioGenerationJobStatus({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(latestStatus?.id, secondReady.id);
  assert.deepEqual(latestStatus?.resultScenarioIds, secondReady.resultScenarioIds);
}

async function assertQuotaExhaustedKeepsExistingReadyAiDisplay() {
  const { company, job } = await createAnalysis(
    makeInput({ jobTitle: "Quota Ready Display Test" })
  );
  const queued = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.ok(queued);
  const ready = await processScenarioGenerationJob(queued.id, {
    generateAiDrafts: mockAiSequence(["success"]),
  });
  assert.equal(ready.status, "READY");

  await prisma.jobAnalysis.update({
    where: { id: job.id },
    data: { aiScenarioGenerationCount: 3 },
  });

  const blockedManualJob = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
    source: "MANUAL",
    forceNew: true,
  });
  assert.equal(blockedManualJob, null);

  const latestStatus = await getScenarioGenerationJobStatus({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.equal(latestStatus?.status, "READY");
  assert.deepEqual(latestStatus?.resultScenarioIds, ready.resultScenarioIds);

  const display = getScenarioSuggestionDisplayModel({
    generationJob: latestStatus,
    suggestions: await listScenarioSuggestions(job.id),
  });
  assert.equal(display.mode, "AI_READY");
  assert.equal(display.cardSourceLabel, "AI üretimi");
  assert.equal(display.suggestions.some((item) => item.source !== "AI"), false);
}

async function assertFallbackDoesNotConsumeQuota() {
  const { company, job } = await createAnalysis(makeInput({ jobTitle: "Fallback Test" }));
  const queued = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.ok(queued);
  const mock = mockAiSequence([
    "validation_failed",
    "validation_failed",
    "validation_failed",
  ]);
  const startedAt = new Date();
  await processScenarioGenerationJob(queued.id, {
    now: plusMs(startedAt, 1_000),
    generateAiDrafts: mock,
  });
  await processScenarioGenerationJob(queued.id, {
    now: plusMs(startedAt, 15_000),
    generateAiDrafts: mock,
  });
  const terminal = await processScenarioGenerationJob(queued.id, {
    now: plusMs(startedAt, 40_000),
    generateAiDrafts: mock,
  });
  assert.equal(terminal.status, "FALLBACK_READY");
  const usage = await getScenarioGenerationUsage(job.id);
  assert.equal(usage.used, 0);
  const suggestions = await listScenarioSuggestions(job.id);
  assert.equal(suggestions.filter((item) => item.source === "DEFAULT").length, 3);
  assert.equal(suggestions.filter((item) => item.source === "AI").length, 0);
}

async function assertPublishedPackageIsNotMutated() {
  const { company, job } = await createAnalysis(makeInput({ jobTitle: "Locked Test" }));
  const defaults = await ensureDefaultScenarioSuggestions(job.id);
  await prisma.scenarioSuggestion.update({
    where: { id: defaults[0].id },
    data: { isSelected: true, selectedAt: new Date() },
  });
  const prepared = await prepareReadyScenarioPackage(job.id);
  const queued = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.ok(queued);
  const ready = await processScenarioGenerationJob(queued.id, {
    generateAiDrafts: mockAiSequence(["success"]),
  });
  assert.equal(ready.status, "READY");
  const packageAfter = await prisma.scenarioPackage.findUniqueOrThrow({
    where: { jobAnalysisId: job.id },
  });
  assert.equal(packageAfter.sourceScenarioSuggestionId, prepared.sourceScenarioSuggestionId);
  const suggestions = await listScenarioSuggestions(job.id);
  assert.equal(suggestions.filter((item) => item.source === "AI").length, 0);
  const usage = await getScenarioGenerationUsage(job.id);
  assert.equal(
    usage.used,
    0,
    "Package-locked AI completion should not consume quota when no new suggestion set is persisted"
  );
}

async function assertOldQueuedJobStillStartsProviderAttempt() {
  const { company, job } = await createAnalysis(
    makeInput({ jobTitle: "Old Queued Test" })
  );
  const queued = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.ok(queued);
  await prisma.scenarioGenerationJob.update({
    where: { id: queued.id },
    data: { createdAt: new Date(Date.now() - 10 * 60_000) },
  });

  const mock = countedMockAiSequence(["success"]);
  const result = await processScenarioGenerationJob(queued.id, {
    generateAiDrafts: mock.generate,
  });
  assert.equal(mock.calls, 1);
  assert.equal(result.status, "READY");
  assert.equal(result.attemptCount, 1);
  assert.notEqual(result.lastFailureCode, "ATTEMPT_LIMIT_REACHED");
}

async function assertLegacyAttemptsDoNotConsumeNewJobAttempts() {
  const { company, job } = await createAnalysis(
    makeInput({ jobTitle: "Legacy Attempts Test" })
  );
  await createLegacyAttempt(job.id, 1);
  await createLegacyAttempt(job.id, 2);
  await createLegacyAttempt(job.id, 3);

  const queued = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.ok(queued);
  assert.equal(queued.attemptCount, 0);

  const mock = countedMockAiSequence(["success"]);
  const result = await processScenarioGenerationJob(queued.id, {
    generateAiDrafts: mock.generate,
  });
  assert.equal(mock.calls, 1);
  assert.equal(result.status, "READY");
  assert.equal(result.attemptCount, 1);

  const linkedAttempts = await prisma.aiScenarioGenerationAttempt.count({
    where: { scenarioGenerationJobId: queued.id },
  });
  assert.equal(linkedAttempts, 1);
}

async function assertQuotaUnavailableIsPreflightNotAttemptLimit() {
  const { company, job } = await createAnalysis(
    makeInput({ jobTitle: "Quota Test" })
  );
  await prisma.jobAnalysis.update({
    where: { id: job.id },
    data: { aiScenarioGenerationCount: 3 },
  });
  const queued = await createManualGenerationJob({
    companyId: company.id,
    jobAnalysisId: job.id,
  });
  const mock = countedMockAiSequence(["success"]);
  const result = await processScenarioGenerationJob(queued.id, {
    generateAiDrafts: mock.generate,
  });
  assert.equal(mock.calls, 0);
  assert.equal(result.status, "FAILED");
  assert.equal(result.attemptCount, 0);
  assert.equal(result.lastFailureCode, "QUOTA_NOT_AVAILABLE");
  assert.notEqual(result.lastFailureCode, "ATTEMPT_LIMIT_REACHED");
  const linkedAttempts = await prisma.aiScenarioGenerationAttempt.count({
    where: { scenarioGenerationJobId: queued.id },
  });
  assert.equal(linkedAttempts, 0);
}

async function assertWorkerDueQueryRetryAndStaleRecovery() {
  const { company, job } = await createAnalysis(
    makeInput({ jobTitle: "Worker Due Test" })
  );
  const queued = await enqueueScenarioGenerationJob({
    jobAnalysisId: job.id,
    companyProfileId: company.id,
  });
  assert.ok(queued);
  const now = new Date();
  const firstMock = mockAiSequence(["validation_failed", "success"]);
  const firstRun = await processDueScenarioGenerationJobs({
    now,
    generateAiDrafts: firstMock,
  });
  assert.equal(firstRun.processed, 1);
  assert.ok(firstRun.queuedDue >= 1);
  assert.equal(firstRun.results[0].previousStatus, "QUEUED");
  assert.equal(firstRun.results[0].status, "RETRY_WAIT");
  assert.equal(firstRun.results[0].attemptCount, 1);

  const notDueRun = await processDueScenarioGenerationJobs({
    now: plusMs(now, 1_000),
    generateAiDrafts: firstMock,
  });
  assert.equal(notDueRun.processed, 0);
  assert.equal(notDueRun.message, "No due scenario generation jobs");

  const retryJob = await prisma.scenarioGenerationJob.findUniqueOrThrow({
    where: { id: queued.id },
  });
  assert.ok(retryJob.nextAttemptAt);
  const secondRun = await processDueScenarioGenerationJobs({
    now: plusMs(retryJob.nextAttemptAt, 1_000),
    generateAiDrafts: firstMock,
  });
  assert.equal(secondRun.processed, 1);
  assert.equal(secondRun.results[0].previousStatus, "RETRY_WAIT");
  assert.equal(secondRun.results[0].status, "READY");
  assert.equal(secondRun.results[0].attemptCount, 2);

  const staleJob = await createManualGenerationJob({
    companyId: company.id,
    jobAnalysisId: job.id,
    overrides: {
      status: "GENERATING",
      attemptCount: 1,
      startedAt: new Date(Date.now() - 10 * 60_000),
      updatedAt: new Date(Date.now() - 10 * 60_000),
      nextAttemptAt: null,
    },
  });
  const staleRun = await processDueScenarioGenerationJobs({
    now: new Date(),
    generateAiDrafts: mockAiSequence(["success"]),
  });
  assert.equal(staleRun.recoveredStale, 1);
  const recovered = await prisma.scenarioGenerationJob.findUniqueOrThrow({
    where: { id: staleJob.id },
  });
  assert.equal(recovered.status, "RETRY_WAIT");
}

function assertScenarioDisplayModelInvariants() {
  const suggestions = [
    { id: "default-fast", source: "DEFAULT" },
    { id: "default-balanced", source: "DEFAULT" },
    { id: "ai-fast", source: "AI" },
    { id: "ai-balanced", source: "AI" },
  ];

  const ready = getScenarioSuggestionDisplayModel({
    generationJob: {
      status: "READY",
      resultScenarioIds: ["ai-fast", "ai-balanced"],
    },
    suggestions,
  });
  assert.equal(ready.mode, "AI_READY");
  assert.equal(ready.title, "Role özel AI önerileri");
  assert.equal(ready.cardSourceLabel, "AI üretimi");
  assert.deepEqual(
    ready.suggestions.map((item) => item.id),
    ["ai-fast", "ai-balanced"]
  );
  assert.equal(
    ready.suggestions.some((item) => item.source !== "AI"),
    false,
    "READY + result ids should not expose default suggestions"
  );

  for (const status of ["QUEUED", "GENERATING", "RETRY_WAIT"]) {
    const pending = getScenarioSuggestionDisplayModel({
      generationJob: { status, resultScenarioIds: [] },
      suggestions,
    });
    assert.equal(pending.mode, "AI_PENDING");
    assert.equal(pending.title, "Hazır öneriler");
    assert.equal(pending.cardSourceLabel, "Varsayılan motor");
    assert.equal(pending.suggestions.some((item) => item.source === "AI"), false);
  }

  for (const status of ["FALLBACK_READY", "FAILED"]) {
    const fallback = getScenarioSuggestionDisplayModel({
      generationJob: { status, resultScenarioIds: ["ai-fast"] },
      suggestions,
    });
    assert.equal(fallback.mode, "DEFAULT_ONLY");
    assert.equal(fallback.cardSourceLabel, "Varsayılan motor");
    assert.equal(fallback.suggestions.some((item) => item.source === "AI"), false);
  }

  const readyWithoutResults = getScenarioSuggestionDisplayModel({
    generationJob: { status: "READY", resultScenarioIds: [] },
    suggestions,
  });
  assert.equal(readyWithoutResults.mode, "DEFAULT_ONLY");
  assert.equal(readyWithoutResults.cardSourceLabel, "Varsayılan motor");

  const pending = getScenarioSuggestionDisplayModel({
    generationJob: { status: "GENERATING", resultScenarioIds: [] },
    suggestions,
  });
  const transitioned = getScenarioSuggestionDisplayModel({
    generationJob: { status: "READY", resultScenarioIds: ["ai-fast"] },
    suggestions,
  });
  assert.equal(pending.suggestions.some((item) => item.source === "AI"), false);
  assert.deepEqual(
    transitioned.suggestions.map((item) => item.id),
    ["ai-fast"],
    "Polling transition to READY should unmount default suggestions"
  );
}

function assertUiSourceAndLocalWorkerGuards() {
  const scenarioSelectionSource = readFileSync(
    "components/company/job-analysis/scenario-suggestions-section.tsx",
    "utf8"
  );
  const pageSource = readFileSync("app/company/job-analysis/[id]/page.tsx", "utf8");
  const routeSource = readFileSync("app/api/scenario-suggestions/route.ts", "utf8");
  assert.ok(
    pageSource.includes("getScenarioGenerationJobStatus"),
    "Initial server page load should query the latest usable scenario generation job"
  );
  assert.ok(
    pageSource.includes("initialGenerationJob={generationJob}"),
    "Initial server page load should pass READY job state to the client component"
  );
  assert.ok(
    scenarioSelectionSource.includes("initialGenerationJob"),
    "Client component should hydrate from server-provided generation job state"
  );
  assert.ok(
    scenarioSelectionSource.includes("getScenarioSuggestionDisplayModel"),
    "Scenario selection should use the canonical display model"
  );
  assert.ok(
    scenarioSelectionSource.includes("displayModel.suggestions"),
    "Scenario selection should render only the canonical suggestion list"
  );
  assert.ok(
    routeSource.includes("getScenarioGenerationJobStatus"),
    "Regeneration API should return the canonical latest job instead of clearing READY state"
  );
  assert.ok(
    !scenarioSelectionSource.includes("defaultSuggestions.map"),
    "READY jobs should not leave a default suggestions mapper in the main flow"
  );

  const workerSource = readFileSync("scripts/scenario-worker-dev.ts", "utf8");
  assert.ok(workerSource.includes('from "@next/env"'));
  assert.ok(workerSource.includes("loadEnvConfig(process.cwd())"));
  assert.ok(workerSource.includes("hasAiScenarioKey"));
  assert.ok(workerSource.includes("hasOpenAiKey"));
  assert.ok(workerSource.includes("refuses to run in production"));
  assert.ok(workerSource.includes("running || stopped"));
  const devFullSource = readFileSync("scripts/dev-full.ts", "utf8");
  assert.ok(devFullSource.includes("loadEnvConfig(process.cwd())"));
  const packageSource = readFileSync("package.json", "utf8");
  assert.ok(packageSource.includes("dev:full"));
  assert.ok(packageSource.includes("scenario-worker:dev"));

  const envSource = readFileSync("lib/ai-scenario-generation/env.ts", "utf8");
  const jobSource = readFileSync("lib/scenario-generation-jobs.ts", "utf8");
  assert.ok(envSource.includes("AI_SCENARIO_API_KEY"));
  assert.ok(envSource.includes("OPENAI_API_KEY"));
  assert.ok(
    jobSource.includes("Set AI_SCENARIO_API_KEY or OPENAI_API_KEY"),
    "Worker preflight missing-key summary should mention both safe env names"
  );
}

async function cleanup() {
  await prisma.companyNotification.deleteMany({
    where: { companyProfileId: { in: created.companies } },
  });
  await prisma.scenarioGenerationJob.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.aiScenarioGenerationAttempt.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.scenarioPackage.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.scenarioSuggestion.deleteMany({
    where: { jobAnalysisId: { in: created.analyses } },
  });
  await prisma.jobAnalysis.deleteMany({
    where: { id: { in: created.analyses } },
  });
  await prisma.companyProfile.deleteMany({
    where: { id: { in: created.companies } },
  });
}

async function run() {
  try {
    await assertRetrySuccessQuotaAndNotification();
    await assertManualRegenerateCreatesFreshJobAndLatestReadyWins();
    await assertQuotaExhaustedKeepsExistingReadyAiDisplay();
    await assertFallbackDoesNotConsumeQuota();
    await assertPublishedPackageIsNotMutated();
    await assertOldQueuedJobStillStartsProviderAttempt();
    await assertLegacyAttemptsDoNotConsumeNewJobAttempts();
    await assertQuotaUnavailableIsPreflightNotAttemptLimit();
    await assertWorkerDueQueryRetryAndStaleRecovery();
    assertScenarioDisplayModelInvariants();
    assertUiSourceAndLocalWorkerGuards();
    console.log("scenario-generation-background-job tests passed");
  } finally {
    await cleanup();
    await prisma.$disconnect();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
