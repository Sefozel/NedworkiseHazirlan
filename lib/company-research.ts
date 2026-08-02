import { resolveAiScenarioApiKey } from "@/lib/ai-scenario-generation/env";
import {
  recordAiDebugPayloadEvent,
  toAiDebugError,
} from "@/lib/ai-debug-payloads";
import { getNedaOpenAiLanePolicy } from "@/lib/openai-model-policy";

export const COMPANY_RESEARCH_PROMPT_VERSION = "company-research-v1";
export const COMPANY_RESEARCH_SCHEMA_VERSION = "company-research-result-v1";
export const CONTEXT_RECONCILIATION_VERSION = "context-reconciliation-v1";

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";
const DEFAULT_COMPANY_RESEARCH_TIMEOUT_MS = 30_000;

const CLIENT_ROLE_PATTERNS = [
  /\bone of our clients?\b/i,
  /\bfor our clients?\b/i,
  /\bclient is seeking\b/i,
  /\bwe are hiring for (?:a|an|our) client\b/i,
  /\bconfidential client\b/i,
  /\bon behalf of\b/i,
  /\bfor a hidden client\b/i,
  /\bmusterimiz icin\b/i,
  /\bmüşterimiz için\b/i,
  /\bbir musterimiz\b/i,
  /\bbir müşterimiz\b/i,
];

const GENERIC_COMPANY_NAME_PATTERNS = [
  /^\s*(confidential|gizli|hidden|client|müşteri|musteri|our client|one of our clients)\s*$/i,
  /^\s*(company|firma|işveren|employer)\s*$/i,
];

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

export type ConfidenceLevel = "low" | "medium" | "high";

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

export type CompanyResearchInput = {
  jobAnalysisId?: string | null;
  companyName?: string | null;
  website?: string | null;
  linkedinUrl?: string | null;
  jobText: string;
  env?: Partial<NodeJS.ProcessEnv>;
  fetchImpl?: typeof fetch;
  now?: () => number;
};

export type ReconcileContextInput = {
  jobAnalysisId?: string | null;
  jobText: string;
  currentValues: {
    companyName?: string | null;
    sector?: string | null;
    productType?: string | null;
    targetUsers?: string | null;
    companyDescription?: string | null;
    realWorkProblem?: string | null;
    roleSummary?: string | null;
  };
  companyResearch?: CompanyResearchResult | null;
};

