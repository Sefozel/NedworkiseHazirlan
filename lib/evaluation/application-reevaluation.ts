import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getCandidateById } from "@/lib/candidates-db";
import { runFreshDraftEvaluation } from "@/lib/evaluation/run-draft-evaluation";
import {
  isEvaluatorExecutionBoundaryError,
  EVALUATOR_REQUIRED_ACTION,
} from "@/lib/evaluator-execution-boundary";
import type { CandidateApplication, Evaluation } from "@/types";

export type ApplicationReevaluationRisk =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "INFO"
  | "UNKNOWN";

export type CompatibilityWarning = {
  code:
    | "MODULE_ADDED_AFTER_APPLICATION"
    | "MODULE_REQUIRED_BUT_CANDIDATE_HAS_NO_ANSWERS"
    | "LEGACY_APPLICATION_FORMAT_MISMATCH"
    | "SCENARIO_PACKAGE_MISMATCH"
    | "RUBRIC_VERSION_CHANGED"
    | "COMPONENT_DATA_MISSING"
    | "EVALUATOR_CONTRACT_UNAVAILABLE"
    | "MODULE_WEIGHT_CHANGED"
    | "ANSWER_QUALITY_GATE_CHANGED";
  severity: "LOW" | "MEDIUM" | "HIGH";
  message: string;
  evidence: Record<string, unknown>;
  recommendedAction:
    | "safe_to_update"
    | "review_before_update"
    | "do_not_update_without_review";
};

type StoredEvaluationSnapshot = {
  overallFit: number | null;
  segment: string | null;
  evidenceConfidence: string | null;
  technicalScenario: number | null;
  evaluationSource: string | null;
  evaluationConfigVersion: string | null;
  updatedAt: string | null;
  createdAt: string | null;
  motivationScore: number | null;
  motivationContribution: number | null;
  githubScore: number | null;
  githubContribution: number | null;
  englishFitScore: number | null;
  englishContribution: number | null;
  skillConsistencyScore: number | null;
  skillConsistencyContribution: number | null;
  candidateSkillMatchContribution: number | null;
  workStyleScore: number | null;
  workStyleContribution: number | null;
  ownershipScore: number | null;
  ownershipContribution: number | null;
  weightedTotal: number | null;
  weightedRawTotal: number | null;
  baseTotalBeforeBoost: number | null;
  caps: string[];
  strongSignalsCount: number;
  weakSignalsCount: number;
  missingSignalsCount: number;
};

type FreshEvaluationSnapshot = StoredEvaluationSnapshot & {
  generatedAt: string | null;
};

export type ApplicationDrift = {
  applicationId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string | null;
  companyId: string | null;
  companyName: string | null;
  jobId: string | null;
  jobTitle: string | null;
  roleFamily: string | null;
  seniority: string | null;
  scenarioPackageId: string | null;
  storedEvaluationId: string | null;
  storedEvaluationConfigVersion: string | null;
  storedEvaluationSource: string | null;
  storedEvaluationUpdatedAt: string | null;
  freshEvaluationConfigVersion: string | null;
  freshEvaluationSource: "fresh_dry_run";
  dryRunGeneratedAt: string;
  stored: StoredEvaluationSnapshot | null;
  fresh: FreshEvaluationSnapshot | null;
  delta: Record<string, number | boolean | string[] | null>;
  risk: ApplicationReevaluationRisk;
  changeType: string;
  likelyReason: string;
  compatibilityWarnings: CompatibilityWarning[];
  hasCompatibilityWarnings: boolean;
  highestCompatibilitySeverity: "LOW" | "MEDIUM" | "HIGH" | null;
  recommendedAction:
    | "safe_to_update"
    | "review_before_update"
    | "do_not_update_without_review"
    | "skipped";
  needsReview: boolean;
  freshEvaluation?: Evaluation;
  freshDebugJson?: Record<string, unknown>;
  previousEvaluationSnapshot?: Record<string, unknown> | null;
};

export type ApplicationReevaluationSummary = {
  runId: string;
  relatedNedaRegressionRunId: string | null;
  generatedAt: string;
  totalApplicationsFound: number;
  totalApplicationsChecked: number;
  applicationsChecked: number;
  archivedApplicationsSkipped: number;
  excludedApplicationsSkipped: number;
  testApplicationsSkipped: number;
  applicationsWithStoredEvaluation: number;
  applicationsWithoutStoredEvaluation: number;
  changedApplications: number;
  unchangedApplications: number;
  segmentChanges: number;
  evidenceConfidenceChanges: number;
  maxOverallIncrease: number | null;
  maxOverallDecrease: number | null;
  maxAbsoluteOverallDelta: number | null;
  highRiskChanges: number;
  mediumRiskChanges: number;
  lowRiskChanges: number;
  infoItems: number;
  applicationsWithCompatibilityWarnings: number;
  highCompatibilityWarnings: number;
  mediumCompatibilityWarnings: number;
  moduleMismatchWarnings: number;
  legacyFormatWarnings: number;
  componentDataMissingWarnings: number;
  riskLevel: ApplicationReevaluationRisk;
  notableChanges: Array<{
    applicationId: string;
    candidateName: string;
    companyName: string | null;
    jobTitle: string | null;
    risk: ApplicationReevaluationRisk;
    summary: string;
    likelyReason: string;
  }>;
};

export type ApplicationReevaluationRun = {
  dryRunId: string;
  relatedNedaRegressionRunId: string | null;
  generatedAt: string;
  applicationReevaluationSummary: ApplicationReevaluationSummary;
  applicationDrifts: ApplicationDrift[];
  applicationReevaluationMarkdownSummary: string;
  applicationReevaluationChatGptCopySummary: {
    markdownSummary: string;
    compactJson: {
      applicationReevaluationSummary: ApplicationReevaluationSummary;
      applicationDrifts: Array<Record<string, unknown>>;
    };
  };
};

const applicationRunsDir = path.join(
  process.cwd(),
  "tests/evaluation/application-runs"
);

const dryRunFilePattern =
  /^application-reevaluation-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/;

