export type ConfidenceLevel = "low" | "medium" | "high";

export type CompanyResearchSource = {
  title: string;
  url: string;
  domain: string;
  sourceType:
    | "official_website"
    | "linkedin"
    | "company_profile"
    | "news"
    | "job_board"
    | "other";
  evidenceFor: string[];
  snippet?: string;
  confidence: ConfidenceLevel;
};

export type CompanyResearchLifecycleStatus =
  | "idle"
  | "stale_rejected"
  | "queued"
  | "running"
  | "success"
  | "skipped"
  | "failed"
  | "incompatible";

export type CurrentCompanyIdentity = {
  displayName: string;
  normalizedName: string;
  source:
    | "form"
    | "company_profile"
    | "job_text"
    | "analysis_draft"
    | "company_description"
    | "source_line";
  confidence: ConfidenceLevel;
};

export type CurrentCompanyIdentityInput = {
  formCompanyName?: string | null;
  companyProfileName?: string | null;
  jobText?: string | null;
  analysisCompanyName?: string | null;
  companyDescription?: string | null;
  sourceLines?: Array<string | null | undefined>;
};

export type CompanyResearchResult = {
  status: "success" | "skipped" | "failed";
  jobAnalysisId?: string;
  companyNameInput: string;
  normalizedCompanyNameInput?: string;
  companyNameCanonical?: string;
  compatibilityStatus?: "compatible" | "incompatible" | "unknown";
  compatibilityReason?: string;
  officialWebsite?: string;
  linkedinUrl?: string;
  sector?: string;
  productType?: string;
  targetUsers?: string;
  companySummary?: string;
  businessModel?: string;
  employerType:
    | "direct_employer"
    | "staffing_recruiting"
    | "job_board_or_marketplace"
    | "agency_or_consultancy"
    | "unknown";
  isClientRoleLikely: boolean;
  clientRoleEvidence?: string[];
  confidence: ConfidenceLevel;
  uncertaintyNotes: string[];
  sources: CompanyResearchSource[];
  recommendedFormFields?: {
    sector?: string;
    productType?: string;
    targetUsers?: string;
    companyDescription?: string;
  };
  errorMessage?: string;
  promptVersion?: string;
  schemaVersion?: string;
  model?: string;
  latencyMs?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type FieldResolutionOption = {
  label: "job_text" | "company_research" | "manual" | "reconciled";
  displayLabel: string;
  value: string;
  sourceSummary?: string;
  confidence: ConfidenceLevel;
};

export type FieldResolution = {
  field:
    | "companyName"
    | "sector"
    | "productType"
    | "targetUsers"
    | "companyDescription"
    | "realWorkProblem"
    | "role"
    | "roleFamily"
    | "subSpecialization"
    | "seniority"
    | "roleSummary"
    | "successExpectation"
    | "responsibilities"
    | "requiredSkills"
    | "preferredSkills"
    | "technologies";
  currentValue?: string;
  options: FieldResolutionOption[];
  recommendedOption: FieldResolutionOption["label"];
  recommendationReason: string;
  conflictSeverity: "none" | "info" | "warning" | "critical";
  shouldAutoApply: boolean;
};

export type ReconciledJobContext = {
  status: "success" | "partial" | "skipped";
  jobAnalysisId?: string;
  normalizedCompanyNameInput?: string;
  compatibilityStatus?: CompanyResearchResult["compatibilityStatus"];
  roleContextType:
    | "own_company_product"
    | "client_role"
    | "staffing_or_marketplace_role"
    | "domain_unknown";
  finalSector?: string;
  finalProductType?: string;
  finalTargetUsers?: string;
  finalCompanyDescription?: string;
  finalRealWorkProblem?: string;
  scenarioGuardrails: string[];
  fieldSuggestions: Array<{
    field:
      | "sector"
      | "productType"
      | "targetUsers"
      | "companyDescription"
      | "realWorkProblem"
      | "roleSummary";
    currentValue?: string;
    suggestedValue?: string;
    source: "job_text" | "company_research" | "reconciliation";
    confidence: ConfidenceLevel;
    reason: string;
    shouldAutoApply: boolean;
  }>;
  fieldResolutions?: FieldResolution[];
  conflicts: Array<{
    field: string;
    jobTextSignal?: string;
    companyResearchSignal?: string;
    decision: string;
    severity: "info" | "warning" | "critical";
  }>;
  missingOrWeakAreas: string[];
  version: string;
};

const GENERIC_COMPANY_NAME_PATTERNS = [
  /^\s*(confidential|gizli|hidden|client|müşteri|musteri|our client|one of our clients)\s*$/i,
  /^\s*(company|firma|işveren|employer)\s*$/i,
];

export function resolveCurrentCompanyIdentity({
  formCompanyName,
  companyProfileName,
  jobText,
  analysisCompanyName,
  companyDescription,
  sourceLines = [],
}: CurrentCompanyIdentityInput): CurrentCompanyIdentity | null {
  const directCandidates: Array<{
    value?: string | null;
    source: CurrentCompanyIdentity["source"];
    confidence: ConfidenceLevel;
  }> = [
    { value: formCompanyName, source: "form", confidence: "high" },
    { value: companyProfileName, source: "company_profile", confidence: "high" },
  ];

  for (const candidate of directCandidates) {
    const identity = identityFromCandidate(
      candidate.value,
      candidate.source,
      candidate.confidence
    );
    if (identity) return identity;
  }

  const jobTextIdentity = identityFromCandidate(
    extractCompanyNameFromText(jobText),
    "job_text",
    "medium"
  );
  if (jobTextIdentity) return jobTextIdentity;

  const draftIdentity = identityFromCandidate(
    analysisCompanyName,
    "analysis_draft",
    "high"
  );
  if (draftIdentity) return draftIdentity;

  const descriptionIdentity = identityFromCandidate(
    extractCompanyNameFromText(companyDescription),
    "company_description",
    "medium"
  );
  if (descriptionIdentity) return descriptionIdentity;

  for (const line of sourceLines) {
    const sourceLineIdentity = identityFromCandidate(
      extractCompanyNameFromText(line),
      "source_line",
      "medium"
    );
    if (sourceLineIdentity) return sourceLineIdentity;
  }

  return null;
}

export function normalizeCompanyName(name: string | null | undefined): string {
  return cleanCompanyName(name)
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^\p{L}\p{N}\s.]/gu, " ")
    .replace(/\b(a\.?\s*s\.?|anonim sirketi|limited sirketi|limited|ltd|ltd sti|inc|llc|co|company|corp|corporation|gmbh|sirketi)\b/g, " ")
    .replace(/[.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanCompanyName(value: string | null | undefined) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function isResearchableCompanyName(companyName: string | null | undefined) {
  const cleaned = cleanCompanyName(companyName);
  if (!cleaned || cleaned.length < 2) return false;
  if (isMissingCompanyValue(cleaned)) return false;
  return !GENERIC_COMPANY_NAME_PATTERNS.some((pattern) => pattern.test(cleaned));
}

export function isResearchCompatibleWithCurrentCompany(
  currentCompanyName: string | null | undefined,
  research: Pick<
    CompanyResearchResult,
    | "companyNameInput"
    | "companyNameCanonical"
    | "officialWebsite"
    | "linkedinUrl"
    | "sources"
  >
): boolean {
  const current = normalizeCompanyName(currentCompanyName);
  if (!current) return false;
  const canonical = normalizeCompanyName(
    research.companyNameCanonical || research.companyNameInput
  );
  const input = normalizeCompanyName(research.companyNameInput);
  if (
    normalizedNamesOverlap(current, canonical) ||
    normalizedNamesOverlap(current, input)
  ) {
    return true;
  }
  const urls = [
    research.officialWebsite,
    research.linkedinUrl,
    ...(research.sources ?? []).flatMap((source) => [
      source.url,
      source.domain,
      source.title,
    ]),
  ].filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return urls.some((url) => sourceLooksCompatibleWithCompany({ current, url }));
}

export function ensureResearchCompatibility(
  currentCompanyName: string | null | undefined,
  research: CompanyResearchResult
): CompanyResearchResult {
  const normalizedCurrent = normalizeCompanyName(currentCompanyName);
  const normalizedInput = normalizeCompanyName(research.companyNameInput);
  const compatible = isResearchCompatibleWithCurrentCompany(
    normalizedCurrent || currentCompanyName,
    research
  );
  const nextStatus: CompanyResearchResult["compatibilityStatus"] = compatible
    ? "compatible"
    : normalizedCurrent
      ? "incompatible"
      : "unknown";
  const reason =
    nextStatus === "compatible"
      ? "company_identity_match"
      : nextStatus === "incompatible"
        ? `company_identity_mismatch: current=${normalizedCurrent}, research=${
            normalizeCompanyName(research.companyNameCanonical || research.companyNameInput) ||
            normalizedInput ||
            "unknown"
          }`
        : "company_identity_unknown";
  return {
    ...research,
    normalizedCompanyNameInput:
      research.normalizedCompanyNameInput || normalizedInput,
    compatibilityStatus: nextStatus,
    compatibilityReason: research.compatibilityReason ?? reason,
    updatedAt: research.updatedAt ?? new Date().toISOString(),
  };
}

function identityFromCandidate(
  value: string | null | undefined,
  source: CurrentCompanyIdentity["source"],
  confidence: ConfidenceLevel
): CurrentCompanyIdentity | null {
  const displayName = cleanCompanyName(value);
  if (!isResearchableCompanyName(displayName)) return null;
  const normalizedName = normalizeCompanyName(displayName);
  if (!normalizedName) return null;
  return { displayName, normalizedName, source, confidence };
}

function isMissingCompanyValue(value: string) {
  return /^(eksik|missing|unknown|belirsiz|belirtilmemis|belirtilmemiş|yok|n\/a|na|-+)$/i.test(
    value.trim()
  );
}

function extractCompanyNameFromText(value: string | null | undefined) {
  const text = cleanCompanyName(value);
  if (!text) return "";
  const lines = text
    .split(/\r?\n/)
    .map((line) => cleanCompanyName(line.replace(/^[•*\-\u2022\s]+/, "")))
    .filter(Boolean)
    .slice(0, 80);

  for (const line of lines) {
    const labelled = line.match(
      /^(?:firma|şirket|sirket|company|kurum|işveren|isveren|employer)\s*[:：-]\s*(.+)$/i
    )?.[1];
    const labelledName = cleanCompanyName(labelled);
    if (isResearchableCompanyName(labelledName)) {
      return trimCompanyCandidate(labelledName);
    }
  }

  for (const line of lines) {
    const candidate = extractOrganizationLikePhrase(line);
    if (candidate) return candidate;
  }

  return extractOrganizationLikePhrase(text);
}

function extractOrganizationLikePhrase(text: string) {
  const trimmed = cleanCompanyName(text);
  if (!trimmed) return "";
  const compact = trimmed.length > 180 ? trimmed.slice(0, 180) : trimmed;
  const match = compact.match(
    /\b([A-ZÇĞİÖŞÜ0-9][\p{L}\p{N}.&'/-]*(?:\s+(?:\([^)]+\)|[A-ZÇĞİÖŞÜ0-9][\p{L}\p{N}.&'/-]*|Savunma|Sistem|Sistemleri|Sektör|Sektor|Teknoloji|Teknolojileri|Bilişim|Bilisim|Başkanlığı|Baskanligi)){0,10}\s+(?:A\.?\s*Ş\.?|Anonim Şirketi|Limited|Ltd\.?|Inc\.?|LLC|Holding|Group|Corporation|Bilişim|Bilisim|Teknoloji|Teknolojileri|Technologies|Systems|Sistemleri|Başkanlığı|Baskanligi|Bankası|Bankasi)(?:\s+\([^)]+\))?(?:\s+(?:Sektör|Sektor)\s+(?:Başkanlığı|Baskanligi))?)/u
  );
  if (!match?.[1]) return "";
  return trimCompanyCandidate(match[1]);
}

