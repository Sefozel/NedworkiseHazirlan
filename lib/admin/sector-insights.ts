import { prisma } from "@/lib/prisma";
import {
  findSectorCatalogMatch,
  normalizeSectorForGrouping,
  normalizeSectorLabel,
  resolvePersistedJobSectorSelection,
  type JobSectorSource,
} from "@/lib/job-sector-selection";

export type SectorInsightInputRow = {
  id: string;
  jobTitle: string;
  companyProfileId: string;
  createdAt: Date | string;
  sectorCatalogId?: string | null;
  sectorLabel?: string | null;
  sectorSource?: string | null;
  sectorNormalized?: string | null;
  draftInputJson?: string | null;
  scenarioBriefJson?: string | null;
  companyProfile: {
    companyName: string;
    sector: string;
  };
};

export type AdminSectorInsight = {
  normalizedSector: string;
  rawVariants: Array<{ label: string; count: number }>;
  rawVariantCount: number;
  jobCount: number;
  companyCount: number;
  sourceDistribution: Record<JobSectorSource, number>;
  firstUsedAt: string;
  lastUsedAt: string;
  catalogMatch: boolean;
  recentJobs: Array<{
    id: string;
    jobTitle: string;
    companyName: string;
    createdAt: string;
  }>;
};

export async function getAdminSectorInsights() {
  const rows = await prisma.jobAnalysis.findMany({
    select: {
      id: true,
      jobTitle: true,
      companyProfileId: true,
      createdAt: true,
      sectorCatalogId: true,
      sectorLabel: true,
      sectorSource: true,
      sectorNormalized: true,
      draftInputJson: true,
      scenarioBriefJson: true,
      companyProfile: {
        select: {
          companyName: true,
          sector: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return aggregateSectorInsights(rows);
}

export function aggregateSectorInsights(
  rows: SectorInsightInputRow[]
): AdminSectorInsight[] {
  const groups = new Map<
    string,
    {
      variants: Map<string, number>;
      companies: Set<string>;
      sources: Record<JobSectorSource, number>;
      firstUsedAt: Date;
      lastUsedAt: Date;
      catalogMatch: boolean;
      jobs: AdminSectorInsight["recentJobs"];
    }
  >();

  for (const row of rows) {
    const selection = resolvePersistedJobSectorSelection(row);
    if (!selection || selection.catalogId) continue;
    if (
      selection.source !== "CUSTOM" &&
      selection.source !== "COMPANY_PROFILE" &&
      selection.source !== "LEGACY"
    ) {
      continue;
    }
    const label = normalizeSectorLabel(selection.label);
    const catalogMatch = Boolean(findSectorCatalogMatch(label));
    if (selection.source === "COMPANY_PROFILE" && catalogMatch) continue;
    const normalizedSector =
      normalizeSectorForGrouping(row.sectorNormalized) ||
      normalizeSectorForGrouping(label);
    if (!label || !normalizedSector) continue;
    const usedAt = new Date(row.createdAt);
    const existing = groups.get(normalizedSector) ?? {
      variants: new Map<string, number>(),
      companies: new Set<string>(),
      sources: emptySourceDistribution(),
      firstUsedAt: usedAt,
      lastUsedAt: usedAt,
      catalogMatch: false,
      jobs: [],
    };
    existing.variants.set(label, (existing.variants.get(label) ?? 0) + 1);
    existing.companies.add(row.companyProfileId);
    existing.sources[selection.source] += 1;
    if (usedAt.getTime() < existing.firstUsedAt.getTime()) {
      existing.firstUsedAt = usedAt;
    }
    if (usedAt.getTime() > existing.lastUsedAt.getTime()) {
      existing.lastUsedAt = usedAt;
    }
    existing.catalogMatch ||= catalogMatch;
    existing.jobs.push({
      id: row.id,
      jobTitle: row.jobTitle,
      companyName: row.companyProfile.companyName,
      createdAt: usedAt.toISOString(),
    });
    groups.set(normalizedSector, existing);
  }

  return Array.from(groups.entries())
    .map(([normalizedSector, group]) => ({
      normalizedSector,
      rawVariants: Array.from(group.variants.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((left, right) =>
          right.count - left.count || left.label.localeCompare(right.label, "tr")
        ),
      rawVariantCount: group.variants.size,
      jobCount: group.jobs.length,
      companyCount: group.companies.size,
      sourceDistribution: group.sources,
      firstUsedAt: group.firstUsedAt.toISOString(),
      lastUsedAt: group.lastUsedAt.toISOString(),
      catalogMatch: group.catalogMatch,
      recentJobs: group.jobs
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .slice(0, 5),
    }))
    .sort(
      (left, right) =>
        right.jobCount - left.jobCount ||
        right.lastUsedAt.localeCompare(left.lastUsedAt)
    );
}

function emptySourceDistribution(): Record<JobSectorSource, number> {
  return {
    COMPANY_PROFILE: 0,
    CATALOG: 0,
    CUSTOM: 0,
    LEGACY: 0,
  };
}
