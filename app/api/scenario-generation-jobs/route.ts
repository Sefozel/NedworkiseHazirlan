import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import { getScenarioGenerationJobStatus } from "@/lib/scenario-generation-jobs";
import {
  getScenarioGenerationUsage,
  listScenarioSuggestions,
} from "@/lib/scenario-suggestions-db";

export async function GET(request: Request) {
  const auth = await requireCompanyForRoute();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const jobAnalysisId = searchParams.get("jobAnalysisId") ?? "";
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
    generationJob,
    suggestions,
    generationUsage,
  });
}