export async function createApplicationReevaluationDryRun({
  relatedRegressionRunId,
  limit,
}: {
  relatedRegressionRunId?: string | null;
  limit?: number;
}) {
  const generatedAt = new Date().toISOString();
  const dryRunId = `application-reevaluation-${formatRunId(generatedAt)}`;
  const rows = await prisma.candidateApplication.findMany({
    where: { evaluation: { isNot: null } },
    orderBy: { updatedAt: "desc" },
    take: typeof limit === "number" && limit > 0 ? limit : undefined,
    include: {
      evaluation: {
        include: {
          skillAreaScores: {
            include: { skillArea: true },
          },
        },
      },
    },
  });
  const skippedCounts = {
    archivedApplicationsSkipped: rows.filter(
      (row) => row.archivedAt || row.status === "ARCHIVED" || row.status === "DELETED"
    ).length,
    excludedApplicationsSkipped: rows.filter(
      (row) => row.excludedFromReevaluation
    ).length,
    testApplicationsSkipped: rows.filter((row) => row.isTestApplication).length,
  };
  const eligibleRows = rows.filter(shouldIncludeApplicationInDryRun);
  const jobMap = await loadJobMetadata(eligibleRows.map((row) => row.jobAnalysisId));
  const applicationDrifts: ApplicationDrift[] = [];

  for (const row of eligibleRows) {
    const candidate = await getCandidateById(row.id);
    if (!candidate || !row.evaluation) {
      applicationDrifts.push(
        buildSkippedDrift(row.id, row.fullName, generatedAt, relatedRegressionRunId)
      );
      continue;
    }

    let fresh;
    try {
      fresh = runFreshDraftEvaluation(candidate, {
        testMode: true,
        forceFresh: true,
        ignoreStoredEvaluation: true,
        persist: false,
        skipExternalAI: true,
      });
    } catch (error) {
      if (!isEvaluatorExecutionBoundaryError(error)) throw error;
      const skipped = buildSkippedDrift(
        row.id,
        row.fullName,
        generatedAt,
        relatedRegressionRunId
      );
      skipped.scenarioPackageId = row.scenarioPackageId;
      skipped.likelyReason =
        "Generic draft scoring was blocked because a section-scoped evaluator contract was unavailable.";
      skipped.compatibilityWarnings = [
        {
          code: "EVALUATOR_CONTRACT_UNAVAILABLE",
          severity: "HIGH",
          message:
            "Bu başvuru soru-bazlı evaluator sözleşmesi olmadan otomatik olarak yeniden puanlanamaz.",
          evidence: {
            evaluatorCode: error.code,
            requiredAction: EVALUATOR_REQUIRED_ACTION,
          },
          recommendedAction: "do_not_update_without_review",
        },
      ];
      skipped.highestCompatibilitySeverity = "HIGH";
      skipped.recommendedAction = "do_not_update_without_review";
      skipped.needsReview = true;
      applicationDrifts.push(skipped);
      continue;
    }
    const job = row.jobAnalysisId ? jobMap.get(row.jobAnalysisId) : undefined;
    const storedDebug = parseJsonObject(row.evaluation.rubricDebugJson);
    const stored = snapshotStoredEvaluation(row.evaluation, storedDebug);
    const freshSnapshot = snapshotFreshEvaluation(
      fresh.evaluation,
      fresh.debugJson as Record<string, unknown>,
      generatedAt
    );
    const delta = buildApplicationDelta(stored, freshSnapshot);
    const compatibilityWarnings = buildCompatibilityWarnings({
      candidate,
      row,
      stored,
      fresh: freshSnapshot,
      delta,
      storedDebug,
      freshDebug: fresh.debugJson as Record<string, unknown>,
    });
    const risk = applyCompatibilityRisk(
      classifyApplicationRisk(stored, freshSnapshot, delta),
      compatibilityWarnings,
      delta
    );
    const likelyReason = buildApplicationLikelyReason(stored, freshSnapshot, delta);
    const highestCompatibilitySeverity =
      highestWarningSeverity(compatibilityWarnings);

    applicationDrifts.push({
      applicationId: row.id,
      candidateId: row.id,
      candidateName: row.fullName,
      candidateEmail: row.email ?? null,
      companyId: row.companyProfileId ?? job?.companyId ?? null,
      companyName:
        job?.companyName ??
        candidate.scenarioPackage?.jobAnalysis?.companyName ??
        null,
      jobId: row.jobAnalysisId,
      jobTitle:
        job?.jobTitle ?? candidate.scenarioPackage?.jobAnalysis?.jobTitle ?? null,
      roleFamily:
        job?.roleFamily ??
        candidate.scenarioPackage?.jobAnalysis?.roleFamily ??
        null,
      seniority:
        job?.seniority ?? candidate.scenarioPackage?.jobAnalysis?.seniority ?? null,
      scenarioPackageId: row.scenarioPackageId,
      storedEvaluationId: row.evaluation.id,
      storedEvaluationConfigVersion: row.evaluation.evaluationConfigVersion,
      storedEvaluationSource: row.evaluation.evaluationSource,
      storedEvaluationUpdatedAt: row.evaluation.updatedAt.toISOString(),
      freshEvaluationConfigVersion: fresh.evaluation.evaluationConfigVersion ?? null,
      freshEvaluationSource: "fresh_dry_run",
      dryRunGeneratedAt: generatedAt,
      stored,
      fresh: freshSnapshot,
      delta,
      risk,
      changeType: classifyChangeType(delta, risk),
      likelyReason,
      compatibilityWarnings,
      hasCompatibilityWarnings: compatibilityWarnings.length > 0,
      highestCompatibilitySeverity,
      recommendedAction: recommendedActionForRiskAndWarnings(
        risk,
        compatibilityWarnings,
        delta
      ),
      needsReview:
        risk === "MEDIUM" ||
        risk === "HIGH" ||
        compatibilityWarnings.some((warning) => warning.severity !== "LOW"),
      freshEvaluation: fresh.evaluation,
      freshDebugJson: fresh.debugJson as Record<string, unknown>,
      previousEvaluationSnapshot: serializeStoredEvaluation(row.evaluation),
    });
  }

  const summary = summarizeApplicationDrifts({
    dryRunId,
    relatedRegressionRunId: relatedRegressionRunId ?? null,
    generatedAt,
    applicationDrifts,
    totalApplicationsFound: rows.length,
    skippedCounts,
  });
  const markdownSummary = buildApplicationMarkdownSummary(summary, applicationDrifts);
  const run: ApplicationReevaluationRun = {
    dryRunId,
    relatedNedaRegressionRunId: relatedRegressionRunId ?? null,
    generatedAt,
    applicationReevaluationSummary: summary,
    applicationDrifts,
    applicationReevaluationMarkdownSummary: markdownSummary,
    applicationReevaluationChatGptCopySummary: {
      markdownSummary,
      compactJson: {
        applicationReevaluationSummary: summary,
        applicationDrifts: applicationDrifts
          .filter(shouldIncludeApplicationInCopy)
          .map(toCompactApplicationDrift),
      },
    },
  };

  fs.mkdirSync(applicationRunsDir, { recursive: true });
  fs.writeFileSync(
    path.join(applicationRunsDir, `${dryRunId}.json`),
    `${JSON.stringify(run, null, 2)}\n`
  );
  return run;
}

export function readApplicationReevaluationRun(dryRunId: string) {
  if (!/^application-reevaluation-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}$/.test(dryRunId)) {
    throw new Error("Invalid application re-evaluation dryRunId.");
  }
  const filePath = path.join(applicationRunsDir, `${dryRunId}.json`);
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as ApplicationReevaluationRun;
}

export async function listApplicationReevaluationRuns(limit = 20) {
  if (!fs.existsSync(applicationRunsDir)) return [];
  return fs
    .readdirSync(applicationRunsDir)
    .filter((file) => dryRunFilePattern.test(file))
    .map((file) => {
      try {
        const raw = fs.readFileSync(path.join(applicationRunsDir, file), "utf8");
        return {
          file,
          json: JSON.parse(raw) as ApplicationReevaluationRun,
          raw,
        };
      } catch {
        return null;
      }
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) =>
      String(b.json.generatedAt ?? "").localeCompare(String(a.json.generatedAt ?? ""))
    )
    .slice(0, limit);
}

