import type {
  EvidenceCatalog,
  EvidenceSourceSpan,
} from "@/lib/job-intelligence/evidence-catalog";
import {
  normalizeForEvidenceCaseFold,
  normalizeForEvidenceMatch,
} from "@/lib/job-intelligence/evidence-catalog";
import type {
  EvidenceMatchStatus,
  EvidenceViolationCategory,
  FieldValidation,
  VerifiedEvidenceItem,
} from "@/lib/job-intelligence/validation-types";

type EvidenceCandidate = {
  fieldPath: string;
  itemIndex: number;
  sourceSpanId: string;
  quote: string;
  rationale?: string;
};

type CatalogIndex = {
  byId: Map<string, EvidenceSourceSpan>;
  raw: Array<{ span: EvidenceSourceSpan; raw: string; normalized: string; caseFolded: string }>;
};

export function verifyEvidenceItems(output: unknown, catalog: EvidenceCatalog) {
  const index = buildCatalogIndex(catalog);
  const candidates = collectEvidenceCandidates(output);
  const evidenceItems = candidates.map((candidate) => verifyEvidenceCandidate(candidate, index));
  const fieldValidations = validateFields(evidenceItems);
  return { evidenceItems, fieldValidations };
}

export function collectEvidenceCandidates(output: unknown) {
  const candidates: EvidenceCandidate[] = [];
  visit(output, [], (value, path) => {
    if (!isRecord(value)) return;
    if (typeof value.quote !== "string") return;
    const evidencePath = trimEvidenceArrayPath(path);
    candidates.push({
      fieldPath: evidencePath.fieldPath,
      itemIndex: evidencePath.itemIndex,
      sourceSpanId:
        typeof value.sourceSpanId === "string"
          ? value.sourceSpanId
          : typeof value.source_span_id === "string"
            ? value.source_span_id
            : "",
      quote: value.quote,
      rationale: typeof value.rationale === "string" ? value.rationale : undefined,
    });
  });
  return candidates;
}

function verifyEvidenceCandidate(
  candidate: EvidenceCandidate,
  index: CatalogIndex
): VerifiedEvidenceItem {
  const originalQuote = candidate.quote;
  const trimmedQuote = originalQuote.trim();
  if (!trimmedQuote) {
    return baseResult(candidate, "empty_quote", "empty_quote", null, null, null, [], "Quote is empty.");
  }

  const modelSpan = candidate.sourceSpanId ? index.byId.get(candidate.sourceSpanId) : undefined;
  if (candidate.sourceSpanId && !modelSpan) {
    const fallback = findAnySpanMatch(trimmedQuote, index);
    return baseResult(
      candidate,
      "invalid_span_id",
      "invalid_span_id",
      null,
      fallback?.span.id ?? null,
      fallback?.span.rawText ?? null,
      fallback?.operations ?? [],
      "Source span id is not present in the evidence catalog."
    );
  }

  if (modelSpan) {
    const rawMatch = modelSpan.rawText.includes(trimmedQuote);
    if (rawMatch) {
      return baseResult(candidate, "exact_match", "unknown", modelSpan, modelSpan.id, modelSpan.rawText, [], "Quote is an exact substring of the referenced span.");
    }
    const normalized = normalizeForEvidenceMatch(trimmedQuote);
    if (modelSpan.normalizedText.includes(normalized.normalized)) {
      return baseResult(candidate, "normalized_match", categoryFromOperations(normalized.operations), modelSpan, modelSpan.id, modelSpan.rawText, normalized.operations, "Quote matches the referenced span after safe normalization.");
    }
    const caseFoldedQuote = normalizeForEvidenceCaseFold(trimmedQuote);
    const modelCaseFolded = normalizeForEvidenceCaseFold(modelSpan.rawText);
    if (modelCaseFolded.normalized.includes(caseFoldedQuote.normalized)) {
      return baseResult(candidate, "normalized_match", "case_only", modelSpan, modelSpan.id, modelSpan.rawText, caseFoldedQuote.operations, "Quote matches the referenced span after case-folding for diagnostics.");
    }
  }

  const anyMatch = findAnySpanMatch(trimmedQuote, index);
  if (anyMatch) {
    const repeated = countMatches(trimmedQuote, index);
    const status: EvidenceMatchStatus =
      repeated > 1 ? "repeated_quote_ambiguous" : "wrong_span_exact_match";
    return baseResult(
      candidate,
      status,
      repeated > 1 ? "unknown" : "wrong_span_but_quote_exists",
      modelSpan ?? null,
      anyMatch.span.id,
      anyMatch.span.rawText,
      anyMatch.operations,
      repeated > 1
        ? "Quote appears in more than one source span."
        : "Quote exists in another source span, not the referenced one."
    );
  }

  const near = findNearestSpan(trimmedQuote, index);
  if (near && near.score >= 0.48) {
    const category = categoryFromNearMatch(trimmedQuote, near.span.rawText);
    return baseResult(
      candidate,
      "near_match",
      category,
      modelSpan ?? null,
      near.span.id,
      near.span.rawText,
      [],
      "Quote is similar to a source span but is not an exact or normalized quote."
    );
  }

  return baseResult(
    candidate,
    modelSpan ? "span_valid_quote_mismatch" : "not_found",
    categoryFromUnsupported(trimmedQuote),
    modelSpan ?? null,
    null,
    null,
    [],
    modelSpan
      ? "Source span is valid, but quote is not present in that span."
      : "Quote could not be found in the evidence catalog."
  );
}