function trimCompanyCandidate(value: string) {
  return cleanCompanyName(value)
    .replace(/\s+(?:için|icin|hiring|arıyor|ariyor|ilanı|ilani).*$/i, "")
    .replace(/[.,;:]+$/g, "")
    .trim();
}

function normalizedNamesOverlap(a: string, b: string) {
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const aTokens = significantCompanyTokens(a);
  const bTokens = significantCompanyTokens(b);
  if (!aTokens.length || !bTokens.length) return false;
  return aTokens.some((token) => bTokens.includes(token));
}

function significantCompanyTokens(value: string) {
  return normalizeCompanyName(value)
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3)
    .filter(
      (token) =>
        ![
          "savunma",
          "sistem",
          "sistemleri",
          "teknolojileri",
          "sektor",
          "baskanligi",
          "teknoloji",
          "technology",
          "systems",
          "group",
          "holding",
        ].includes(token)
    );
}

function sourceLooksCompatibleWithCompany({
  current,
  url,
}: {
  current: string;
  url: string;
}) {
  const normalizedUrl = normalizeCompanyName(url.replace(/^https?:\/\//i, ""));
  if (!normalizedUrl) return false;
  const tokens = significantCompanyTokens(current);
  if (!tokens.length) return false;
  return tokens.some((token) => normalizedUrl.includes(token));
}