export async function applyApplicationReevaluation({
  dryRunId,
  applicationIds,
  confirmHighRisk = false,
}: {
  dryRunId: string;
  applicationIds: string[];
  confirmHighRisk?: boolean;
}) {
  const dryRun = readApplicationReevaluationRun(dryRunId);
  const selectedIds = Array.from(new Set(applicationIds.filter(Boolean)));
  const requestedItems = dryRun.applicationDrifts.filter(
    (item) =>
      selectedIds.includes(item.applicationId) &&
      item.freshEvaluation &&
      item.freshDebugJson
  );
  const blockedItems = requestedItems.filter(
    (item) =>
      item.recommendedAction === "do_not_update_without_review" &&
      !confirmHighRisk
  );
  const items = requestedItems.filter(
    (item) => !blockedItems.some((blocked) => blocked.applicationId === item.applicationId)
  );
  const appliedAt = new Date().toISOString();
  const applyId = `application-reevaluation-apply-${formatRunId(appliedAt)}`;
  const audit = {
    applyId,
    dryRunId,
    appliedAt,
    requestedApplicationIds: selectedIds,
    status: "planned",
    blockedHighRisk: blockedItems.map((item) => ({
      applicationId: item.applicationId,
      candidateName: item.candidateName,
      risk: item.risk,
      recommendedAction: item.recommendedAction,
      compatibilityWarnings: item.compatibilityWarnings,
      reason: "High-risk or compatibility-warning item requires explicit confirmation.",
    })),
    blockedWarning: blockedItems.filter((item) => item.hasCompatibilityWarnings)
      .length,
    planned: items.map((item) => ({
      applicationId: item.applicationId,
      candidateName: item.candidateName,
      previousEvaluationSnapshot: item.previousEvaluationSnapshot,
      freshOverall: item.fresh?.overallFit,
      freshSegment: item.fresh?.segment,
      risk: item.risk,
    })),
    updated: [] as Array<Record<string, unknown>>,
    skipped: [] as Array<Record<string, unknown>>,
    failed: [] as Array<Record<string, unknown>>,
  };
  fs.mkdirSync(applicationRunsDir, { recursive: true });
  const auditPath = path.join(applicationRunsDir, `${applyId}.json`);
  fs.writeFileSync(auditPath, `${JSON.stringify(audit, null, 2)}\n`);

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      const candidate = await tx.candidateApplication.findUnique({
        where: { id: item.applicationId },
        select: { id: true, roleId: true, evaluation: true },
      });
      if (!candidate || !candidate.evaluation) {
        audit.skipped.push({
          applicationId: item.applicationId,
          reason: "Candidate or stored evaluation not found.",
        });
        continue;
      }

      const evaluationData = buildEvaluationDataForDb({
        evaluation: item.freshEvaluation!,
        debugJson: item.freshDebugJson!,
        auditReference: {
          applyId,
          dryRunId,
          appliedAt,
          previousEvaluationSnapshot: item.previousEvaluationSnapshot,
        },
      });
      const evaluation = await tx.evaluation.upsert({
        where: { candidateId: candidate.id },
        create: {
          candidateId: candidate.id,
          ...evaluationData,
        },
        update: evaluationData,
      });
      const skillAreas = await tx.skillArea.findMany({
        where: { roleId: candidate.roleId },
      });
      const skillAreaIdsByKey = new Map(
        skillAreas.map((area) => [area.key, area.id])
      );
      await tx.skillAreaScore.deleteMany({
        where: { evaluationId: evaluation.id },
      });
      for (const [key, detail] of Object.entries(
        item.freshEvaluation!.skillAreaScores ?? {}
      )) {
        const skillAreaId = skillAreaIdsByKey.get(key);
        const normalized = normalizeSkillAreaScoreForDb(detail);
        if (!skillAreaId || !normalized) continue;
        await tx.skillAreaScore.create({
          data: {
            evaluationId: evaluation.id,
            skillAreaId,
            ...normalized,
          },
        });
      }
      await tx.candidateApplication.update({
        where: { id: candidate.id },
        data: { status: "evaluated" },
      });
      audit.updated.push({
        applicationId: item.applicationId,
        candidateName: item.candidateName,
        storedOverall: item.stored?.overallFit,
        freshOverall: item.fresh?.overallFit,
        storedSegment: item.stored?.segment,
        freshSegment: item.fresh?.segment,
        risk: item.risk,
      });
    }
  });

  for (const id of selectedIds) {
    if (!items.some((item) => item.applicationId === id)) {
      audit.skipped.push({
        applicationId: id,
        reason: "Dry-run item has no fresh evaluation payload.",
      });
    }
  }

  audit.status = "applied";
  fs.writeFileSync(auditPath, `${JSON.stringify(audit, null, 2)}\n`);

  return {
    ok: true,
    applyId,
    auditPath,
    updated: audit.updated.length,
    skipped: audit.skipped.length,
    blockedHighRisk: audit.blockedHighRisk.length,
    blockedWarning: audit.blockedWarning,
    failed: audit.failed,
  };
}

export function compareApplicationSnapshotsForTest(
  stored: StoredEvaluationSnapshot,
  fresh: FreshEvaluationSnapshot,
  context: {
    candidate?: Partial<CandidateApplication>;
    row?: Record<string, unknown>;
    storedDebug?: Record<string, unknown> | null;
    freshDebug?: Record<string, unknown> | null;
  } = {}
) {
  const delta = buildApplicationDelta(stored, fresh);
  const compatibilityWarnings = buildCompatibilityWarnings({
    candidate: context.candidate as CandidateApplication | undefined,
    row: context.row ?? {},
    stored,
    fresh,
    delta,
    storedDebug: context.storedDebug ?? null,
    freshDebug: context.freshDebug ?? {},
  });
  const risk = applyCompatibilityRisk(
    classifyApplicationRisk(stored, fresh, delta),
    compatibilityWarnings,
    delta
  );
  return {
    delta,
    risk,
    likelyReason: buildApplicationLikelyReason(stored, fresh, delta),
    compatibilityWarnings,
    recommendedAction: recommendedActionForRiskAndWarnings(
      risk,
      compatibilityWarnings,
      delta
    ),
    changeType: classifyChangeType(delta, risk),
  };
}

async function loadJobMetadata(jobAnalysisIds: Array<string | null>) {
  const ids = Array.from(
    new Set(jobAnalysisIds.filter((id): id is string => Boolean(id)))
  );
  if (!ids.length) return new Map<string, any>();
  const rows = await prisma.jobAnalysis.findMany({
    where: { id: { in: ids } },
    include: { companyProfile: true },
  });
  return new Map(
    rows.map((row) => [
      row.id,
      {
        jobTitle: row.jobTitle,
        roleFamily: row.roleFamily,
        seniority: row.seniority,
        companyId: row.companyProfileId,
        companyName: row.companyProfile.companyName,
      },
    ])
  );
}

export function shouldIncludeApplicationInDryRun(row: {
  archivedAt?: Date | string | null;
  status?: string | null;
  excludedFromReevaluation?: boolean | null;
  isTestApplication?: boolean | null;
}) {
  if (row.archivedAt) return false;
  if (row.excludedFromReevaluation) return false;
  if (row.isTestApplication) return false;
  if (row.status === "ARCHIVED" || row.status === "DELETED") return false;
  return true;
}

function snapshotStoredEvaluation(
  evaluation: any,
  debug: Record<string, unknown> | null
): StoredEvaluationSnapshot {
  const weighted = readObject(debug, "weightedCalculation");
  const scoreBreakdown = readObject(debug, "scoreBreakdown");
  const englishEvaluation = parseJsonObject(evaluation.englishEvaluationJson);
  return {
    overallFit: numberOrNull(evaluation.overallFit),
    segment: stringOrNull(evaluation.segment),
    evidenceConfidence: stringOrNull(evaluation.evidenceConfidence),
    technicalScenario: numberOrNull(
      evaluation.technicalScenarioScore ??
        readPath(scoreBreakdown, "technicalScenario.score")
    ),
    evaluationSource: stringOrNull(evaluation.evaluationSource),
    evaluationConfigVersion: stringOrNull(evaluation.evaluationConfigVersion),
    updatedAt: evaluation.updatedAt?.toISOString?.() ?? null,
    createdAt: evaluation.createdAt?.toISOString?.() ?? null,
    motivationScore: numberOrNull(
      evaluation.motivationScore ?? readPath(scoreBreakdown, "motivation.score")
    ),
    motivationContribution: numberOrNull(
      readPath(weighted, "motivation.contribution")
    ),
    githubScore: numberOrNull(
      evaluation.githubEvidenceScore ??
        readPath(scoreBreakdown, "githubEvidence.score")
    ),
    githubContribution: numberOrNull(
      readPath(weighted, "githubEvidence.contribution")
    ),
    englishFitScore: numberOrNull(
      readPath(scoreBreakdown, "englishFit.score") ??
        readPath(englishEvaluation, "score")
    ),
    englishContribution: numberOrNull(
      readPath(weighted, "englishFit.contribution") ??
        readPath(englishEvaluation, "weightedContribution")
    ),
    skillConsistencyScore: numberOrNull(
      evaluation.skillConsistencyScore ??
        readPath(scoreBreakdown, "skillConsistency.score")
    ),
    skillConsistencyContribution: numberOrNull(
      readPath(weighted, "skillConsistency.contribution")
    ),
    candidateSkillMatchContribution: numberOrNull(
      readPath(weighted, "candidateSkillMatch.contribution") ??
        readPath(weighted, "candidateSkillMatchBoost")
    ),
    workStyleScore: numberOrNull(
      evaluation.workStyleScore ?? readPath(scoreBreakdown, "workStyle.score")
    ),
    workStyleContribution: numberOrNull(
      readPath(weighted, "workStyle.contribution")
    ),
    ownershipScore: numberOrNull(
      evaluation.ownershipScore ?? readPath(scoreBreakdown, "ownership.score")
    ),
    ownershipContribution: numberOrNull(
      readPath(weighted, "ownership.contribution")
    ),
    weightedTotal: numberOrNull(readPath(weighted, "total")),
    weightedRawTotal: numberOrNull(readPath(weighted, "rawTotal")),
    baseTotalBeforeBoost: numberOrNull(readPath(weighted, "baseTotalBeforeBoost")),
    caps: collectCaps(debug ?? {}),
    strongSignalsCount: countStrongSignals(debug ?? {}),
    weakSignalsCount: countWeakSignals(debug ?? {}),
    missingSignalsCount: countArray(readPath(debug, "detectedSignals.missingSignals")),
  };
}

