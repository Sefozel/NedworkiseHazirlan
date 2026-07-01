import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import {
  isScenarioDataPackValidationError,
  prepareReadyScenarioPackageForSuggestion,
} from "@/lib/scenario-packages-db";
import { isScenarioWorkPackGenerationFailedError } from "@/lib/scenario-work-pack-ai";
import { listScenarioSuggestions } from "@/lib/scenario-suggestions-db";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireCompanyForRoute();
  if (!auth.ok) return auth.response;

  const suggestionRecord = await prisma.scenarioSuggestion.findUnique({
    where: { id: params.id },
    select: { jobAnalysisId: true },
  });
  if (!suggestionRecord) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  const accessError = await ensureCompanyJobAccessForRoute(
    suggestionRecord.jobAnalysisId,
    auth.companyProfileId
  );
  if (accessError) return accessError;

  try {
    const scenarioPackage = await prepareReadyScenarioPackageForSuggestion(
      params.id
    );
    const suggestions = await listScenarioSuggestions(
      scenarioPackage.jobAnalysisId
    );
    const suggestion = suggestions.find((item) => item.id === params.id);
    if (!suggestion) {
      throw new Error("Selected scenario suggestion not found after package preparation");
    }
    return NextResponse.json({ ok: true, suggestion, scenarioPackage });
  } catch (error) {
    console.error("[scenario-suggestions] select failed", error);
    if (isScenarioWorkPackGenerationFailedError(error)) {
      return NextResponse.json(
        {
          ok: false,
          code: error.code,
          error: error.code,
          message:
            "NEDA bu senaryo için adaya gösterilecek çalışma paketini kalite kontrolünden geçiremedi. Hatalı veya yedek materyal göstermiyoruz. Lütfen tekrar deneyin.",
          retryable: error.retryable,
          attempts: error.attempts,
          elapsedMs: error.elapsedMs,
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
          error: "SCENARIO_MATERIAL_VALIDATION_FAILED",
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
