import { NextResponse } from "next/server";
import {
  ensureCompanyJobAccessForRoute,
  requireCompanyForRoute,
} from "@/lib/auth/guards";
import {
  deleteUnpublishedJobAnalysis,
  JobPublicationError,
} from "@/lib/job-publication";

export async function DELETE(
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
    await deleteUnpublishedJobAnalysis({
      jobAnalysisId: params.id,
      companyProfileId: auth.companyProfileId,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[job-analysis] delete draft failed", error);
    const message =
      error instanceof JobPublicationError
        ? error.message
        : "Taslak silinemedi. Lütfen tekrar deneyin.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: error instanceof JobPublicationError ? 409 : 500 }
    );
  }
}