function snapshotFreshEvaluation(
  evaluation: Evaluation,
  debug: Record<string, unknown>,
  generatedAt: string
): FreshEvaluationSnapshot {
  const weighted = readObject(debug, "weightedCalculation");
  const scoreBreakdown = readObject(debug, "scoreBreakdown");
  const base = snapshotStoredEvaluation(
    {
      overallFit: evaluation.overallFit,
      segment: evaluation.segment,
      evidenceConfidence: evaluation.evidenceConfidence,
      technicalScenarioScore: evaluation.scoreBreakdown?.technicalScenarioScore,
      skillConsistencyScore: evaluation.scoreBreakdown?.skillConsistencyScore,
      githubEvidenceScore: evaluation.scoreBreakdown?.githubEvidenceScore,
      motivationScore: evaluation.scoreBreakdown?.motivationScore,
      workStyleScore: evaluation.scoreBreakdown?.workStyleScore,
      ownershipScore: evaluation.scoreBreakdown?.ownershipScore,
      evaluationSource: "fresh_dry_run",
      evaluationConfigVersion: evaluation.evaluationConfigVersion,
      updatedAt: null,
      createdAt: null,
      englishEvaluationJson: evaluation.englishEvaluation
        ? JSON.stringify(evaluation.englishEvaluation)
        : null,
    },
    debug
  );
  return {
    ...base,
    evaluationSource: "fresh_dry_run",
    weightedTotal: numberOrNull(readPath(weighted, "total")) ?? base.weightedTotal,
    weightedRawTotal:
      numberOrNull(readPath(weighted, "rawTotal")) ?? base.weightedRawTotal,
    baseTotalBeforeBoost:
      numberOrNull(readPath(weighted, "baseTotalBeforeBoost")) ??
      base.baseTotalBeforeBoost,
    generatedAt,
    technicalScenario:
      numberOrNull(readPath(scoreBreakdown, "technicalScenario.score")) ??
      base.technicalScenario,
  };
}

function buildApplicationDelta(
  stored: StoredEvaluationSnapshot | null,
  fresh: FreshEvaluationSnapshot | null
) {
  if (!stored || !fresh) {
    return {
      overallFit: null,
      technicalScenario: null,
      segmentChanged: false,
      evidenceConfidenceChanged: false,
      motivationScore: null,
      motivationContribution: null,
      githubScore: null,
      githubContribution: null,
      englishFitScore: null,
      englishContribution: null,
      skillConsistencyScore: null,
      skillConsistencyContribution: null,
      candidateSkillMatchContribution: null,
      workStyleScore: null,
      workStyleContribution: null,
      addedCaps: [],
      removedCaps: [],
      addedStrongSignalsCount: 0,
      removedStrongSignalsCount: 0,
      addedWeakSignalsCount: 0,
      removedWeakSignalsCount: 0,
    };
  }
  return {
    overallFit: numericDelta(stored.overallFit, fresh.overallFit),
    technicalScenario: numericDelta(
      stored.technicalScenario,
      fresh.technicalScenario
    ),
    segmentChanged: stored.segment !== fresh.segment,
    evidenceConfidenceChanged:
      stored.evidenceConfidence !== fresh.evidenceConfidence,
    motivationScore: numericDelta(stored.motivationScore, fresh.motivationScore),
    motivationContribution: numericDelta(
      stored.motivationContribution,
      fresh.motivationContribution
    ),
    githubScore: numericDelta(stored.githubScore, fresh.githubScore),
    githubContribution: numericDelta(
      stored.githubContribution,
      fresh.githubContribution
    ),
    englishFitScore: numericDelta(stored.englishFitScore, fresh.englishFitScore),
    englishContribution: numericDelta(
      stored.englishContribution,
      fresh.englishContribution
    ),
    skillConsistencyScore: numericDelta(
      stored.skillConsistencyScore,
      fresh.skillConsistencyScore
    ),
    skillConsistencyContribution: numericDelta(
      stored.skillConsistencyContribution,
      fresh.skillConsistencyContribution
    ),
    candidateSkillMatchContribution: numericDelta(
      stored.candidateSkillMatchContribution,
      fresh.candidateSkillMatchContribution
    ),
    workStyleScore: numericDelta(stored.workStyleScore, fresh.workStyleScore),
    workStyleContribution: numericDelta(
      stored.workStyleContribution,
      fresh.workStyleContribution
    ),
    addedCaps: fresh.caps.filter((cap) => !stored.caps.includes(cap)),
    removedCaps: stored.caps.filter((cap) => !fresh.caps.includes(cap)),
    addedStrongSignalsCount: Math.max(
      0,
      fresh.strongSignalsCount - stored.strongSignalsCount
    ),
    removedStrongSignalsCount: Math.max(
      0,
      stored.strongSignalsCount - fresh.strongSignalsCount
    ),
    addedWeakSignalsCount: Math.max(
      0,
      fresh.weakSignalsCount - stored.weakSignalsCount
    ),
    removedWeakSignalsCount: Math.max(
      0,
      stored.weakSignalsCount - fresh.weakSignalsCount
    ),
  };
}

function classifyApplicationRisk(
  stored: StoredEvaluationSnapshot | null,
  fresh: FreshEvaluationSnapshot | null,
  delta: Record<string, any>
): ApplicationReevaluationRisk {
  if (!stored || !fresh) return "INFO";
  const overall = Math.abs(Number(delta.overallFit ?? 0));
  const technical = Math.abs(Number(delta.technicalScenario ?? 0));
  if (
    delta.segmentChanged ||
    overall >= 8 ||
    technical >= 8 ||
    hardEvidenceConfidenceChange(stored.evidenceConfidence, fresh.evidenceConfidence)
  ) {
    return "HIGH";
  }
  if (
    overall >= 4 ||
    technical >= 4 ||
    delta.evidenceConfidenceChanged ||
    Math.abs(Number(delta.motivationContribution ?? 0)) >= 2 ||
    Math.abs(Number(delta.englishContribution ?? 0)) >= 2 ||
    Math.abs(Number(delta.githubContribution ?? 0)) >= 2
  ) {
    return "MEDIUM";
  }
  return "LOW";
}

