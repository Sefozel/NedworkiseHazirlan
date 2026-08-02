import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import {
  buildPublicApplyPath,
  buildPublicJobPath,
  JobPublicationError,
  publishJobAnalysis,
} from "@/lib/job-publication";
import { syncListingToNedwork } from "@/lib/nedwork-bridge/sync-listing";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireCompanyForRoute();
  if (!auth.ok) return auth.response;
  if (!auth.companyProfileId) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const accessError = await ensureCompanyJobAccessForRoute(
    params.id,
    auth.companyProfileId
  );
  if (accessError) return accessError;

  try {
    const job = await publishJobAnalysis({
      jobAnalysisId: params.id,
      companyProfileId: auth.companyProfileId,
    });
    await syncListingToNedwork(job.id);

    return NextResponse.json({
      ok: true,
      publicationStatus: job.publicationStatus,
      publishedAt: job.publishedAt?.toISOString(),
      publicJobPath: buildPublicJobPath(job.id),
      publicApplyPath: buildPublicApplyPath(job.id),
      message: "İlan yayınlandı.",
    });
  } catch (error) {
    console.error("[job-analysis] publish failed", error);
    const message =
      error instanceof JobPublicationError
        ? error.message
        : "İlan yayınlanamadı. Lütfen bilgileri kontrol edip tekrar deneyin.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: error instanceof JobPublicationError ? 409 : 500 }
    );
  }
}
