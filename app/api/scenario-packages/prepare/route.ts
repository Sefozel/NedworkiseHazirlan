import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import { prepareReadyScenarioPackage } from "@/lib/scenario-packages-db";

export async function POST(request: Request) {
  const auth = await requireCompanyForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const jobAnalysisId =
    typeof body?.jobAnalysisId === "string" ? body.jobAnalysisId : "";

  if (!jobAnalysisId) {
    return NextResponse.json(
      { ok: false, error: "İlan analizi bulunamadı." },
      { status: 400 }
    );
  }
  const accessError = await ensureCompanyJobAccessForRoute(
    jobAnalysisId,
    auth.companyProfileId
  );
  if (accessError) return accessError;

  try {
    const scenarioPackage = await prepareReadyScenarioPackage(jobAnalysisId);
    return NextResponse.json({ ok: true, scenarioPackage });
  } catch (error) {
    console.error("[scenario-packages] prepare failed", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Senaryo seçimi kaydedilemedi. Lütfen tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