export async function researchCompanyContext({
  jobAnalysisId,
  companyName,
  website,
  linkedinUrl,
  jobText,
  env = process.env,
  fetchImpl = fetch,
  now = Date.now,
}: CompanyResearchInput): Promise<CompanyResearchResult> {
  const companyNameInput = cleanCompanyName(companyName);
  if (!isResearchableCompanyName(companyNameInput)) {
    return skippedResearch(companyNameInput, [
      "Company identity is missing, confidential or too generic for reliable web research.",
    ], jobAnalysisId ?? undefined);
  }

  const apiKey = resolveAiScenarioApiKey(env);
  if (!apiKey) {
    return skippedResearch(companyNameInput, [
      "OpenAI API key is not configured server-side.",
    ], jobAnalysisId ?? undefined);
  }

  const lanePolicy = getNedaOpenAiLanePolicy("COMPANY_RESEARCH");
  const model = lanePolicy.model;
  const timeoutMs = positiveInt(
    env.COMPANY_RESEARCH_TIMEOUT_MS,
    DEFAULT_COMPANY_RESEARCH_TIMEOUT_MS
  );
  const startedAt = now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const requestMessages = buildCompanyResearchMessages({
    companyName: companyNameInput,
    website: website ?? "",
    linkedinUrl: linkedinUrl ?? "",
    jobText,
  });
  const requestPayload = {
    model,
    store: false,
    input: requestMessages,
    reasoning: {
      effort: lanePolicy.reasoningEffort,
    },
    tools: [{ type: "web_search" }],
    tool_choice: "required",
    max_output_tokens: 4000,
    text: {
      format: {
        type: "json_schema",
        name: "neda_company_research_result",
        schema: COMPANY_RESEARCH_OUTPUT_JSON_SCHEMA,
        strict: true,
      },
    },
  };
  const debugBase = {
    stage: "company_research" as const,
    provider: "openai" as const,
    model,
    jobAnalysisId: jobAnalysisId ?? undefined,
    draftAnalysisId: jobAnalysisId ?? undefined,
    requestPayload,
    requestMessages,
    metadata: {
      companyName: companyNameInput,
      source: website || linkedinUrl ? "company_link" : "company_name",
    },
  };

  try {
    const response = await fetchImpl(OPENAI_RESPONSES_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestPayload),
    });
    const payload = await safeReadJson(response);
    if (!response.ok) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: {
          message:
            openAiErrorMessage(payload) ??
            `OpenAI company research failed with status ${response.status}.`,
          code: String(response.status),
          details: payload,
        },
      });
      return failedResearch({
        companyNameInput,
        jobAnalysisId: jobAnalysisId ?? undefined,
        message: openAiErrorMessage(payload) ?? `OpenAI company research failed with status ${response.status}.`,
        model,
        latencyMs: now() - startedAt,
      });
    }

    const text = extractResponseText(payload);
    if (!text) {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: {
          message: "OpenAI company research response did not include output text.",
          code: "OPENAI_OUTPUT_MISSING",
        },
      });
      return failedResearch({
        companyNameInput,
        jobAnalysisId: jobAnalysisId ?? undefined,
        message: "OpenAI company research response did not include output text.",
        model,
        latencyMs: now() - startedAt,
      });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(stripJsonMarkdownFence(text));
    } catch {
      recordAiDebugPayloadEvent({
        ...debugBase,
        status: "failed",
        responseRaw: payload,
        responseParsed: text,
        completedAt: new Date().toISOString(),
        durationMs: now() - startedAt,
        error: {
          message: "OpenAI company research output was not valid JSON.",
          code: "INVALID_JSON",
        },
      });
      return failedResearch({
        companyNameInput,
        jobAnalysisId: jobAnalysisId ?? undefined,
        message: "OpenAI company research output was not valid JSON.",
        model,
        latencyMs: now() - startedAt,
      });
    }

    const normalized = normalizeCompanyResearchResult({
      raw: parsed,
      jobAnalysisId: jobAnalysisId ?? undefined,
      companyNameInput,
      model,
      latencyMs: now() - startedAt,
      jobText,
    });
    const compatible = applyCompanyResearchCompatibility(normalized, companyNameInput);
    recordAiDebugPayloadEvent({
      ...debugBase,
      status: compatible.status === "failed" ? "failed" : "success",
      responseRaw: payload,
      responseParsed: parsed,
      normalizedOutput: compatible,
      completedAt: new Date().toISOString(),
      durationMs: now() - startedAt,
      metadata: {
        ...debugBase.metadata,
        warningCount: compatible.uncertaintyNotes.length,
        warnings: compatible.uncertaintyNotes,
      },
    });
    return compatible;
  } catch (error) {
    recordAiDebugPayloadEvent({
      ...debugBase,
      status: "failed",
      completedAt: new Date().toISOString(),
      durationMs: now() - startedAt,
      error: toAiDebugError(error),
    });
    return failedResearch({
      companyNameInput,
      jobAnalysisId: jobAnalysisId ?? undefined,
      message:
        error instanceof Error && error.name === "AbortError"
          ? "OpenAI company research timed out."
          : error instanceof Error
            ? sanitizeErrorText(error.message)
            : "OpenAI company research failed.",
      model,
      latencyMs: now() - startedAt,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export function reconcileJobAndCompanyContext({
  jobAnalysisId,
  jobText,
  currentValues,
  companyResearch,
}: ReconcileContextInput): ReconciledJobContext {
  const compatibleResearch = companyResearch
    ? ensureResearchCompatibility(currentValues.companyName, companyResearch)
    : null;
  if (
    !compatibleResearch ||
    compatibleResearch.status === "skipped" ||
    compatibleResearch.compatibilityStatus === "incompatible"
  ) {
    return {
      jobAnalysisId: jobAnalysisId ?? compatibleResearch?.jobAnalysisId,
      status: "skipped",
      normalizedCompanyNameInput:
        compatibleResearch?.normalizedCompanyNameInput ??
        normalizeCompanyName(currentValues.companyName ?? ""),
      compatibilityStatus: compatibleResearch?.compatibilityStatus ?? "unknown",
      roleContextType: "domain_unknown",
      scenarioGuardrails: [
        "Company context is not verified for this analysis; avoid domain-specific assumptions not present in the job post.",
        "Use the current job post responsibilities and required skills as the primary scenario scope.",
      ],
      fieldSuggestions: [],
      fieldResolutions: [],
      conflicts: [],
      missingOrWeakAreas: ["company_research"],
      version: CONTEXT_RECONCILIATION_VERSION,
    };
  }

  companyResearch = compatibleResearch;
  const clientEvidence = detectClientRoleEvidence(jobText);
  const isClientRoleLikely =
    companyResearch.isClientRoleLikely || clientEvidence.length > 0;
  const employerType = companyResearch.employerType;
  const staffingOrMarketplace =
    employerType === "staffing_recruiting" ||
    employerType === "job_board_or_marketplace";
  const lowConfidence = companyResearch.confidence === "low" || companyResearch.status !== "success";

  let roleContextType: ReconciledJobContext["roleContextType"];
  if (lowConfidence) {
    roleContextType = "domain_unknown";
  } else if (staffingOrMarketplace && isClientRoleLikely) {
    roleContextType = "client_role";
  } else if (staffingOrMarketplace) {
    roleContextType = "staffing_or_marketplace_role";
  } else if (employerType === "direct_employer" && !isClientRoleLikely) {
    roleContextType = "own_company_product";
  } else {
    roleContextType = "domain_unknown";
  }

  const scenarioGuardrails = guardrailsForRoleContext(roleContextType);
  const finalRealWorkProblem =
    roleContextType === "client_role"
      ? synthesizeClientRoleWorkProblem(jobText)
      : currentValues.realWorkProblem?.trim() || undefined;
  const fieldSuggestions = buildFieldSuggestions({
    currentValues,
    companyResearch,
    roleContextType,
    finalRealWorkProblem,
  });
  const fieldResolutions = buildFieldResolutions({
    currentValues,
    companyResearch,
    roleContextType,
    finalRealWorkProblem,
  });
  const conflicts = buildConflicts({
    currentValues,
    companyResearch,
    clientEvidence,
    roleContextType,
  });

  return {
    jobAnalysisId: jobAnalysisId ?? companyResearch.jobAnalysisId,
    status: companyResearch.status === "success" ? "success" : "partial",
    normalizedCompanyNameInput: companyResearch.normalizedCompanyNameInput,
    compatibilityStatus: companyResearch.compatibilityStatus ?? "unknown",
    roleContextType,
    finalSector: chooseFinalValue(currentValues.sector, companyResearch.recommendedFormFields?.sector ?? companyResearch.sector),
    finalProductType: chooseFinalValue(currentValues.productType, companyResearch.recommendedFormFields?.productType ?? companyResearch.productType),
    finalTargetUsers: chooseFinalValue(currentValues.targetUsers, companyResearch.recommendedFormFields?.targetUsers ?? companyResearch.targetUsers),
    finalCompanyDescription: chooseFinalValue(
      currentValues.companyDescription,
      companyResearch.recommendedFormFields?.companyDescription ?? companyResearch.companySummary
    ),
    finalRealWorkProblem,
    scenarioGuardrails,
    fieldSuggestions,
    fieldResolutions,
    conflicts,
    missingOrWeakAreas: missingOrWeakAreas(companyResearch, roleContextType),
    version: CONTEXT_RECONCILIATION_VERSION,
  };
}

export function detectClientRoleEvidence(jobText: string) {
  const text = jobText || "";
  return CLIENT_ROLE_PATTERNS
    .filter((pattern) => pattern.test(text))
    .map((pattern) => {
      const match = text.match(pattern);
      return match?.[0] ?? pattern.source;
    });
}

export function isResearchableCompanyName(companyName: string | null | undefined) {
  const cleaned = cleanCompanyName(companyName);
  if (!cleaned || cleaned.length < 2) return false;
  if (isMissingCompanyValue(cleaned)) return false;
  return !GENERIC_COMPANY_NAME_PATTERNS.some((pattern) => pattern.test(cleaned));
}

export function cleanCompanyName(value: string | null | undefined) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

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
    const identity = identityFromCandidate(candidate.value, candidate.source, candidate.confidence);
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
  const cleaned = cleanCompanyName(name)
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
  return cleaned;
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
    if (isResearchableCompanyName(labelledName)) return trimCompanyCandidate(labelledName);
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
    ...(research.sources ?? []).flatMap((source) => [source.url, source.domain, source.title]),
  ].filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return urls.some((url) =>
    sourceLooksCompatibleWithCompany({
      current,
      canonical,
      input,
      url,
    })
  );
}

function applyCompanyResearchCompatibility(
  research: CompanyResearchResult,
  currentCompanyName: string
): CompanyResearchResult {
  const checked = ensureResearchCompatibility(currentCompanyName, research);
  if (checked.compatibilityStatus !== "incompatible") return checked;
  return {
    ...checked,
    status: "skipped",
    confidence: "low",
    recommendedFormFields: undefined,
    uncertaintyNotes: uniqueStrings([
      ...checked.uncertaintyNotes,
      checked.compatibilityReason ??
        "company_identity_mismatch: company research did not match the current company.",
    ]),
  };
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
  canonical,
  input,
  url,
}: {
  current: string;
  canonical: string;
  input: string;
  url: string;
}) {
  const normalizedUrl = normalizeCompanyName(url.replace(/^https?:\/\//i, ""));
  if (!normalizedUrl) return false;
  const tokens = significantCompanyTokens(current);
  if (!tokens.length) return false;
  if (/linkedin\s+com/.test(normalizedUrl)) {
    return tokens.some((token) => normalizedUrl.includes(token));
  }
  return tokens.some((token) => normalizedUrl.includes(token));
}

function buildCompanyResearchMessages({
  companyName,
  website,
  linkedinUrl,
  jobText,
}: {
  companyName: string;
  website: string;
  linkedinUrl: string;
  jobText: string;
}) {
  return [
    {
      role: "system",
      content:
        "You are a company research analyst for a hiring assessment product. Use web search. Prioritize official company website, official LinkedIn/company profiles, official product pages, and credible company profiles. Avoid low-quality scraper pages unless no better source exists. You are not evaluating the candidate. You are only identifying the company/product/sector context and whether the role appears to be direct-employer or client/staffing/marketplace based. Return only valid JSON matching the requested schema.",
    },
    {
      role: "user",
      content: [
        `Company name:\n${companyName}`,
        `Optional existing website:\n${website || ""}`,
        `Optional existing LinkedIn:\n${linkedinUrl || ""}`,
        `Job post text:\n${jobText}`,
        [
          "Research questions:",
          "1. What does this company actually do?",
          "2. What sector/category best describes it?",
          "3. What product or service does it offer?",
          "4. Who are its target users/customers?",
          "5. Is it a direct employer, staffing/recruiting company, agency/consultancy, job board, marketplace, or unknown?",
          "6. Does the job post appear to be for the company's own product or for a hidden/client company?",
        ].join("\n"),
      ].join("\n\n"),
    },
  ];
}

function normalizeCompanyResearchResult({
  raw,
  jobAnalysisId,
  companyNameInput,
  model,
  latencyMs,
  jobText,
}: {
  raw: unknown;
  jobAnalysisId?: string;
  companyNameInput: string;
  model: string;
  latencyMs: number;
  jobText: string;
}): CompanyResearchResult {
  const record = isRecord(raw) ? raw : {};
  const employerType = normalizeEmployerType(record.employerType);
  const clientRoleEvidence = arrayOfStrings(record.clientRoleEvidence);
  const localClientEvidence = detectClientRoleEvidence(jobText);
  const now = new Date().toISOString();
  return {
    status: "success",
    jobAnalysisId,
    companyNameInput,
    normalizedCompanyNameInput: normalizeCompanyName(companyNameInput),
    companyNameCanonical: stringValue(record.companyNameCanonical),
    compatibilityStatus: "unknown",
    officialWebsite: stringValue(record.officialWebsite),
    linkedinUrl: stringValue(record.linkedinUrl),
    sector: stringValue(record.sector),
    productType: stringValue(record.productType),
    targetUsers: stringValue(record.targetUsers),
    companySummary: stringValue(record.companySummary),
    businessModel: stringValue(record.businessModel),
    employerType,
    isClientRoleLikely:
      booleanValue(record.isClientRoleLikely) ||
      Boolean(localClientEvidence.length),
    clientRoleEvidence: uniqueStrings([
      ...clientRoleEvidence,
      ...localClientEvidence,
    ]),
    confidence: normalizeConfidence(record.confidence),
    uncertaintyNotes: arrayOfStrings(record.uncertaintyNotes),
    sources: arrayOfRecords(record.sources)
      .map(normalizeSource)
      .filter((source): source is CompanyResearchSource => Boolean(source)),
    recommendedFormFields: normalizeCompanyResearchFormFields({
      rawFields: isRecord(record.recommendedFormFields)
        ? {
            sector: stringValue(record.recommendedFormFields.sector),
            productType: stringValue(record.recommendedFormFields.productType),
            targetUsers: stringValue(record.recommendedFormFields.targetUsers),
            companyDescription: stringValue(
              record.recommendedFormFields.companyDescription
            ),
          }
        : {},
      research: {
        sector: stringValue(record.sector),
        productType: stringValue(record.productType),
        targetUsers: stringValue(record.targetUsers),
        companySummary: stringValue(record.companySummary),
        employerType,
        companyNameCanonical: stringValue(record.companyNameCanonical),
        isClientRoleLikely:
          booleanValue(record.isClientRoleLikely) ||
          Boolean(localClientEvidence.length),
      },
    }),
    promptVersion: COMPANY_RESEARCH_PROMPT_VERSION,
    schemaVersion: COMPANY_RESEARCH_SCHEMA_VERSION,
    model,
    latencyMs,
    createdAt: now,
    updatedAt: now,
  };
}

function skippedResearch(
  companyNameInput: string,
  notes: string[],
  jobAnalysisId?: string
): CompanyResearchResult {
  const now = new Date().toISOString();
  return {
    status: "skipped",
    jobAnalysisId,
    companyNameInput,
    normalizedCompanyNameInput: normalizeCompanyName(companyNameInput),
    compatibilityStatus: normalizeCompanyName(companyNameInput)
      ? "unknown"
      : "incompatible",
    employerType: "unknown",
    isClientRoleLikely: false,
    confidence: "low",
    uncertaintyNotes: notes,
    sources: [],
    promptVersion: COMPANY_RESEARCH_PROMPT_VERSION,
    schemaVersion: COMPANY_RESEARCH_SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
  };
}

function failedResearch({
  companyNameInput,
  jobAnalysisId,
  message,
  model,
  latencyMs,
}: {
  companyNameInput: string;
  jobAnalysisId?: string;
  message: string;
  model: string;
  latencyMs: number;
}): CompanyResearchResult {
  const now = new Date().toISOString();
  return {
    status: "failed",
    jobAnalysisId,
    companyNameInput,
    normalizedCompanyNameInput: normalizeCompanyName(companyNameInput),
    compatibilityStatus: "unknown",
    employerType: "unknown",
    isClientRoleLikely: false,
    confidence: "low",
    uncertaintyNotes: [message],
    sources: [],
    errorMessage: sanitizeErrorText(message),
    promptVersion: COMPANY_RESEARCH_PROMPT_VERSION,
    schemaVersion: COMPANY_RESEARCH_SCHEMA_VERSION,
    model,
    latencyMs,
    createdAt: now,
    updatedAt: now,
  };
}

function normalizeCompanyResearchFormFields({
  rawFields,
  research,
}: {
  rawFields: NonNullable<CompanyResearchResult["recommendedFormFields"]>;
  research: {
    sector?: string;
    productType?: string;
    targetUsers?: string;
    companySummary?: string;
    employerType: CompanyResearchResult["employerType"];
    companyNameCanonical?: string;
    isClientRoleLikely: boolean;
  };
}): CompanyResearchResult["recommendedFormFields"] {
  const combinedSector = [
    rawFields.sector,
    research.sector,
    research.productType,
    research.companySummary,
    research.employerType,
  ]
    .filter(Boolean)
    .join(" ");
  const isRecruitingMarketplace =
    research.employerType === "staffing_recruiting" ||
    research.employerType === "job_board_or_marketplace" ||
    /recruit|staffing|job\s*board|marketplace|job\s*feed|hr\s*tech|talent|contract|gig/i.test(
      combinedSector
    );

  if (isRecruitingMarketplace) {
    const companyName = research.companyNameCanonical || "Bu platform";
    return {
      sector: "HR Tech / Recruitment / Job Marketplace",
      productType: "AI-curated contract, gig ve AI training job feed",
      targetUsers:
        "Remote contract iş arayan AI/ML uzmanları, AI training contractor’ları ve kaynak iş platformu/ATS partnerleri",
      companyDescription: `${companyName}, contract, gig, AI training ve senior technical contract rollerini ücret bilgisi açık şekilde toplayan AI-curated job feed platformudur. Adayları doğrudan kaynak başvuru sistemlerine yönlendirir.${
        research.isClientRoleLikely
          ? " Bu ilan, platform üzerinden müşteri/client tarafındaki bir rol için yayınlanmış görünüyor."
          : ""
      }`,
    };
  }

  return {
    sector: rawFields.sector ?? research.sector,
    productType: rawFields.productType ?? research.productType,
    targetUsers: rawFields.targetUsers ?? research.targetUsers,
    companyDescription: rawFields.companyDescription ?? research.companySummary,
  };
}

function guardrailsForRoleContext(
  roleContextType: ReconciledJobContext["roleContextType"]
) {
  if (roleContextType === "client_role") {
    return [
      "İlan sahibi platformun kendi ürününü geliştirdiğini varsayma; ilan metni açıkça söylemiyorsa senaryoyu müşteri/client rolü üzerinden kur.",
      "Teknik değerlendirme senaryosu, ilan metnindeki Machine Learning Engineer sorumluluklarına dayanmalı.",
      "Firma araştırması yalnızca işveren/platform bağlamı için kullanılmalı.",
      "Domain belirsizse müşteri deneyimi veya operasyonel verimlilik gibi domain-agnostic production ML/MLOps problemi kullan.",
    ];
  }
  if (roleContextType === "staffing_or_marketplace_role") {
    return [
      "The posting company appears to be staffing, recruiting, marketplace or job-feed context; avoid assuming the product domain is the candidate's target system unless explicit in the job post.",
      "Use role responsibilities from the job post as the primary scenario domain.",
    ];
  }
  if (roleContextType === "domain_unknown") {
    return [
      "Company context is low confidence; avoid domain-specific assumptions not present in the job post.",
      "Use a domain-agnostic scenario based on role responsibilities, skills and approved evaluation plan.",
    ];
  }
  return [
    "Company product/domain may be used only when it is supported by company research or explicit job-post evidence.",
  ];
}

function buildFieldSuggestions({
  currentValues,
  companyResearch,
  roleContextType,
  finalRealWorkProblem,
}: {
  currentValues: ReconcileContextInput["currentValues"];
  companyResearch: CompanyResearchResult;
  roleContextType: ReconciledJobContext["roleContextType"];
  finalRealWorkProblem?: string;
}): ReconciledJobContext["fieldSuggestions"] {
  const recommendations = companyResearch.recommendedFormFields ?? {};
  const fields: ReconciledJobContext["fieldSuggestions"] = [];
  pushSuggestion(fields, "sector", currentValues.sector, recommendations.sector ?? companyResearch.sector, companyResearch.confidence, "Company research category/sector.");
  pushSuggestion(fields, "productType", currentValues.productType, recommendations.productType ?? companyResearch.productType, companyResearch.confidence, "Company research product or service description.");
  pushSuggestion(fields, "targetUsers", currentValues.targetUsers, recommendations.targetUsers ?? companyResearch.targetUsers, companyResearch.confidence, "Company research target users/customers.");
  pushSuggestion(fields, "companyDescription", currentValues.companyDescription, recommendations.companyDescription ?? companyResearch.companySummary, companyResearch.confidence, "Company research summary from public sources.");
  if (roleContextType === "client_role") {
    fields.push({
      field: "realWorkProblem",
      currentValue: currentValues.realWorkProblem?.trim() || undefined,
      suggestedValue: finalRealWorkProblem,
      source: "reconciliation",
      confidence: "high",
      reason:
        "Job post indicates a likely client role; keep the real work problem anchored to client-side responsibilities in the job post.",
      shouldAutoApply: !currentValues.realWorkProblem?.trim(),
    });
  }
  return fields;
}

function buildFieldResolutions({
  currentValues,
  companyResearch,
  roleContextType,
  finalRealWorkProblem,
}: {
  currentValues: ReconcileContextInput["currentValues"];
  companyResearch: CompanyResearchResult;
  roleContextType: ReconciledJobContext["roleContextType"];
  finalRealWorkProblem?: string;
}): FieldResolution[] {
  const sourceSummary = sourceSummaryFor(companyResearch);
  const researchFields = companyResearch.recommendedFormFields ?? {};
  const resolutions: FieldResolution[] = [];

  resolutions.push(
    buildResolution({
      field: "companyName",
      currentValue: currentValues.companyName,
      jobTextValue: currentValues.companyName,
      researchValue:
        companyResearch.companyNameCanonical ?? companyResearch.companyNameInput,
      researchSourceSummary: sourceSummary,
      recommendedOption: currentValues.companyName?.trim()
        ? "job_text"
        : "company_research",
      recommendationReason:
        "Firma adı hesap/profil veya ilan metninden geliyorsa korunur; eksikse araştırmadaki canonical ad önerilir.",
      companyResearch,
      companyField: false,
    })
  );
  resolutions.push(
    buildResolution({
      field: "sector",
      currentValue: currentValues.sector,
      jobTextValue: currentValues.sector,
      researchValue: researchFields.sector ?? companyResearch.sector,
      researchSourceSummary: sourceSummary,
      recommendedOption: companyResearch.confidence === "low" ? "job_text" : "company_research",
      recommendationReason:
        "Bu alan firma sektörünü anlatır. İlan metnindeki genel teknoloji ifadesi müşteri/client rolü veya pazarlama dili olabilir; şirket araştırması firma bağlamı için daha güçlü kaynaktır.",
      companyResearch,
      companyField: true,
    })
  );
  resolutions.push(
    buildResolution({
      field: "productType",
      currentValue: currentValues.productType,
      jobTextValue: currentValues.productType,
      researchValue: researchFields.productType ?? companyResearch.productType,
      researchSourceSummary: sourceSummary,
      recommendedOption: companyResearch.confidence === "low" ? "job_text" : "company_research",
      recommendationReason:
        "Ürün tipi posting company/platform bağlamını anlatır; teknik rol gereksinimleri job text'te kalır.",
      companyResearch,
      companyField: true,
    })
  );
  resolutions.push(
    buildResolution({
      field: "targetUsers",
      currentValue: currentValues.targetUsers,
      jobTextValue: currentValues.targetUsers,
      researchValue: researchFields.targetUsers ?? companyResearch.targetUsers,
      researchSourceSummary: sourceSummary,
      recommendedOption: companyResearch.confidence === "low" ? "job_text" : "company_research",
      recommendationReason:
        "Hedef kullanıcı/company customer bağlamı şirket araştırmasından daha güvenilir okunur.",
      companyResearch,
      companyField: true,
    })
  );
  resolutions.push(
    buildResolution({
      field: "companyDescription",
      currentValue: currentValues.companyDescription,
      jobTextValue: currentValues.companyDescription,
      researchValue:
        researchFields.companyDescription ?? companyResearch.companySummary,
      researchSourceSummary: sourceSummary,
      recommendedOption: companyResearch.confidence === "low" ? "job_text" : "company_research",
      recommendationReason:
        "Firma açıklaması rolün teknik özetinden ayrıdır; public şirket kaynakları burada daha güçlü sinyaldir.",
      companyResearch,
      companyField: true,
    })
  );
  resolutions.push(
    buildResolution({
      field: "realWorkProblem",
      currentValue: currentValues.realWorkProblem,
      jobTextValue: currentValues.realWorkProblem,
      reconciledValue: finalRealWorkProblem,
      researchSourceSummary: "İlan metni teknik sorumlulukları + şirket araştırması guardrail'i",
      recommendedOption: roleContextType === "client_role" ? "reconciled" : "job_text",
      recommendationReason:
        "Gerçek iş problemi, teknik sorumlulukları job text'ten; domain/işveren sınırlarını reconciliation guardrail'inden alır.",
      companyResearch,
      companyField: false,
    })
  );

  return resolutions.filter((resolution) => resolution.options.length > 0);
}

function buildResolution({
  field,
  currentValue,
  jobTextValue,
  researchValue,
  reconciledValue,
  researchSourceSummary,
  recommendedOption,
  recommendationReason,
  companyResearch,
  companyField,
}: {
  field: FieldResolution["field"];
  currentValue?: string | null;
  jobTextValue?: string | null;
  researchValue?: string | null;
  reconciledValue?: string | null;
  researchSourceSummary?: string;
  recommendedOption: FieldResolution["recommendedOption"];
  recommendationReason: string;
  companyResearch: CompanyResearchResult;
  companyField: boolean;
}): FieldResolution {
  const options: FieldResolutionOption[] = [];
  const jobText = jobTextValue?.trim();
  const research = researchValue?.trim();
  const reconciled = reconciledValue?.trim();

  if (jobText) {
    options.push({
      label: "job_text",
      displayLabel: "İlan metninden",
      value: jobText,
      sourceSummary: jobText,
      confidence: "medium",
    });
  }
  if (research) {
    options.push({
      label: "company_research",
      displayLabel: "Firma araştırmasından",
      value: research,
      sourceSummary: researchSourceSummary,
      confidence: companyResearch.confidence,
    });
  }
  if (reconciled) {
    options.push({
      label: "reconciled",
      displayLabel: "NEDA uzlaştırması",
      value: reconciled,
      sourceSummary: researchSourceSummary,
      confidence: "high",
    });
  }

  const conflict =
    Boolean(jobText && research && !looseEqual(jobText, research)) ||
    Boolean(jobText && reconciled && !looseEqual(jobText, reconciled));
  const selected = options.some((option) => option.label === recommendedOption)
    ? recommendedOption
    : options[0]?.label ?? "manual";

  return {
    field,
    currentValue: currentValue?.trim() || undefined,
    options,
    recommendedOption: selected,
    recommendationReason,
    conflictSeverity: conflict ? (companyField ? "warning" : "info") : "none",
    shouldAutoApply:
      !currentValue?.trim() &&
      selected !== "manual" &&
      options.some(
        (option) => option.label === selected && option.confidence !== "low"
      ),
  };
}

function pushSuggestion(
  fields: ReconciledJobContext["fieldSuggestions"],
  field: ReconciledJobContext["fieldSuggestions"][number]["field"],
  currentValue: string | null | undefined,
  suggestedValue: string | null | undefined,
  confidence: ConfidenceLevel,
  reason: string
) {
  const cleanedSuggestion = suggestedValue?.trim();
  if (!cleanedSuggestion) return;
  const cleanedCurrent = currentValue?.trim();
  fields.push({
    field,
    currentValue: cleanedCurrent || undefined,
    suggestedValue: cleanedSuggestion,
    source: "company_research",
    confidence,
    reason,
    shouldAutoApply:
      !cleanedCurrent &&
      confidence !== "low" &&
      field !== "realWorkProblem" &&
      field !== "roleSummary",
  });
}

function synthesizeClientRoleWorkProblem(jobText: string) {
  const text = normalizeSearchText(jobText);
  const isMlRole =
    /machine learning|ml engineer|model training|model deployment|mlops|tensorflow|pytorch|hyperparameter|feature engineering|model monitoring/.test(
      text
    );
  if (isMlRole) {
    return "Bu ilan platform üzerinden gizli bir teknoloji müşterisi adına açılmıştır. Aday, müşterinin mevcut sistemlerine entegre edilecek makine öğrenmesi modellerinin veri hazırlama, eğitim, deployment, monitoring ve optimizasyon süreçlerinde çalışacaktır. Gerçek problemler; veri pipeline kalitesi, model performansının production ortamında düşmesi, ölçeklenebilir inference ihtiyacı, cloud deployment kararları, logging/monitoring eksikleri ve iş ihtiyacına göre model iyileştirme süreçleridir.";
  }
  return "Bu ilan platform/staffing bağlamı üzerinden müşteri/client tarafındaki teknik bir rol için yayınlanmış görünüyor. Senaryo, ilan metnindeki rol sorumlulukları ve teknik beklentiler üzerinden domain-agnostic bir client problemi olarak kurulmalıdır.";
}

function sourceSummaryFor(companyResearch: CompanyResearchResult) {
  const sources = companyResearch.sources
    .slice(0, 3)
    .map((source) => source.domain || source.title)
    .filter(Boolean);
  return sources.length
    ? sources.join(" + ")
    : "Firma araştırması";
}

function buildConflicts({
  currentValues,
  companyResearch,
  clientEvidence,
  roleContextType,
}: {
  currentValues: ReconcileContextInput["currentValues"];
  companyResearch: CompanyResearchResult;
  clientEvidence: string[];
  roleContextType: ReconciledJobContext["roleContextType"];
}): ReconciledJobContext["conflicts"] {
  const conflicts: ReconciledJobContext["conflicts"] = [];
  if (roleContextType === "client_role") {
    conflicts.push({
      field: "roleContextType",
      jobTextSignal: clientEvidence.join(", ") || companyResearch.clientRoleEvidence?.join(", "),
      companyResearchSignal: companyResearch.employerType,
      decision:
        "Posting company context is separated from the client-side role context.",
      severity: "warning",
    });
  }
  for (const [field, suggested] of [
    ["sector", companyResearch.sector],
    ["productType", companyResearch.productType],
    ["targetUsers", companyResearch.targetUsers],
  ] as const) {
    const current = currentValues[field]?.trim();
    if (!current || !suggested || looseEqual(current, suggested)) continue;
    conflicts.push({
      field,
      jobTextSignal: current,
      companyResearchSignal: suggested,
      decision:
        "Keep the current job-analysis value unless the company user accepts the company research suggestion.",
      severity: "info",
    });
  }
  return conflicts;
}

function missingOrWeakAreas(
  companyResearch: CompanyResearchResult,
  roleContextType: ReconciledJobContext["roleContextType"]
) {
  const missing: string[] = [];
  if (!companyResearch.officialWebsite) missing.push("official_website");
  if (!companyResearch.sources.length) missing.push("sources");
  if (companyResearch.confidence === "low") missing.push("low_confidence_company_context");
  if (roleContextType === "domain_unknown") missing.push("scenario_domain");
  return missing;
}

function chooseFinalValue(current: string | null | undefined, suggested: string | null | undefined) {
  return current?.trim() || suggested?.trim() || undefined;
}

function normalizeSource(raw: Record<string, unknown>): CompanyResearchSource | null {
  const title = stringValue(raw.title);
  const url = stringValue(raw.url);
  if (!title || !url) return null;
  return {
    title,
    url,
    domain: stringValue(raw.domain) ?? domainFromUrl(url),
    sourceType: normalizeSourceType(raw.sourceType),
    evidenceFor: arrayOfStrings(raw.evidenceFor),
    snippet: stringValue(raw.snippet),
    confidence: normalizeConfidence(raw.confidence),
  };
}

function normalizeEmployerType(value: unknown): CompanyResearchResult["employerType"] {
  const raw = stringValue(value)?.toLowerCase();
  if (
    raw === "direct_employer" ||
    raw === "staffing_recruiting" ||
    raw === "job_board_or_marketplace" ||
    raw === "agency_or_consultancy"
  ) {
    return raw;
  }
  return "unknown";
}

function normalizeSourceType(value: unknown): CompanyResearchSource["sourceType"] {
  const raw = stringValue(value)?.toLowerCase();
  if (
    raw === "official_website" ||
    raw === "linkedin" ||
    raw === "company_profile" ||
    raw === "news" ||
    raw === "job_board"
  ) {
    return raw;
  }
  return "other";
}

function normalizeConfidence(value: unknown): ConfidenceLevel {
  const raw = stringValue(value)?.toLowerCase();
  if (raw === "high" || raw === "medium" || raw === "low") return raw;
  return "low";
}

function looseEqual(a: string, b: string) {
  return a.trim().toLocaleLowerCase("tr-TR") === b.trim().toLocaleLowerCase("tr-TR");
}

function normalizeSearchText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9+/.-]+/g, " ")
    .trim();
}

