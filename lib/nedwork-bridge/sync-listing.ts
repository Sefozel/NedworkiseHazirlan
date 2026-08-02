import { prisma } from "@/lib/prisma";
import { getPublicJobDetail } from "@/lib/public-jobs";
import {
  pushListing,
  type BridgeResult,
  type NedworkListingPayload,
} from "@/lib/nedwork-bridge";

export async function syncListingToNedwork(
  jobAnalysisId: string
): Promise<BridgeResult> {
  try {
    const detail = await getPublicJobDetail(jobAnalysisId);
    if (detail) {
      const skills = Array.from(
        new Set([...(detail.mustHaveSkills ?? []), ...(detail.techStack ?? [])])
      ).slice(0, 12);
      return pushListing({
        NedaJobAnalysisID: detail.jobAnalysisId,
        Title: detail.jobTitle,
        CompanyName: detail.company.companyName,
        RoleFamily: detail.roleFamily,
        Seniority: detail.seniority,
        Location: detail.location ?? "",
        WorkModel: detail.workModel ?? "",
        Summary: detail.summary ?? "",
        Skills: skills.length ? skills : detail.skillPreview,
        ApplyPath: detail.publicApplyPath,
        Status: detail.state === "PAUSED" ? "PAUSED" : "PUBLISHED",
        PublishedAt: detail.publishedAt ? Date.parse(detail.publishedAt) : null,
      });
    }

    const job = await prisma.jobAnalysis.findUnique({
      where: { id: jobAnalysisId },
      select: {
        id: true,
        jobTitle: true,
        roleFamily: true,
        seniority: true,
        jobPostText: true,
        companyProfile: { select: { companyName: true } },
      },
    });
    if (!job) {
      return { ok: true, status: 204 };
    }

    const closedPayload: NedworkListingPayload = {
      NedaJobAnalysisID: job.id,
      Title: job.jobTitle || "Kapatılmış ilan",
      CompanyName: job.companyProfile.companyName,
      RoleFamily: job.roleFamily,
      Seniority: job.seniority,
      Location: "",
      WorkModel: "",
      Summary: job.jobPostText.slice(0, 1000),
      Skills: [],
      ApplyPath: `/jobs/${job.id}/apply`,
      Status: "CLOSED",
      PublishedAt: null,
    };
    return pushListing(closedPayload);
  } catch (error) {
    console.error(
      "[nedwork-bridge] listing sync failed",
      jobAnalysisId,
      error
    );
    return { ok: false, status: 0, error: "listing sync failed" };
  }
}
