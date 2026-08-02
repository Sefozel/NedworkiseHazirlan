import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import {
  JobPublicationError,
  unpublishJobAnalysis,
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
    const job = await unpublishJobAnalysis({
      jobAnalysisId: params.id,
      companyProfileId: auth.companyProfileId,
    });
    await syncListingToNedwork(job.id);
    return NextResponse.json({
      ok: true,
      publicationStatus: job.publicationStatus,
      message: "İlan yayından kaldırıldı. Mevcut başvurular korunur.",
    });
  } catch (error) {
    console.error("[job-analysis] unpublish failed", error);
    const message =
      error instanceof JobPublicationError
        ? error.message
        : "İlan yayından kaldırılamadı. Lütfen tekrar deneyin.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: error instanceof JobPublicationError ? 409 : 500 }
    );
  }
}
