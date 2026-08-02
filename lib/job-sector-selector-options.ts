import {
  SECTOR_CATALOG,
  findSectorCatalogItem,
  normalizeSectorLookupKey,
} from "@/lib/sector-catalog";
import {
  buildJobSectorSelectionFromCompanyProfile,
  validateCustomSectorLabel,
} from "@/lib/job-sector-selection";

export function buildJobSectorSelectorOptions({
  companyProfileSector,
  search = "",
}: {
  companyProfileSector?: string | null;
  search?: string;
}) {
  const profileSelection = buildJobSectorSelectionFromCompanyProfile(
    companyProfileSector
  );
  const profileCatalogId = profileSelection?.catalogId ?? null;
  const query = normalizeSectorLookupKey(search);
  const catalogItems = SECTOR_CATALOG.filter(
    (item) => item.id !== profileCatalogId
  ).filter((item) => {
    if (!query) return true;
    return [item.label, ...item.aliases].some((candidate) =>
      normalizeSectorLookupKey(candidate).includes(query)
    );
  });
  const cleanedSearch = search.normalize("NFKC").replace(/\s+/g, " ").trim();
  const customValidation = validateCustomSectorLabel(cleanedSearch);
  const customAction =
    query &&
    customValidation.ok &&
    !findSectorCatalogItem(cleanedSearch) &&
    normalizeSectorLookupKey(profileSelection?.label) !== query
      ? {
          label: `“${customValidation.label}” sektörünü kullan`,
          value: customValidation.label,
        }
      : null;

  return {
    profileSelection,
    manualActionLabel: "Sektör adını kendiniz yazın",
    catalogItems,
    customAction,
  };
}
