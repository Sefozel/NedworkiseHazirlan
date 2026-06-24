import type { EvidenceSection } from "@/lib/job-intelligence/evidence-catalog";

export const JOB_INTELLIGENCE_VALIDATION_VERSION = "job-intelligence-validation-v1" as const;

export type EvidenceMatchStatus =
  | "exact_match"
  | "normalized_match"
  | "wrong_span_exact_match"
  | "repeated_quote_ambiguous"
  | "span_valid_quote_mismatch"
  | "near_match"
  | "not_found"
  | "invalid_span_id"
  | "empty_quote";

export type EvidenceViolationCategory =
  | "whitespace_only"
  | "line_break_only"
  | "unicode_quote_only"
  | "dash_or_hyphen_only"
  | "bullet_prefix_only"
  | "case_only"
  | "punctuation_only"
  | "truncated_quote"
  | "ellipsis_inserted"
  | "wrong_span_but_quote_exists"
  | "quote_spans_multiple_source_segments"
  | "near_paraphrase"
  | "unsupported_quote"
  | "empty_quote"
  | "invalid_span_id"
  | "unknown";

export type FieldEvidenceStatus =
  | "verified"
  | "verified_after_normalization"
  | "partially_verified"
  | "needs_review"
  | "unsupported"
  | "not_applicable";

export type ValidationResult = {
  passed: boolean;
  score: number;
  violations: string[];
};

export type VerifiedEvidenceItem = {
  fieldPath: string;
  itemIndex: number;
  sourceSpanId: string;
  sourceSection: EvidenceSection | null;
  originalQuote: string;
  matchStatus: EvidenceMatchStatus;
  violationCategory: EvidenceViolationCategory;
  isVerified: boolean;
  isReviewRequired: boolean;
  matchedSpanId: string | null;
  matchedRawText: string | null;
  similarityScore: number | null;
  normalizationOperations: string[];
  message: string;
};

export type FieldValidation = {
  fieldPath: string;
  status: FieldEvidenceStatus;
  evidenceCount: number;
  verifiedCount: number;
  message: string;
};

export type DeterministicComparison = {
  extractedValue: unknown;
  modelValue: unknown;
  status:
    | "agree"
    | "partial_agreement"
    | "conflict"
    | "not_found"
    | "not_checked";
  sourceSpanIds: string[];
  message: string;
};

export type DeterministicTechnologyComparison = DeterministicComparison & {
  technology: string;
};

export type DeterministicFactWarning = {
  code: string;
  message: string;
  sourceSpanIds: string[];
};

export type DeterministicFactReport = {
  compensation: DeterministicComparison;
  experience: DeterministicComparison;
  explicitTitleMarkers: DeterministicComparison;
  companyName: DeterministicComparison;
  employmentType: DeterministicComparison;
  location: DeterministicComparison;
  workModel: DeterministicComparison;
  technologies: DeterministicTechnologyComparison[];
  warnings: DeterministicFactWarning[];
};

export type EvidenceValidationMetrics = {
  totalEvidence: number;
  exactMatchCount: number;
  normalizedMatchCount: number;
  wrongSpanCount: number;
  repeatedAmbiguousCount: number;
  nearMatchCount: number;
  unsupportedCount: number;
  invalidSpanCount: number;
  emptyQuoteCount: number;
  verifiedCount: number;
  quoteValidityRate: number;
  categoryCounts: Record<string, number>;
  catalogBuildMs: number;
  quoteVerificationMs: number;
  deterministicFactMs: number;
  totalValidationMs: number;
};

export type ValidationWarning = {
  code: string;
  message: string;
};

export type JobIntelligenceValidationReport = {
  validationVersion: typeof JOB_INTELLIGENCE_VALIDATION_VERSION;
  catalogVersion: string;
  jobIntelligenceRunId: string;
  semanticResult: ValidationResult;
  evidenceResult: ValidationResult;
  deterministicFactResult: ValidationResult;
  overallResult: ValidationResult;
  evidenceItems: VerifiedEvidenceItem[];
  fieldValidations: FieldValidation[];
  deterministicFacts: DeterministicFactReport;
  metrics: EvidenceValidationMetrics;
  warnings: ValidationWarning[];
};
