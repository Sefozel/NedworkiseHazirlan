import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import {
  enqueueScenarioGenerationJob,
  getScenarioGenerationJobStatus,
} from "@/lib/scenario-generation-jobs";
import {
  ensureDefaultScenarioSuggestions,
  getScenarioGenerationUsage,
  listScenarioSuggestions,
} from "@/lib/scenario-suggestions-db";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const auth = await requireCompanyForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const jobAnalysisId =
    typeof body?.jobAnalysisId === "string" ? body.jobAnalysisId : "";
  const bypassCache = body?.forceRefresh === true || body?.bypassCache === true;
  const regenerate = body?.regenerate === true || bypassCache;

  if (!jobAnalysisId) {
    return NextResponse.json(
      { ok: false, error: "jobAnalysisId is required" },
      { status: 400 }
    );
  }
  const accessError = await ensureCompanyJobAccessForRoute(
    jobAnalysisId,
    auth.companyProfileId
  );
  if (accessError) return accessError;

  try {
    const lockedPackage = await prisma.scenarioPackage.findUnique({
      where: { jobAnalysisId },
      select: { id: true },
    });
    if (lockedPackage && regenerate) {
      return NextResponse.json(
        {
          ok: false,
          error: "Senaryo yayına hazırlandı ve sabitlendi; öneriler yenilenemez.",
        },
        { status: 409 }
      );
    }

    const analysis = await prisma.jobAnalysis.findUnique({
      where: { id: jobAnalysisId },
      select: { approvedEvaluationPlanJson: true },
    });
    if (!analysis?.approvedEvaluationPlanJson) {
      return NextResponse.json(
        {
          ok: false,
          error: "Senaryo üretmeden önce değerlendirme planını onaylayın.",
        },
        { status: 409 }
      );
    }

    await ensureDefaultScenarioSuggestions(jobAnalysisId);
    await enqueueScenarioGenerationJob({
      jobAnalysisId,
      companyProfileId: auth.companyProfileId,
      source: regenerate ? "MANUAL" : "AUTO",
      forceNew: regenerate,
    });
    const [generationJob, suggestions, generationUsage] = await Promise.all([
      getScenarioGenerationJobStatus({
        jobAnalysisId,
        companyProfileId: auth.companyProfileId,
      }),
      listScenarioSuggestions(jobAnalysisId),
      getScenarioGenerationUsage(jobAnalysisId),
    ]);
    return NextResponse.json({
      ok: true,
      suggestions,
      generationUsage,
      generationJob,
      provider: suggestions.some((item) => item.isAiGenerated)
        ? "openai"
        : "deterministic_fallback",
      fallbackUsed: false,
      warnings: [],
    });
  } catch (error) {
    console.error("[scenario-suggestions] generate failed", error);
    const message =
      error instanceof Error ? error.message : "Scenario suggestions could not be generated";
    const normalized = message.toLowerCase();
    const isLimit = normalized.includes("limit");
    const isLocked = normalized.includes("locked");
    return NextResponse.json(
      {
        ok: false,
        error: isLimit
          ? "Bu ilan için senaryo yenileme hakkı doldu."
          : isLocked
            ? "Senaryo yayına hazırlandı ve sabitlendi; öneriler yenilenemez."
            : "Scenario suggestions could not be generated",
      },
      { status: isLimit || isLocked ? 409 : 500 }
    );
  }
}