function buildCompatibilityWarnings({
  candidate,
  row,
  stored,
  fresh,
  delta,
  storedDebug,
  freshDebug,
}: {
  candidate?: CandidateApplication;
  row: Record<string, any>;
  stored: StoredEvaluationSnapshot | null;
  fresh: FreshEvaluationSnapshot | null;
  delta: Record<string, any>;
  storedDebug: Record<string, unknown> | null;
  freshDebug: Record<string, unknown>;
}): CompatibilityWarning[] {
  if (!stored || !fresh) {
    return [
      {
        code: "COMPONENT_DATA_MISSING",
        severity: "MEDIUM",
        message:
          "Bu başvuru için component-level karşılaştırma eksik. Skor değişiminin sebebi yeterince açıklanamıyor; apply öncesi manuel inceleme gerekir.",
        evidence: { storedPresent: Boolean(stored), freshPresent: Boolean(fresh) },
        recommendedAction: "review_before_update",
      },
    ];
  }

  const warnings: CompatibilityWarning[] = [];
  const technicalDrop =
    stored.technicalScenario !== null &&
    fresh.technicalScenario !== null &&
    stored.technicalScenario >= 70 &&
    fresh.technicalScenario <= 50;
  const severeSegmentDrop =
    (stored.segment === "A" || stored.segment === "B") && fresh.segment === "D";
  const freshGate = readObject(freshDebug, "answerQualityGate");
  const freshGateMissing =
    Boolean(freshGate.missing) ||
    Boolean(freshGate.invalid) ||
    /missing|insufficient|nonsense/i.test(String(freshGate.reasonCode ?? ""));
  const legacyAnswersPresent = hasLegacyAnswerEvidence(candidate);
  const currentAnswersMissing =
    freshGateMissing ||
    (fresh.technicalScenario !== null && fresh.technicalScenario <= 10);

  if (technicalDrop || (severeSegmentDrop && currentAnswersMissing)) {
    warnings.push({
      code: "LEGACY_APPLICATION_FORMAT_MISMATCH",
      severity: "HIGH",
      message:
        "Bu başvuru eski aday cevap formatıyla oluşturulmuş olabilir. Güncel evaluator teknik cevapları eksik veya uyumsuz formatta okuyor olabilir. Apply öncesi adayın ham cevapları kontrol edilmelidir.",
      evidence: {
        storedTechnicalScenario: stored.technicalScenario,
        freshTechnicalScenario: fresh.technicalScenario,
        technicalDelta: delta.technicalScenario,
        legacyAnswerFieldsPresent: legacyAnswersPresent,
        currentAnswerFieldsMissing: currentAnswersMissing,
      },
      recommendedAction: "do_not_update_without_review",
    });
  }

  if (
    freshGateMissing &&
    (stored.technicalScenario ?? 0) >= 60 &&
    ((stored.evidenceConfidence === "HIGH" && fresh.evidenceConfidence === "LOW") ||
      technicalDrop ||
      severeSegmentDrop)
  ) {
    warnings.push({
      code: "ANSWER_QUALITY_GATE_CHANGED",
      severity: "HIGH",
      message:
        "Güncel answer quality gate bu başvuruyu daha düşük kanıt kalitesinde okuyor. Bu gerçek bir guardrail iyileştirmesi olabilir; ancak eski form formatı uyumsuzluğu ihtimali de kontrol edilmelidir.",
      evidence: {
        storedEvidenceConfidence: stored.evidenceConfidence,
        freshEvidenceConfidence: fresh.evidenceConfidence,
        answerQualityGate: freshGate,
        storedTechnicalScenario: stored.technicalScenario,
        freshTechnicalScenario: fresh.technicalScenario,
      },
      recommendedAction: "do_not_update_without_review",
    });
  }

  const currentEnglishConfig = currentEnglishRoleFitConfig(candidate);
  const englishAnswersCount = candidate?.englishAnswers?.filter((answer) =>
    answer.answer?.trim()
  ).length ?? 0;
  if (
    currentEnglishConfig.enabled &&
    stored.englishFitScore === null &&
    englishAnswersCount === 0
  ) {
    warnings.push({
      code: "MODULE_ADDED_AFTER_APPLICATION",
      severity: englishWarningSeverity(currentEnglishConfig.scoreImpact),
      message:
        "Bu aday başvurusu oluşturulduğunda ilgili modül aktif olmayabilir. Güncel evaluator bu modülü dikkate aldığı için skor değişimi aday performansından değil, modül kapsamı değişikliğinden kaynaklanıyor olabilir.",
      evidence: {
        module: "englishRoleFit",
        scoreImpact: currentEnglishConfig.scoreImpact,
        storedEnglishFitScore: stored.englishFitScore,
        englishAnswersCount,
      },
      recommendedAction:
        currentEnglishConfig.scoreImpact === "REPORT_ONLY"
          ? "review_before_update"
          : "do_not_update_without_review",
    });
    warnings.push({
      code: "MODULE_REQUIRED_BUT_CANDIDATE_HAS_NO_ANSWERS",
      severity: currentEnglishConfig.scoreImpact === "OVERALL_10" ? "HIGH" : "MEDIUM",
      message:
        "Güncel değerlendirme kapsamında bu modül bekleniyor ancak aday başvurusunda bu modüle ait cevap bulunmuyor. Bu durum eski başvuru ile güncel değerlendirme kapsamı arasında uyumsuzluk yaratabilir.",
      evidence: {
        module: "englishRoleFit",
        scoreImpact: currentEnglishConfig.scoreImpact,
        englishAnswersCount,
      },
      recommendedAction:
        currentEnglishConfig.scoreImpact === "REPORT_ONLY"
          ? "review_before_update"
          : "do_not_update_without_review",
    });
  }

  if (row.scenarioPackageId && !row.scenarioPackageSnapshotJson) {
    warnings.push({
      code: "SCENARIO_PACKAGE_MISMATCH",
      severity:
        Math.abs(Number(delta.overallFit ?? 0)) >= 8 || delta.segmentChanged
          ? "HIGH"
          : "MEDIUM",
      message:
        "Stored evaluation ile güncel dry-run farklı senaryo paketi veya eksik senaryo snapshot'ı üzerinden çalışıyor olabilir. Skor farkı aday performansından değil senaryo bağlamı farkından kaynaklanabilir.",
      evidence: {
        scenarioPackageId: row.scenarioPackageId,
        scenarioPackageSnapshotMissing: true,
      },
      recommendedAction:
        delta.segmentChanged === true
          ? "do_not_update_without_review"
          : "review_before_update",
    });
  }

  if (
    stored.evaluationConfigVersion &&
    fresh.evaluationConfigVersion &&
    stored.evaluationConfigVersion !== fresh.evaluationConfigVersion
  ) {
    const largeDelta =
      Math.abs(Number(delta.overallFit ?? 0)) >= 8 ||
      Math.abs(Number(delta.technicalScenario ?? 0)) >= 8 ||
      delta.segmentChanged === true;
    warnings.push({
      code: "RUBRIC_VERSION_CHANGED",
      severity: largeDelta ? "MEDIUM" : "LOW",
      message:
        "Stored değerlendirme farklı rubric/evaluator versiyonu ile üretilmiş. Skor farkının bir kısmı rubric versiyon değişiminden kaynaklanabilir.",
      evidence: {
        storedEvaluationConfigVersion: stored.evaluationConfigVersion,
        freshEvaluationConfigVersion: fresh.evaluationConfigVersion,
      },
      recommendedAction: largeDelta ? "review_before_update" : "safe_to_update",
    });
  }

  if (
    (delta.segmentChanged === true || Math.abs(Number(delta.overallFit ?? 0)) >= 4) &&
    (delta.technicalScenario === null ||
      delta.motivationScore === null ||
      delta.githubScore === null ||
      stored.weightedTotal === null ||
      fresh.weightedTotal === null)
  ) {
    warnings.push({
      code: "COMPONENT_DATA_MISSING",
      severity: delta.segmentChanged === true ? "HIGH" : "MEDIUM",
      message:
        "Bu başvuru için component-level karşılaştırma eksik. Skor değişiminin sebebi yeterince açıklanamıyor; apply öncesi manuel inceleme gerekir.",
      evidence: {
        technicalScenarioDelta: delta.technicalScenario,
        motivationDelta: delta.motivationScore,
        githubDelta: delta.githubScore,
        storedWeightedTotal: stored.weightedTotal,
        freshWeightedTotal: fresh.weightedTotal,
      },
      recommendedAction:
        delta.segmentChanged === true
          ? "do_not_update_without_review"
          : "review_before_update",
    });
  }

  const changedWeights = changedWeightedComponents(storedDebug, freshDebug);
  if (changedWeights.length > 0) {
    warnings.push({
      code: "MODULE_WEIGHT_CHANGED",
      severity: Math.abs(Number(delta.overallFit ?? 0)) >= 4 ? "MEDIUM" : "LOW",
      message:
        "Puanlama ağırlıkları veya contribution yapısı değişmiş görünüyor. Overall değişimi aday cevabından çok scoring konfigürasyonu farkından kaynaklanabilir.",
      evidence: { changedWeights },
      recommendedAction:
        Math.abs(Number(delta.overallFit ?? 0)) >= 4
          ? "review_before_update"
          : "safe_to_update",
    });
  }

  return dedupeWarnings(warnings);
}