function buildCatalogIndex(catalog: EvidenceCatalog): CatalogIndex {
  return {
    byId: new Map(catalog.spans.map((span) => [span.id, span])),
    raw: catalog.spans.map((span) => ({
      span,
      raw: span.rawText,
      normalized: span.normalizedText,
      caseFolded: normalizeForEvidenceCaseFold(span.rawText).normalized,
    })),
  };
}

function findAnySpanMatch(quote: string, index: CatalogIndex) {
  const normalized = normalizeForEvidenceMatch(quote);
  for (const item of index.raw) {
    if (item.raw.includes(quote)) return { span: item.span, operations: [] };
    if (item.normalized.includes(normalized.normalized)) {
      return { span: item.span, operations: normalized.operations };
    }
  }
  const caseFolded = normalizeForEvidenceCaseFold(quote);
  for (const item of index.raw) {
    if (item.caseFolded.includes(caseFolded.normalized)) {
      return { span: item.span, operations: caseFolded.operations };
    }
  }
  return null;
}

function countMatches(quote: string, index: CatalogIndex) {
  const normalized = normalizeForEvidenceMatch(quote).normalized;
  return index.raw.filter(
    (item) => item.raw.includes(quote) || item.normalized.includes(normalized)
  ).length;
}

function findNearestSpan(quote: string, index: CatalogIndex) {
  const normalizedQuote = normalizeForEvidenceCaseFold(quote).normalized;
  let best: { span: EvidenceSourceSpan; score: number } | null = null;
  for (const item of index.raw) {
    const score = Math.max(
      tokenOverlap(normalizedQuote, item.caseFolded),
      contiguousTokenScore(normalizedQuote, item.caseFolded)
    );
    if (!best || score > best.score) best = { span: item.span, score };
  }
  return best;
}

function tokenOverlap(a: string, b: string) {
  const aTokens = tokens(a);
  const bTokens = tokens(b);
  if (!aTokens.length || !bTokens.length) return 0;
  const bSet = new Set(bTokens);
  const overlap = aTokens.filter((token) => bSet.has(token)).length;
  return overlap / Math.max(aTokens.length, bTokens.length);
}

function contiguousTokenScore(a: string, b: string) {
  const aTokens = tokens(a);
  const bTokens = tokens(b);
  let best = 0;
  for (let i = 0; i < aTokens.length; i += 1) {
    for (let j = 0; j < bTokens.length; j += 1) {
      let k = 0;
      while (aTokens[i + k] && aTokens[i + k] === bTokens[j + k]) k += 1;
      best = Math.max(best, k);
    }
  }
  return best / Math.max(1, aTokens.length);
}

