import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import {
  isScenarioDataPackValidationError,
  isScenarioPackageTransactionError,
  generationContractDebugMetadata,
  prepareReadyScenarioPackageForSuggestion,
} from "@/lib/scenario-packages-db";
import { isScenarioPackageStagingError } from "@/lib/scenario-package-staging";
import {
  listAiDebugPayloadEventsByAttempt,
  recordScenarioPackageFailureDebugEvent,
} from "@/lib/ai-debug-payloads";
import {
  isScenarioWorkPackGenerationFailedError,
  type WorkPackGenerationContractContext,
} from "@/lib/scenario-work-pack-ai";
import { listScenarioSuggestions } from "@/lib/scenario-suggestions-db";
import {
  isScenarioPackageGenerationInProgressError,
  isScenarioPackageGenerationOwnershipLostError,
} from "@/lib/scenario-package-generation-flight-db";
import { scenarioPackageGenerationInProgressHttpResult } from "@/lib/scenario-package-generation-flight-http";
import {
  degradedWorkPackHttpResult,
  extractLatestCompanyWorkPackDiagnosticsView,
  toCompanyWorkPackDiagnosticsView,
} from "@/lib/work-pack-diagnostics";

export const maxDuration = 180;

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireCompanyForRoute();
  if (!auth.ok) return auth.response;

  const suggestionRecord = await prisma.scenarioSuggestion.findUnique({
    where: { id: params.id },
    select: { jobAnalysisId: true, title: true, generationKey: true },
  });
  if (!suggestionRecord) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  const accessError = await ensureCompanyJobAccessForRoute(
    suggestionRecord.jobAnalysisId,
    auth.companyProfileId
  );
  if (accessError) return accessError;

  let preparedScenarioPackageId: string | undefined;
  let generationContractContext:
    | WorkPackGenerationContractContext
    | undefined;
  try {
    const scenarioPackage = await prepareReadyScenarioPackageForSuggestion(
      params.id,
      {
        requestSignal: request.signal,
        onGenerationContractBound: (context) => {
          generationContractContext = context;
        },
      }
    );
    preparedScenarioPackageId = scenarioPackage.id;
    const suggestions = await listScenarioSuggestions(
      scenarioPackage.jobAnalysisId
    );
    const suggestion = suggestions.find((item) => item.id === params.id);
    if (!suggestion) {
      throw new Error("Selected scenario suggestion not found after package preparation");
    }
    return NextResponse.json({
      ok: true,
      status:
        scenarioPackage.scenarioDataPackGenerationMetadata?.outcome ??
        (scenarioPackage.scenarioDataPackGenerationMetadata?.repairCount
          ? "REPAIRED"
          : "VALID"),
      suggestion,
      scenarioPackage,
    });
  } catch (error) {
    if (
      isScenarioPackageGenerationInProgressError(error) ||
      isScenarioPackageGenerationOwnershipLostError(error)
    ) {
      const inProgress = scenarioPackageGenerationInProgressHttpResult();
      return NextResponse.json(
        inProgress.body,
        {
          status: inProgress.status,
          headers: inProgress.headers,
        }
      );
    }
    console.error("[scenario-suggestions] select failed", error);
    const workPackFailed = isScenarioWorkPackGenerationFailedError(error);
    const directDiagnosticsView =
      workPackFailed && error.diagnostics
        ? toCompanyWorkPackDiagnosticsView(error.diagnostics)
        : null;
    const materialValidationFailed = isScenarioDataPackValidationError(error);
    const authoritativeWorkPackAttemptId =
      (workPackFailed || materialValidationFailed
        ? error.workPackAttemptId
        : undefined) ??
      generationContractContext?.workPackAttemptId;
    const transactionError = isScenarioPackageTransactionError(error)
      ? error
      : undefined;
    const stagingError = isScenarioPackageStagingError(error)
      ? error
      : undefined;
    await recordScenarioPackageFailureDebugEvent({
      ...generationContractDebugMetadata(
        generationContractContext
      ),
      workPackAttemptId: authoritativeWorkPackAttemptId,
      stage: "scenario_suggestion_select_route_failed",
      jobAnalysisId: suggestionRecord.jobAnalysisId,
      scenarioSuggestionId: params.id,
      scenarioPackageId: preparedScenarioPackageId,
      generationKey: suggestionRecord.generationKey,
      selectedScenarioTitle: suggestionRecord.title,
      route: "scenario-suggestions/[id]/select",
      error,
      workPackBuilt: preparedScenarioPackageId
        ? true
        : transactionError
          ? transactionError.workPackBuilt
            : stagingError?.packHash
              ? true
              : workPackFailed
              ? Boolean(error.candidateSafePreview)
              : undefined,
      finalCandidatePackageBuilt:
        preparedScenarioPackageId
          ? true
          : transactionError
            ? transactionError.finalCandidatePackageBuilt
            : stagingError?.packHash
              ? true
              : workPackFailed || materialValidationFailed
                ? false
                : undefined,
      validationPassed:
        preparedScenarioPackageId
          ? true
          : transactionError
            ? transactionError.validationPassed
            : stagingError?.packHash
              ? true
              : workPackFailed || materialValidationFailed
                ? false
                : undefined,
      metadata: {
        source: "SCENARIO_SUGGESTION_SELECT_ROUTE_FAILED",
        code: transactionError?.code ?? stagingError?.code,
        phase: transactionError?.phase ?? stagingError?.phase,
        transactionStage: transactionError
          ? transactionError.transactionStage
          : undefined,
        stagingId: transactionError?.stagingId ?? stagingError?.stagingId,
        stagingKey: transactionError?.stagingKey ?? stagingError?.stagingKey,
        packHash: transactionError?.packHash ?? stagingError?.packHash,
        persistenceAttemptId: transactionError?.persistenceAttemptId,
        preparedOutputDurable: transactionError?.preparedOutputDurable,
        retryMode: transactionError?.preparedOutputDurable
          ? "persistence_only"
          : undefined,
        outcome: workPackFailed ? error.outcome : undefined,
        candidateSafePreviewBuilt:
          workPackFailed && Boolean(error.candidateSafePreview),
        candidatePublishable:
          workPackFailed && error.outcome === "DEGRADED_UNREPAIRED"
            ? false
            : undefined,
        automatedEvaluationEnabled:
          workPackFailed && error.outcome === "DEGRADED_UNREPAIRED"
            ? false
            : undefined,
        scenarioPackageReady:
          workPackFailed && error.outcome === "DEGRADED_UNREPAIRED"
            ? false
            : undefined,
        repairProgress: workPackFailed
          ? error.diagnostics?.repairProgress
          : undefined,
        originalIssueCount: workPackFailed
          ? error.diagnostics?.originalIssueCount
          : undefined,
        resolvedIssueCount: workPackFailed
          ? error.diagnostics?.resolvedIssueCount
          : undefined,
        remainingIssueCount: workPackFailed
          ? error.diagnostics?.remainingIssueCount
          : undefined,
        introducedIssueCount: workPackFailed
          ? error.diagnostics?.introducedIssueCount
          : undefined,
        previewRedactionCount: workPackFailed
          ? error.diagnostics?.previewRedactionCount
          : undefined,
      },
    });
    if (isScenarioWorkPackGenerationFailedError(error)) {
      const persistedDiagnosticsView = directDiagnosticsView
        ? null
        : extractLatestCompanyWorkPackDiagnosticsView(
            authoritativeWorkPackAttemptId
              ? await listAiDebugPayloadEventsByAttempt({
                  workPackAttemptId: authoritativeWorkPackAttemptId,
                  limit: 40,
                })
              : []
          );
      const diagnosticsView =
        directDiagnosticsView ?? persistedDiagnosticsView;
      const degradedView =
        diagnosticsView?.status === "DEGRADED_UNREPAIRED"
          ? diagnosticsView
          : null;
      if (degradedView) {
        const result = degradedWorkPackHttpResult(degradedView);
        return NextResponse.json(result.body, { status: result.status });
      }
      return NextResponse.json(
        {
          ok: false,
          code: error.code,
          error: error.code,
          phase: error.phase,
          message:
            "NEDA bu senaryo için adaya gösterilecek çalışma paketini kalite kontrolünden geçiremedi. Hatalı veya yedek materyal göstermiyoruz. Lütfen tekrar deneyin.",
          retryable: error.retryable,
          attempts: error.attempts,
          elapsedMs: error.elapsedMs,
          workPackDiagnostics: diagnosticsView ?? undefined,
          debugReason:
            process.env.NODE_ENV === "production"
              ? undefined
              : error.reasons.slice(0, 3).join("; "),
        },
        { status: 422 }
      );
    }
    if (isScenarioDataPackValidationError(error)) {
      return NextResponse.json(
        {
          ok: false,
          error: error.code,
          code: error.code,
          phase: error.phase,
          message:
            "Senaryo materyali doğrulanamadı. Lütfen önerileri yenileyin veya farklı senaryo seçin.",
          debugReason:
            process.env.NODE_ENV === "production"
              ? undefined
              : error.reasons.slice(0, 3).join("; "),
        },
        { status: 422 }
      );
    }
    if (isScenarioPackageTransactionError(error)) {
      return NextResponse.json(
        {
          ok: false,
          error: error.code,
          code: error.code,
          phase: error.phase,
          message: "Senaryo seçimi kaydedilemedi. Lütfen tekrar deneyin.",
          preparedOutputDurable: error.preparedOutputDurable,
          retryMode: error.preparedOutputDurable
            ? "persistence_only"
            : undefined,
          persistenceAttemptId: error.persistenceAttemptId,
        },
        { status: 500 }
      );
    }
    if (isScenarioPackageStagingError(error)) {
      return NextResponse.json(
        {
          ok: false,
          error: error.code,
          code: error.code,
          phase: error.phase,
          message: "Senaryo çalışma paketi güvenli biçimde hazırlanamadı.",
        },
        {
          status:
            error.code === "SCENARIO_PACKAGE_STAGING_FAILED" ? 500 : 409,
        }
      );
    }
    const message =
      error instanceof Error ? error.message : "Scenario suggestion could not be selected";
    const isLocked = message.toLowerCase().includes("locked");
    const isMissingSelection = message.toLowerCase().includes("selected");
    return NextResponse.json(
      {
        ok: false,
        error: isLocked
          ? "Bu ilan için senaryo paketi sabitlenmiş. Yayındaki senaryo bu akıştan değiştirilemez."
          : isMissingSelection
            ? "Senaryo seçilmeden ilan yayınlanamaz."
            : "Senaryo seçimi kaydedilemedi. Lütfen tekrar deneyin.",
      },
      { status: isLocked ? 409 : 500 }
    );
  }
}