function applyCompatibilityRisk(
  risk: ApplicationReevaluationRisk,
  warnings: CompatibilityWarning[],
  delta: Record<string, any>
): ApplicationReevaluationRisk {
  const highest = highestWarningSeverity(warnings);
  if (delta.segmentChanged === true && warnings.length > 0) return "HIGH";
  if (highest === "HIGH") return "HIGH";
  if (highest === "MEDIUM" && risk === "LOW") return "MEDIUM";
  if (highest === "LOW" && risk === "INFO") return "LOW";
  return risk;
}

function buildApplicationLikelyReason(
  stored: StoredEvaluationSnapshot | null,
  fresh: FreshEvaluationSnapshot | null,
  delta: Record<string, any>
) {
  if (!stored || !fresh) return "Comparison skipped because stored or fresh evaluation is missing.";
  const reasons: string[] = [];
  if (
    Number(stored.motivationContribution ?? 0) > 0 &&
    fresh.motivationContribution === 0
  ) {
    reasons.push(
      "Motivation guardrail changed: insufficient/nonsense motivation no longer contributes to overall."
    );
  }
  if (
    Number(stored.githubScore ?? 0) > 0 &&
    fresh.githubScore === 0 &&
    stored.githubContribution === 0 &&
    fresh.githubContribution === 0
  ) {
    reasons.push(
      "GitHub/project evidence display changed to 0 for empty evidence; overall was unaffected because contribution remained 0."
    );
  }
  if (delta.englishContribution === 0 && stored.englishFitScore !== null) {
    reasons.push("English Fit remained stable and bounded.");
  } else if (delta.englishContribution || delta.englishFitScore) {
    reasons.push(
      "English Fit contribution changed; check scoreImpact and bounded contribution."
    );
  }
  if (delta.technicalScenario) {
    reasons.push(
      "Technical scenario scoring changed; inspect answer quality gate and scenario signal matching."
    );
  }
  if (delta.segmentChanged) {
    reasons.push("Segment changed; review before applying.");
  }
  if (!reasons.length && delta.overallFit) {
    reasons.push(
      "Small total change likely caused by rounding after component contribution changes."
    );
  }
  return reasons.length ? reasons.join(" ") : "No meaningful score drift detected.";
}

function recommendedActionForRiskAndWarnings(
  risk: ApplicationReevaluationRisk,
  warnings: CompatibilityWarning[],
  delta: Record<string, any>
) {
  const highest = highestWarningSeverity(warnings);
  if (delta.segmentChanged === true && warnings.length > 0) {
    return "do_not_update_without_review";
  }
  if (highest === "HIGH") return "do_not_update_without_review";
  if (highest === "MEDIUM") return "review_before_update";
  if (
    warnings.some((warning) => warning.code === "COMPONENT_DATA_MISSING") ||
    warnings.some((warning) => warning.code === "MODULE_ADDED_AFTER_APPLICATION") ||
    warnings.some(
      (warning) => warning.code === "MODULE_REQUIRED_BUT_CANDIDATE_HAS_NO_ANSWERS"
    )
  ) {
    return "review_before_update";
  }
  if (risk === "LOW") return "safe_to_update";
  if (risk === "MEDIUM") return "review_before_update";
  if (risk === "HIGH") return "do_not_update_without_review";
  return "skipped";
}

function classifyChangeType(delta: Record<string, any>, risk: ApplicationReevaluationRisk) {
  if (risk === "INFO") return "comparison_skipped";
  if (delta.segmentChanged) return "segment_change";
  if (Math.abs(Number(delta.overallFit ?? 0)) > 0) return "score_change";
  if (delta.evidenceConfidenceChanged) return "evidence_confidence_change";
  return "unchanged";
}

function currentEnglishRoleFitConfig(candidate?: Partial<CandidateApplication>) {
  const fromScenario = candidate?.scenarioPackage?.englishRoleFit;
  const fromJob = candidate?.scenarioPackage?.jobAnalysis;
  return {
    enabled: Boolean(
      fromScenario?.enabled || fromJob?.englishModuleEnabled
    ),
    scoreImpact:
      fromScenario?.scoreImpact ??
      fromJob?.englishScoreImpact ??
      "REPORT_ONLY",
  };
}

function englishWarningSeverity(scoreImpact: string) {
  if (scoreImpact === "OVERALL_10") return "HIGH";
  if (scoreImpact === "OVERALL_5") return "MEDIUM";
  return "LOW";
}

function hasLegacyAnswerEvidence(candidate?: Partial<CandidateApplication>) {
  if (!candidate) return false;
  const legacy = [
    candidate.scenario?.problemAnalysis,
    candidate.scenario?.debuggingApproach,
    candidate.scenario?.proposedSolution,
    candidate.scenario?.codeSnippet,
  ];
  const dynamic = candidate.dynamicScenarioAnswers?.map((answer) => answer.value) ?? [];
  return [...legacy, ...dynamic].some(
    (value) => typeof value === "string" && value.trim().length >= 20
  );
}

function changedWeightedComponents(
  storedDebug: Record<string, unknown> | null,
  freshDebug: Record<string, unknown>
) {
  const storedWeighted = readObject(storedDebug, "weightedCalculation");
  const freshWeighted = readObject(freshDebug, "weightedCalculation");
  const components = [
    "technicalScenario",
    "skillConsistency",
    "githubEvidence",
    "motivation",
    "workStyle",
    "ownership",
    "candidateSkillMatch",
    "englishFit",
  ];
  return components
    .map((component) => {
      const storedWeight = numberOrNull(
        readPath(storedWeighted, `${component}.weight`)
      );
      const freshWeight = numberOrNull(
        readPath(freshWeighted, `${component}.weight`)
      );
      if (
        storedWeight === null ||
        freshWeight === null ||
        Math.abs(storedWeight - freshWeight) < 0.001
      ) {
        return null;
      }
      return { component, storedWeight, freshWeight };
    })
    .filter(Boolean);
}

function highestWarningSeverity(warnings: CompatibilityWarning[]) {
  if (warnings.some((warning) => warning.severity === "HIGH")) return "HIGH";
  if (warnings.some((warning) => warning.severity === "MEDIUM")) return "MEDIUM";
  if (warnings.some((warning) => warning.severity === "LOW")) return "LOW";
  return null;
}