function tokens(value: string) {
  return value
    .split(/[^a-z0-9çğıöşü+#.]+/i)
    .map((token) => token.trim())
    .filter(Boolean);
}

function validateFields(items: VerifiedEvidenceItem[]): FieldValidation[] {
  const byField = new Map<string, VerifiedEvidenceItem[]>();
  for (const item of items) {
    const existing = byField.get(item.fieldPath) ?? [];
    existing.push(item);
    byField.set(item.fieldPath, existing);
  }
  return Array.from(byField.entries()).map(([fieldPath, fieldItems]) => {
    const verifiedCount = fieldItems.filter((item) => item.isVerified).length;
    const exactCount = fieldItems.filter((item) => item.matchStatus === "exact_match").length;
    const normalizedCount = fieldItems.filter((item) => item.matchStatus === "normalized_match").length;
    const hardUnsupported = fieldItems.some((item) =>
      ["not_found", "invalid_span_id", "empty_quote", "span_valid_quote_mismatch"].includes(item.matchStatus)
    );
    const status =
      verifiedCount === fieldItems.length && exactCount === fieldItems.length
        ? "verified"
        : verifiedCount === fieldItems.length && exactCount + normalizedCount === fieldItems.length
          ? "verified_after_normalization"
          : verifiedCount > 0
            ? "partially_verified"
            : hardUnsupported
              ? "unsupported"
              : "needs_review";
    return {
      fieldPath,
      status,
      evidenceCount: fieldItems.length,
      verifiedCount,
      message: `${verifiedCount}/${fieldItems.length} evidence items verified.`,
    };
  });
}

function baseResult(
  candidate: EvidenceCandidate,
  matchStatus: EvidenceMatchStatus,
  violationCategory: EvidenceViolationCategory,
  modelSpan: EvidenceSourceSpan | null,
  matchedSpanId: string | null,
  matchedRawText: string | null,
  normalizationOperations: string[],
  message: string
): VerifiedEvidenceItem {
  const isVerified = matchStatus === "exact_match" || matchStatus === "normalized_match";
  return {
    fieldPath: candidate.fieldPath,
    itemIndex: candidate.itemIndex,
    sourceSpanId: candidate.sourceSpanId,
    sourceSection: modelSpan?.section ?? null,
    originalQuote: candidate.quote,
    matchStatus,
    violationCategory,
    isVerified,
    isReviewRequired: !isVerified,
    matchedSpanId,
    matchedRawText,
    similarityScore:
      matchedRawText && !isVerified
        ? Math.round(tokenOverlap(candidate.quote, matchedRawText) * 1000) / 1000
        : null,
    normalizationOperations,
    message,
  };
}

function trimEvidenceArrayPath(path: Array<string | number>) {
  const evidenceIndex = path.lastIndexOf("evidence");
  if (evidenceIndex >= 0) {
    const itemIndex = typeof path[evidenceIndex + 1] === "number" ? Number(path[evidenceIndex + 1]) : 0;
    return {
      fieldPath: path.slice(0, evidenceIndex).join("."),
      itemIndex,
    };
  }
  return { fieldPath: path.slice(0, -1).join("."), itemIndex: 0 };
}

function visit(
  value: unknown,
  path: Array<string | number>,
  callback: (value: unknown, path: Array<string | number>) => void
) {
  callback(value, path);
  if (Array.isArray(value)) {
    value.forEach((item, index) => visit(item, [...path, index], callback));
    return;
  }
  if (isRecord(value)) {
    Object.entries(value).forEach(([key, nested]) => visit(nested, [...path, key], callback));
  }
}

function categoryFromOperations(operations: string[]): EvidenceViolationCategory {
  if (!operations.length) return "unknown";
  const meaningful = operations.filter((operation) => operation !== "unicode_nfkc");
  if (meaningful.every((operation) => operation === "whitespace")) return "whitespace_only";
  if (meaningful.includes("line_endings")) return "line_break_only";
  if (meaningful.includes("unicode_quotes")) return "unicode_quote_only";
  if (meaningful.includes("dash_hyphen")) return "dash_or_hyphen_only";
  if (meaningful.includes("bullet_prefix")) return "bullet_prefix_only";
  if (meaningful.includes("case_fold")) return "case_only";
  return "unknown";
}

function categoryFromNearMatch(quote: string, span: string): EvidenceViolationCategory {
  if (quote.includes("...") || quote.includes("…")) return "ellipsis_inserted";
  if (span.includes(quote.replace(/[.…]+/g, "").trim())) return "ellipsis_inserted";
  const quoteTokens = tokens(normalizeForEvidenceCaseFold(quote).normalized);
  const spanTokens = tokens(normalizeForEvidenceCaseFold(span).normalized);
  if (quoteTokens.length && quoteTokens.every((token) => spanTokens.includes(token))) {
    return "quote_spans_multiple_source_segments";
  }
  if (quote.length < span.length && tokenOverlap(quote, span) > 0.6) return "truncated_quote";
  return "near_paraphrase";
}

function categoryFromUnsupported(quote: string): EvidenceViolationCategory {
  if (!quote.trim()) return "empty_quote";
  if (quote.includes("...") || quote.includes("…")) return "ellipsis_inserted";
  return "unsupported_quote";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
