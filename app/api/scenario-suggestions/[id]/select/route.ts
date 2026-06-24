import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { prepareReadyScenarioPackage } from "@/lib/scenario-packages-db";
import { selectScenarioSuggestion } from "@/lib/scenario-suggestions-db";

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
    const suggestion = await selectScenarioSuggestion(params.id);
    const scenarioPackage = await prepareReadyScenarioPackage(
      suggestion.jobAnalysisId
    );
    return NextResponse.json({ ok: true, suggestion, scenarioPackage });
  } catch (error) {
    console.error("[scenario-suggestions] select failed", error);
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