function dedupeWarnings(warnings: CompatibilityWarning[]) {
  const seen = new Set<string>();
  return warnings.filter((warning) => {
    const key = `${warning.code}:${warning.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function summarizeApplicationDrifts({
  dryRunId,
  relatedRegressionRunId,
  generatedAt,
  applicationDrifts,
  totalApplicationsFound,
  skippedCounts,
}: {
  dryRunId: string;
  relatedRegressionRunId: string | null;
  generatedAt: string;
  applicationDrifts: ApplicationDrift[];
  totalApplicationsFound: number;
  skippedCounts: {
    archivedApplicationsSkipped: number;
    excludedApplicationsSkipped: number;
    testApplicationsSkipped: number;
  };
}): ApplicationReevaluationSummary {
  const changed = applicationDrifts.filter(isChangedApplication);
  const allWarnings = applicationDrifts.flatMap(
    (item) => item.compatibilityWarnings
  );
  const deltas = applicationDrifts
    .map((item) => Number(item.delta.overallFit ?? 0))
    .filter((value) => Number.isFinite(value));
  const highRiskChanges = applicationDrifts.filter((item) => item.risk === "HIGH")
    .length;
  const mediumRiskChanges = applicationDrifts.filter(
    (item) => item.risk === "MEDIUM"
  ).length;
  const lowRiskChanges = applicationDrifts.filter((item) => item.risk === "LOW")
    .length;
  const riskLevel =
    applicationDrifts.length === 0
      ? "UNKNOWN"
      : highRiskChanges > 0
        ? "HIGH"
        : mediumRiskChanges > 0
          ? "MEDIUM"
          : "LOW";
  return {
    runId: dryRunId,
    relatedNedaRegressionRunId: relatedRegressionRunId,
    generatedAt,
    totalApplicationsFound,
    totalApplicationsChecked: applicationDrifts.length,
    applicationsChecked: applicationDrifts.length,
    archivedApplicationsSkipped: skippedCounts.archivedApplicationsSkipped,
    excludedApplicationsSkipped: skippedCounts.excludedApplicationsSkipped,
    testApplicationsSkipped: skippedCounts.testApplicationsSkipped,
    applicationsWithStoredEvaluation: applicationDrifts.filter((item) => item.stored)
      .length,
    applicationsWithoutStoredEvaluation: applicationDrifts.filter(
      (item) => !item.stored
    ).length,
    changedApplications: changed.length,
    unchangedApplications: applicationDrifts.length - changed.length,
    segmentChanges: applicationDrifts.filter(
      (item) => item.delta.segmentChanged === true
    ).length,
    evidenceConfidenceChanges: applicationDrifts.filter(
      (item) => item.delta.evidenceConfidenceChanged === true
    ).length,
    maxOverallIncrease: deltas.length ? Math.max(...deltas) : null,
    maxOverallDecrease: deltas.length ? Math.min(...deltas) : null,
    maxAbsoluteOverallDelta: deltas.length
      ? Math.max(...deltas.map((delta) => Math.abs(delta)))
      : null,
    highRiskChanges,
    mediumRiskChanges,
    lowRiskChanges,
    infoItems: applicationDrifts.filter((item) => item.risk === "INFO").length,
    applicationsWithCompatibilityWarnings: applicationDrifts.filter(
      (item) => item.compatibilityWarnings.length > 0
    ).length,
    highCompatibilityWarnings: allWarnings.filter(
      (warning) => warning.severity === "HIGH"
    ).length,
    mediumCompatibilityWarnings: allWarnings.filter(
      (warning) => warning.severity === "MEDIUM"
    ).length,
    moduleMismatchWarnings: allWarnings.filter(
      (warning) =>
        warning.code === "MODULE_ADDED_AFTER_APPLICATION" ||
        warning.code === "MODULE_REQUIRED_BUT_CANDIDATE_HAS_NO_ANSWERS" ||
        warning.code === "SCENARIO_PACKAGE_MISMATCH"
    ).length,
    legacyFormatWarnings: allWarnings.filter(
      (warning) => warning.code === "LEGACY_APPLICATION_FORMAT_MISMATCH"
    ).length,
    componentDataMissingWarnings: allWarnings.filter(
      (warning) => warning.code === "COMPONENT_DATA_MISSING"
    ).length,
    riskLevel,
    notableChanges: applicationDrifts
      .filter(
        (item) =>
          isChangedApplication(item) ||
          item.risk !== "LOW" ||
          item.compatibilityWarnings.length > 0
      )
      .sort(compareApplicationNotability)
      .slice(0, 10)
      .map((item) => ({
        applicationId: item.applicationId,
        candidateName: item.candidateName,
        companyName: item.companyName,
        jobTitle: item.jobTitle,
        risk: item.risk,
        summary: `${item.stored?.overallFit ?? "n/a"} -> ${item.fresh?.overallFit ?? "n/a"} (${formatDelta(item.delta.overallFit)}) · ${item.stored?.segment ?? "n/a"} -> ${item.fresh?.segment ?? "n/a"}`,
        likelyReason: item.likelyReason,
      })),
  };
}

function buildApplicationMarkdownSummary(
  summary: ApplicationReevaluationSummary,
  drifts: ApplicationDrift[]
) {
  const important = drifts
    .filter(shouldIncludeApplicationInCopy)
    .slice(0, 10)
    .map((item, index) =>
      [
        `${index + 1}. ${item.companyName ?? "Firma yok"} / ${item.jobTitle ?? "Rol yok"} / ${item.candidateName}`,
        `   Overall: ${item.stored?.overallFit ?? "n/a"} -> ${item.fresh?.overallFit ?? "n/a"} (${formatDelta(item.delta.overallFit)})`,
        `   Segment: ${item.stored?.segment ?? "n/a"} -> ${item.fresh?.segment ?? "n/a"}`,
        `   Risk: ${item.risk}`,
        `   Reason: ${item.likelyReason}`,
        `   Warnings: ${
          item.compatibilityWarnings.length
            ? item.compatibilityWarnings
                .map((warning) => `${warning.code} (${warning.severity})`)
                .join(", ")
            : "none"
        }`,
        `   Recommended action: ${item.recommendedAction}`,
      ].join("\n")
    );
  return [
    "NEDA Application Re-evaluation Dry Run",
    `Related regression run: ${summary.relatedNedaRegressionRunId ?? "not linked"}`,
    `Generated at: ${summary.generatedAt}`,
    "",
    "Summary",
    `Applications found: ${summary.totalApplicationsFound}`,
    `Applications checked: ${summary.totalApplicationsChecked}`,
    `Archived skipped: ${summary.archivedApplicationsSkipped}`,
    `Excluded skipped: ${summary.excludedApplicationsSkipped}`,
    `Test skipped: ${summary.testApplicationsSkipped}`,
    `Changed applications: ${summary.changedApplications}`,
    `Segment changes: ${summary.segmentChanges}`,
    `Evidence confidence changes: ${summary.evidenceConfidenceChanges}`,
    `Max overall increase: ${formatDelta(summary.maxOverallIncrease)}`,
    `Max overall decrease: ${formatDelta(summary.maxOverallDecrease)}`,
    `Compatibility warnings: ${summary.applicationsWithCompatibilityWarnings}`,
    `High compatibility warnings: ${summary.highCompatibilityWarnings}`,
    `Medium compatibility warnings: ${summary.mediumCompatibilityWarnings}`,
    `Risk: ${summary.riskLevel}`,
    "",
    "Important changes",
    ...(important.length ? important : ["1. No important application changes detected."]),
    "",
    "Interpretation hint:",
    "- This is a dry-run. Stored candidate evaluations are not updated yet.",
    "- Apply should only be used after reviewing the changes.",
    "- Segment changes and high-risk score changes should be reviewed manually.",
    "- Compatibility warnings mean the score change may come from module/form/rubric compatibility, not only candidate performance.",
  ].join("\n");
}

function toCompactApplicationDrift(item: ApplicationDrift) {
  return {
    applicationId: item.applicationId,
    companyName: item.companyName,
    jobTitle: item.jobTitle,
    candidateName: item.candidateName,
    storedOverall: item.stored?.overallFit ?? null,
    freshOverall: item.fresh?.overallFit ?? null,
    overallDelta: item.delta.overallFit ?? null,
    storedSegment: item.stored?.segment ?? null,
    freshSegment: item.fresh?.segment ?? null,
    storedEvidenceConfidence: item.stored?.evidenceConfidence ?? null,
    freshEvidenceConfidence: item.fresh?.evidenceConfidence ?? null,
    risk: item.risk,
    likelyReason: item.likelyReason,
    compatibilityWarnings: item.compatibilityWarnings.map((warning) => ({
      code: warning.code,
      severity: warning.severity,
      message: warning.message,
      evidence: warning.evidence,
      recommendedAction: warning.recommendedAction,
    })),
    hasCompatibilityWarnings: item.hasCompatibilityWarnings,
    highestCompatibilitySeverity: item.highestCompatibilitySeverity,
    recommendedAction: item.recommendedAction,
    componentChanges: {
      technicalScenario: item.delta.technicalScenario,
      motivationScore: item.delta.motivationScore,
      motivationContribution: item.delta.motivationContribution,
      githubScore: item.delta.githubScore,
      githubContribution: item.delta.githubContribution,
      englishFitScore: item.delta.englishFitScore,
      englishContribution: item.delta.englishContribution,
      candidateSkillMatchContribution:
        item.delta.candidateSkillMatchContribution,
      workStyleScore: item.delta.workStyleScore,
    },
  };
}

function shouldIncludeApplicationInCopy(item: ApplicationDrift) {
  return (
    isChangedApplication(item) ||
    item.risk === "MEDIUM" ||
    item.risk === "HIGH" ||
    item.compatibilityWarnings.length > 0
  );
}

function isChangedApplication(item: ApplicationDrift) {
  return (
    item.delta.segmentChanged === true ||
    item.delta.evidenceConfidenceChanged === true ||
    Object.entries(item.delta).some(
      ([, value]) => typeof value === "number" && value !== 0
    )
  );
}

function compareApplicationNotability(a: ApplicationDrift, b: ApplicationDrift) {
  return (
    riskRank(b.risk) - riskRank(a.risk) ||
    Number(b.delta.segmentChanged) - Number(a.delta.segmentChanged) ||
    Math.abs(Number(b.delta.overallFit ?? 0)) -
      Math.abs(Number(a.delta.overallFit ?? 0))
  );
}

function buildEvaluationDataForDb({
  evaluation,
  debugJson,
  auditReference,
}: {
  evaluation: Evaluation;
  debugJson: Record<string, unknown>;
  auditReference: Record<string, unknown>;
}) {
  return {
    segment: evaluation.segment,
    overallFit: evaluation.overallFit,
    evidenceConfidence: evaluation.evidenceConfidence,
    summary: evaluation.summary,
    strengths: JSON.stringify(evaluation.strengths),
    risks: JSON.stringify(evaluation.risks),
    interviewQuestions: JSON.stringify(evaluation.interviewQuestions),
    nedaCandidateCommentShort: evaluation.nedaCandidateCommentShort,
    nedaCandidateCommentDetailed: evaluation.nedaCandidateCommentDetailed,
    targetRoleLevel: evaluation.targetRoleLevel,
    estimatedCandidateLevel: evaluation.estimatedCandidateLevel,
    levelFit: evaluation.levelFit,
    seniorityExplanation: evaluation.seniorityExplanation,
    seniorityInterviewCheckpoints: JSON.stringify(
      evaluation.seniorityInterviewCheckpoints ?? []
    ),
    technicalScenarioScore: evaluation.scoreBreakdown.technicalScenarioScore,
    skillConsistencyScore: evaluation.scoreBreakdown.skillConsistencyScore,
    githubEvidenceScore: evaluation.scoreBreakdown.githubEvidenceScore,
    motivationScore: evaluation.scoreBreakdown.motivationScore,
    workStyleScore: evaluation.scoreBreakdown.workStyleScore,
    ownershipScore: evaluation.scoreBreakdown.ownershipScore,
    ownershipConfidence: evaluation.ownershipConfidence,
    aiUsageDeclared: evaluation.aiUsageDeclared,
    aiUsageExplanation: evaluation.aiUsageExplanation,
    ownershipSummary: evaluation.ownershipSummary,
    showAiUsageToCompany: evaluation.showAiUsageToCompany,
    miniVerificationRequired: evaluation.miniVerificationRequired,
    miniVerificationPriority: evaluation.miniVerificationPriority,
    miniVerificationReason: evaluation.miniVerificationReason,
    miniVerificationQuestions: JSON.stringify(evaluation.miniVerificationQuestions),
    miniVerificationStatus: evaluation.miniVerificationStatus,
    miniVerificationResult: evaluation.miniVerificationResult,
    miniVerificationNote: evaluation.miniVerificationNote,
    evaluationSource: "REEVALUATION_APPROVED",
    evaluationConfigVersion: evaluation.evaluationConfigVersion,
    assessmentPromptVersion: evaluation.assessmentPromptVersion,
    reportPromptVersion: evaluation.reportPromptVersion,
    modelName: evaluation.modelName,
    rubricDebugJson: JSON.stringify(
      {
        ...debugJson,
        approvedReevaluationAudit: auditReference,
      },
      null,
      2
    ),
    englishEvaluationJson: evaluation.englishEvaluation
      ? JSON.stringify(evaluation.englishEvaluation)
      : undefined,
  };
}

function normalizeSkillAreaScoreForDb(value: unknown) {
  if (typeof value === "number") {
    return { score: value, confidence: "LOW", evidenceNote: "" };
  }
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  return {
    score: Math.max(0, Math.min(100, Math.round(Number(raw.score ?? 0)))),
    confidence:
      raw.confidence === "HIGH" || raw.confidence === "MEDIUM"
        ? raw.confidence
        : "LOW",
    evidenceNote: typeof raw.evidenceNote === "string" ? raw.evidenceNote : "",
  };
}

function serializeStoredEvaluation(evaluation: any) {
  return {
    ...evaluation,
    createdAt: evaluation.createdAt?.toISOString?.() ?? evaluation.createdAt,
    updatedAt: evaluation.updatedAt?.toISOString?.() ?? evaluation.updatedAt,
    skillAreaScores: evaluation.skillAreaScores?.map((score: any) => ({
      skillAreaKey: score.skillArea?.key,
      score: score.score,
      confidence: score.confidence,
      evidenceNote: score.evidenceNote,
    })),
  };
}

function buildSkippedDrift(
  applicationId: string,
  candidateName: string,
  generatedAt: string,
  relatedRegressionRunId?: string | null
): ApplicationDrift {
  return {
    applicationId,
    candidateId: applicationId,
    candidateName,
    candidateEmail: null,
    companyId: null,
    companyName: null,
    jobId: null,
    jobTitle: null,
    roleFamily: null,
    seniority: null,
    scenarioPackageId: null,
    storedEvaluationId: null,
    storedEvaluationConfigVersion: null,
    storedEvaluationSource: null,
    storedEvaluationUpdatedAt: null,
    freshEvaluationConfigVersion: null,
    freshEvaluationSource: "fresh_dry_run",
    dryRunGeneratedAt: generatedAt,
    stored: null,
    fresh: null,
    delta: buildApplicationDelta(null, null),
    risk: "INFO",
    changeType: "comparison_skipped",
    likelyReason: `Comparison skipped for related regression run ${relatedRegressionRunId ?? "not linked"}.`,
    compatibilityWarnings: [
      {
        code: "COMPONENT_DATA_MISSING",
        severity: "MEDIUM",
        message:
          "Bu başvuru için component-level karşılaştırma eksik. Skor değişiminin sebebi yeterince açıklanamıyor; apply öncesi manuel inceleme gerekir.",
        evidence: { comparisonSkipped: true },
        recommendedAction: "review_before_update",
      },
    ],
    hasCompatibilityWarnings: true,
    highestCompatibilitySeverity: "MEDIUM",
    recommendedAction: "skipped",
    needsReview: false,
    previousEvaluationSnapshot: null,
  };
}

function parseJsonObject(value: unknown) {
  if (!value || typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function readObject(root: Record<string, unknown> | null, key: string) {
  const value = root?.[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readPath(root: unknown, pathName: string): unknown {
  return pathName.split(".").reduce<unknown>((current, segment) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[segment];
  }, root);
}

function numberOrNull(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function stringOrNull(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function numericDelta(previous: number | null, current: number | null) {
  if (previous === null || current === null) return null;
  return Math.round((current - previous) * 100) / 100;
}

function collectCaps(debug: Record<string, unknown>) {
  const caps = new Set<string>();
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (
        (key === "cap" || key === "caps" || key.endsWith("Caps")) &&
        Array.isArray(child)
      ) {
        child
          .filter((item): item is string => typeof item === "string")
          .forEach((item) => caps.add(item));
      }
      visit(child);
    }
  };
  visit(debug);
  return Array.from(caps).sort();
}

function countStrongSignals(debug: Record<string, unknown>) {
  return (
    countArray(readPath(debug, "detectedSignals.strongSignals")) +
    countArray(readPath(debug, "expectedStrongSignalsMatched"))
  );
}

function countWeakSignals(debug: Record<string, unknown>) {
  return countArray(readPath(debug, "weakSignalsDetected"));
}

function countArray(value: unknown) {
  return Array.isArray(value) ? value.length : value ? 1 : 0;
}

function hardEvidenceConfidenceChange(
  previous: string | null,
  current: string | null
) {
  return (
    (previous === "HIGH" && current === "LOW") ||
    (previous === "LOW" && current === "HIGH")
  );
}

function formatRunId(value: string) {
  return value.replace(/\.\d{3}Z$/, "").replace(/:/g, "-");
}

function formatDelta(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "n/a";
  return `${value > 0 ? "+" : ""}${value}`;
}

function riskRank(risk: ApplicationReevaluationRisk) {
  return { UNKNOWN: 0, INFO: 1, LOW: 2, MEDIUM: 3, HIGH: 4 }[risk];
}
