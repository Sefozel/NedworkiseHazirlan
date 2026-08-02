import {
  LEGACY_OTHER_SECTOR,
  findSectorCatalogItem,
  normalizeSectorLookupKey,
  sectorCatalogItemById,
} from "@/lib/sector-catalog";

export const JOB_SECTOR_SOURCES = [
  "COMPANY_PROFILE",
  "CATALOG",
  "CUSTOM",
  "LEGACY",
] as const;

export type JobSectorSource = (typeof JOB_SECTOR_SOURCES)[number];

export type JobSectorSelection = {
  source: JobSectorSource;
  catalogId: string | null;
  label: string;
};

export type JobSectorSelectionInput = {
  source?: unknown;
  catalogId?: unknown;
  label?: unknown;
};

export type JobSectorSelectionValidationResult =
  | { ok: true; selection: JobSectorSelection }
  | { ok: false; issues: Array<{ path: string; message: string }> };

const FORBIDDEN_CONTROL_CHARACTER = /[\u0000-\u001F\u007F-\u009F]/u;
const FORBIDDEN_CONTROL_CHARACTERS = /[\u0000-\u001F\u007F-\u009F]/gu;

export function normalizeSectorLabel(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .replace(FORBIDDEN_CONTROL_CHARACTERS, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeSectorForGrouping(value: unknown) {
  return normalizeSectorLookupKey(normalizeSectorLabel(value));
}

export function findSectorCatalogMatch(value: unknown) {
  return findSectorCatalogItem(normalizeSectorLabel(value));
}

export function validateCustomSectorLabel(value: unknown) {
  const original = typeof value === "string" ? value : "";
  const label = normalizeSectorLabel(original);
  const issues: string[] = [];
  if (FORBIDDEN_CONTROL_CHARACTER.test(original)) {
    issues.push("Sektör adı kontrol karakteri içeremez.");
  }
  if (label.length < 2) {
    issues.push("Sektör adı en az 2 karakter olmalıdır.");
  }
  if (label.length > 100) {
    issues.push("Sektör adı en fazla 100 karakter olabilir.");
  }
  if (label && isLegacyOtherSector(label)) {
    issues.push("Other yerine sektör adını açıkça yazın.");
  }
  return { ok: issues.length === 0, label, issues };
}

export function validateJobSectorSelection(
  input: JobSectorSelectionInput | null | undefined,
  options: {
    companyProfileSector?: unknown;
    allowLegacy?: boolean;
  } = {}
): JobSectorSelectionValidationResult {
  const source = input?.source;
  if (!JOB_SECTOR_SOURCES.includes(source as JobSectorSource)) {
    return invalid("sectorSelection.source", "Geçerli bir sektör kaynağı seçin.");
  }

  if (source === "CATALOG") {
    const item = sectorCatalogItemById(input?.catalogId);
    if (!item) {
      return invalid("sectorSelection.catalogId", "Bilinmeyen sektör katalog kimliği.");
    }
    return {
      ok: true,
      selection: {
        source: "CATALOG",
        catalogId: item.id,
        label: item.label,
      },
    };
  }

  if (source === "COMPANY_PROFILE") {
    const validation = validateCustomSectorLabel(options.companyProfileSector);
    if (!validation.ok) {
      return invalid(
        "sectorSelection.source",
        "Şirket profilinde kullanılabilir bir sektör bulunmuyor."
      );
    }
    const match = findSectorCatalogMatch(validation.label);
    return {
      ok: true,
      selection: {
        source: "COMPANY_PROFILE",
        catalogId: match?.id ?? null,
        label: validation.label,
      },
    };
  }

  if (source === "CUSTOM") {
    if (input?.catalogId !== null && input?.catalogId !== undefined) {
      return invalid(
        "sectorSelection.catalogId",
        "Özel sektör seçimi katalog kimliği taşıyamaz."
      );
    }
    const validation = validateCustomSectorLabel(input?.label);
    if (!validation.ok) {
      return {
        ok: false,
        issues: validation.issues.map((message) => ({
          path: "sectorSelection.label",
          message,
        })),
      };
    }
    return {
      ok: true,
      selection: {
        source: "CUSTOM",
        catalogId: null,
        label: validation.label,
      },
    };
  }

  if (!options.allowLegacy) {
    return invalid(
      "sectorSelection.source",
      "Legacy sektör kaynağı yeni seçimlerde kullanılamaz."
    );
  }
  const label = normalizeSectorLabel(input?.label);
  if (!label) {
    return invalid("sectorSelection.label", "Legacy sektör etiketi boş olamaz.");
  }
  const match = findSectorCatalogMatch(label);
  return {
    ok: true,
    selection: {
      source: "LEGACY",
      catalogId: match?.id ?? null,
      label,
    },
  };
}

export function buildJobSectorSelectionFromCompanyProfile(
  companyProfileSector: unknown
): JobSectorSelection | null {
  const validation = validateJobSectorSelection(
    { source: "COMPANY_PROFILE" },
    { companyProfileSector }
  );
  return validation.ok ? validation.selection : null;
}

export function buildCatalogJobSectorSelection(
  catalogId: unknown
): JobSectorSelection | null {
  const result = validateJobSectorSelection({ source: "CATALOG", catalogId });
  return result.ok ? result.selection : null;
}

export function buildCustomJobSectorSelection(
  label: unknown
): JobSectorSelectionValidationResult {
  return validateJobSectorSelection({ source: "CUSTOM", catalogId: null, label });
}

export function buildLegacyJobSectorSelection(
  label: unknown
): JobSectorSelection | null {
  const cleaned = normalizeSectorLabel(label);
  if (!cleaned) return null;
  const result = validateJobSectorSelection(
    { source: "LEGACY", label: cleaned },
    { allowLegacy: true }
  );
  return result.ok ? result.selection : null;
}

export function resolveIncomingJobSectorSelection({
  sectorSelection,
  legacySector,
  companyProfileSector,
}: {
  sectorSelection?: JobSectorSelectionInput | null;
  legacySector?: unknown;
  companyProfileSector?: unknown;
}): JobSectorSelectionValidationResult {
  if (sectorSelection) {
    return validateJobSectorSelection(sectorSelection, {
      companyProfileSector,
      allowLegacy: false,
    });
  }

  const legacyLabel = normalizeSectorLabel(legacySector);
  if (!legacyLabel) {
    return invalid("sectorSelection", "Sektör seçimi gereklidir.");
  }
  const catalogMatch = findSectorCatalogMatch(legacyLabel);
  if (catalogMatch) {
    return {
      ok: true,
      selection: {
        source: "CATALOG",
        catalogId: catalogMatch.id,
        label: catalogMatch.label,
      },
    };
  }
  return {
    ok: true,
    selection: {
      source: "LEGACY",
      catalogId: null,
      label: legacyLabel,
    },
  };
}

export type PersistedJobSectorEvidence = {
  sectorCatalogId?: unknown;
  sectorLabel?: unknown;
  sectorSource?: unknown;
  sectorNormalized?: unknown;
  draftInputJson?: unknown;
  scenarioBriefJson?: unknown;
  companyProfile?: { sector?: unknown } | null;
  companyProfileSector?: unknown;
};

export function resolvePersistedJobSectorSelection(
  evidence: PersistedJobSectorEvidence
): JobSectorSelection | null {
  const columnSelection = selectionFromPersistedParts({
    catalogId: evidence.sectorCatalogId,
    label: evidence.sectorLabel,
    source: evidence.sectorSource,
  });
  if (columnSelection) return columnSelection;

  const scenarioSnapshot = parseJsonObject(evidence.scenarioBriefJson);
  const draftSnapshot = parseJsonObject(evidence.draftInputJson);
  const snapshotSelection =
    selectionFromSnapshot(scenarioSnapshot?.sectorSelection) ??
    selectionFromSnapshot(draftSnapshot?.sectorSelection);
  if (snapshotSelection) return snapshotSelection;

  const legacyLabel =
    normalizeSectorLabel(scenarioSnapshot?.sector) ||
    normalizeSectorLabel(draftSnapshot?.sector);
  if (legacyLabel) return buildLegacyJobSectorSelection(legacyLabel);

  return buildJobSectorSelectionFromCompanyProfile(
    evidence.companyProfile?.sector ?? evidence.companyProfileSector
  );
}

export function resolveEffectiveJobSector(
  evidence: PersistedJobSectorEvidence
): string | null {
  return resolvePersistedJobSectorSelection(evidence)?.label ?? null;
}

export function jobSectorIdentity(selection: JobSectorSelection | null | undefined) {
  return selection
    ? {
        catalogId: selection.catalogId,
        label: normalizeSectorForGrouping(selection.label),
      }
    : null;
}

export function isSameJobSectorIdentity(
  left: JobSectorSelection | null | undefined,
  right: JobSectorSelection | null | undefined
) {
  const a = jobSectorIdentity(left);
  const b = jobSectorIdentity(right);
  return a?.catalogId === b?.catalogId && a?.label === b?.label;
}

export function isLegacyOtherSector(value: unknown) {
  const cleaned = normalizeSectorLabel(value).toLocaleLowerCase("tr-TR");
  return (
    cleaned === LEGACY_OTHER_SECTOR.toLocaleLowerCase("tr-TR") ||
    cleaned === "diğer"
  );
}

function selectionFromPersistedParts({
  catalogId,
  label,
  source,
}: {
  catalogId: unknown;
  label: unknown;
  source: unknown;
}): JobSectorSelection | null {
  const cleaned = normalizeSectorLabel(label);
  if (!cleaned) return null;
  const parsedSource = JOB_SECTOR_SOURCES.includes(source as JobSectorSource)
    ? (source as JobSectorSource)
    : "LEGACY";
  const catalog = sectorCatalogItemById(catalogId);
  if (parsedSource === "CATALOG") {
    return {
      source: "CATALOG",
      catalogId:
        catalog?.id ?? (typeof catalogId === "string" ? catalogId : null),
      label: cleaned,
    };
  }
  if (parsedSource === "CUSTOM") {
    return { source: "CUSTOM", catalogId: null, label: cleaned };
  }
  if (parsedSource === "COMPANY_PROFILE") {
    return {
      source: "COMPANY_PROFILE",
      catalogId:
        catalog?.id ?? (typeof catalogId === "string" ? catalogId : null),
      label: cleaned,
    };
  }
  return {
    source: "LEGACY",
    catalogId: catalog?.id ?? findSectorCatalogMatch(cleaned)?.id ?? null,
    label: cleaned,
  };
}

function selectionFromSnapshot(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return selectionFromPersistedParts({
    catalogId: record.catalogId,
    label: record.label,
    source: record.source,
  });
}

function parseJsonObject(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function invalid(path: string, message: string): JobSectorSelectionValidationResult {
  return { ok: false, issues: [{ path, message }] };
}
