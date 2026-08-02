import {
  buildCustomJobSectorSelection,
  buildCatalogJobSectorSelection,
  findSectorCatalogMatch,
  isLegacyOtherSector,
  normalizeSectorLabel,
  type JobSectorSelection,
} from "@/lib/job-sector-selection";

export type SectorCanonicalizationResult = {
  canonicalSector: string;
  sectorSelection: JobSectorSelection | null;
  originalSectorLabel: string;
  reason: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
};

type SectorCanonicalizationInput = {
  importedSectorLabel?: string | null;
  productType?: string | null;
  companyDescription?: string | null;
  allowedSectorOptions?: readonly string[];
};

export function canonicalizeImportedSector({
  importedSectorLabel,
}: SectorCanonicalizationInput): SectorCanonicalizationResult {
  const originalSectorLabel = normalizeSectorLabel(importedSectorLabel);
  if (!originalSectorLabel || isLegacyOtherSector(originalSectorLabel)) {
    return {
      canonicalSector: "",
      sectorSelection: null,
      originalSectorLabel,
      reason:
        "İlan metninde güvenilir bir sektör adı bulunmadı; şirket profili varsayılanı korunacak.",
      confidence: "LOW",
    };
  }

  const catalogMatch = findSectorCatalogMatch(originalSectorLabel);
  if (catalogMatch) {
    const selection = buildCatalogJobSectorSelection(catalogMatch.id);
    return {
      canonicalSector: selection?.label ?? catalogMatch.label,
      sectorSelection: selection,
      originalSectorLabel,
      reason: `NEDA ilan metnindeki “${originalSectorLabel}” sektör bilgisini curated katalogla birebir eşleştirdi.`,
      confidence: "HIGH",
    };
  }

  const custom = buildCustomJobSectorSelection(originalSectorLabel);
  if (custom.ok) {
    return {
      canonicalSector: custom.selection.label,
      sectorSelection: custom.selection,
      originalSectorLabel,
      reason: `İlan metnindeki “${custom.selection.label}” sektör adı katalog dışında açık bilgi olarak korundu.`,
      confidence: "MEDIUM",
    };
  }

  return {
    canonicalSector: "",
    sectorSelection: null,
    originalSectorLabel,
    reason: custom.issues[0]?.message ?? "Sektör adı doğrulanamadı.",
    confidence: "LOW",
  };
}
