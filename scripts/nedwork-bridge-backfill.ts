import { PrismaClient } from "@prisma/client";
import { syncListingToNedwork } from "@/lib/nedwork-bridge/sync-listing";
import { pushListing } from "@/lib/nedwork-bridge";

const prisma = new PrismaClient();

async function main() {
  const jobs = await prisma.jobAnalysis.findMany({
    where: {
      publicationStatus: { in: ["PUBLISHED", "PAUSED"] },
    },
    select: { id: true, jobTitle: true, publicationStatus: true },
    orderBy: { updatedAt: "asc" },
  });

  let synced = 0;
  const failures: Array<{ id: string; title: string; error: string }> = [];
  for (const job of jobs) {
    const result = await syncListingToNedwork(job.id);
    if (result.ok) {
      synced += 1;
      console.log(`[bridge] ${job.publicationStatus} ${job.jobTitle}`);
    } else {
      failures.push({
        id: job.id,
        title: job.jobTitle,
        error: result.error ?? `HTTP ${result.status}`,
      });
    }
  }

  const currentJobIds = new Set(
    (
      await prisma.jobAnalysis.findMany({
        select: { id: true },
      })
    ).map((job) => job.id)
  );
  const publicListingsUrl = buildPublicListingsUrl();
  let closed = 0;
  if (publicListingsUrl) {
    const response = await fetch(publicListingsUrl, {
      cache: "no-store",
      headers: { Connection: "close" },
    });
    if (!response.ok) {
      throw new Error(
        `Nedwork public listing inventory failed: HTTP ${response.status}`
      );
    }
    const remoteListings = (await response.json()) as RemoteListing[];
    for (const listing of remoteListings) {
      if (currentJobIds.has(listing.NedaJobAnalysisID)) continue;
      const result = await pushListing({
        NedaJobAnalysisID: listing.NedaJobAnalysisID,
        Title: listing.Title || "Kapatılmış ilan",
        CompanyName: listing.CompanyName ?? "",
        RoleFamily: listing.RoleFamily ?? "",
        Seniority: listing.Seniority ?? "",
        Location: listing.Location ?? "",
        WorkModel: listing.WorkModel ?? "",
        Summary: listing.Summary ?? "",
        Skills: listing.Skills ?? [],
        ApplyPath: `/jobs/${listing.NedaJobAnalysisID}/apply`,
        Status: "CLOSED",
        PublishedAt: listing.PublishedAt ?? null,
      });
      if (result.ok) {
        closed += 1;
        console.log(`[bridge] CLOSED stale mirror ${listing.Title}`);
      } else {
        failures.push({
          id: listing.NedaJobAnalysisID,
          title: listing.Title,
          error: result.error ?? `HTTP ${result.status}`,
        });
      }
    }
  }

  console.log(
    `[bridge] completed: ${synced} synced, ${closed} stale closed, ${failures.length} failed`
  );
  if (failures.length) {
    console.error(JSON.stringify(failures, null, 2));
    process.exitCode = 1;
  }
}

type RemoteListing = {
  NedaJobAnalysisID: string;
  Title: string;
  CompanyName?: string;
  RoleFamily?: string;
  Seniority?: string;
  Location?: string;
  WorkModel?: string;
  Summary?: string;
  Skills?: string[];
  PublishedAt?: number | null;
};

function buildPublicListingsUrl() {
  const internalBase = (
    process.env.NEDWORK_INTERNAL_BASE_URL ?? ""
  ).replace(/\/$/, "");
  if (!internalBase.endsWith("/internal")) return "";
  return `${internalBase.slice(0, -"/internal".length)}/public/neda-listings`;
}

main()
  .catch((error) => {
    console.error("[bridge] backfill failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