function positiveInt(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

async function safeReadJson(response: Response) {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function openAiErrorMessage(payload: unknown) {
  if (!isRecord(payload) || !isRecord(payload.error)) return undefined;
  return sanitizeErrorText(stringValue(payload.error.message) ?? "OpenAI request failed.");
}

function extractResponseText(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  if (typeof payload.output_text === "string") return payload.output_text;
  const output = Array.isArray(payload.output) ? payload.output : [];
  for (const item of output) {
    if (!isRecord(item)) continue;
    const content = Array.isArray(item.content) ? item.content : [];
    for (const contentItem of content) {
      if (!isRecord(contentItem)) continue;
      if (typeof contentItem.text === "string") return contentItem.text;
      if (typeof contentItem.output_text === "string") return contentItem.output_text;
    }
  }
  return undefined;
}

function stripJsonMarkdownFence(value: string) {
  const trimmed = value.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function arrayOfRecords(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => isRecord(item))
    : [];
}

function arrayOfStrings(value: unknown) {
  return Array.isArray(value)
    ? value
        .filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0
        )
        .map((item) => item.trim())
    : [];
}

function uniqueStrings(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = value.toLocaleLowerCase("tr-TR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function booleanValue(value: unknown) {
  return value === true;
}

function domainFromUrl(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function sanitizeErrorText(value: string) {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]")
    .replace(/sk-[A-Za-z0-9_-]+/g, "sk-[redacted]")
    .slice(0, 500);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const COMPANY_RESEARCH_OUTPUT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "status",
    "companyNameInput",
    "companyNameCanonical",
    "officialWebsite",
    "linkedinUrl",
    "sector",
    "productType",
    "targetUsers",
    "companySummary",
    "businessModel",
    "employerType",
    "isClientRoleLikely",
    "clientRoleEvidence",
    "confidence",
    "uncertaintyNotes",
    "sources",
    "recommendedFormFields",
  ],
  properties: {
    status: { type: "string", enum: ["success"] },
    companyNameInput: { type: "string" },
    companyNameCanonical: { type: "string" },
    officialWebsite: { type: "string" },
    linkedinUrl: { type: "string" },
    sector: { type: "string" },
    productType: { type: "string" },
    targetUsers: { type: "string" },
    companySummary: { type: "string" },
    businessModel: { type: "string" },
    employerType: {
      type: "string",
      enum: [
        "direct_employer",
        "staffing_recruiting",
        "job_board_or_marketplace",
        "agency_or_consultancy",
        "unknown",
      ],
    },
    isClientRoleLikely: { type: "boolean" },
    clientRoleEvidence: { type: "array", items: { type: "string" } },
    confidence: { type: "string", enum: ["low", "medium", "high"] },
    uncertaintyNotes: { type: "array", items: { type: "string" } },
    sources: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "title",
          "url",
          "domain",
          "sourceType",
          "evidenceFor",
          "snippet",
          "confidence",
        ],
        properties: {
          title: { type: "string" },
          url: { type: "string" },
          domain: { type: "string" },
          sourceType: {
            type: "string",
            enum: [
              "official_website",
              "linkedin",
              "company_profile",
              "news",
              "job_board",
              "other",
            ],
          },
          evidenceFor: { type: "array", items: { type: "string" } },
          snippet: { type: "string" },
          confidence: { type: "string", enum: ["low", "medium", "high"] },
        },
      },
    },
    recommendedFormFields: {
      type: "object",
      additionalProperties: false,
      required: [
        "sector",
        "productType",
        "targetUsers",
        "companyDescription",
      ],
      properties: {
        sector: { type: "string" },
        productType: { type: "string" },
        targetUsers: { type: "string" },
        companyDescription: { type: "string" },
      },
    },
  },
} as const;
