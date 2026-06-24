import { createHash } from "node:crypto";

export const EVIDENCE_CATALOG_VERSION = "evidence-catalog-v1" as const;

export type EvidenceSection =
  | "title"
  | "compensation"
  | "company"
  | "role_summary"
  | "responsibilities"
  | "required"
  | "preferred"
  | "culture"
  | "job_type"
  | "unknown";

export type EvidenceSourceSpan = {
  id: string;
  order: number;
  section: EvidenceSection;
  rawText: string;
  normalizedText: string;
  startOffset: number;
  endOffset: number;
  sourceType: "heading" | "paragraph" | "bullet" | "line" | "tag";
};

export type EvidenceCatalog = {
  catalogVersion: typeof EVIDENCE_CATALOG_VERSION;
  sourceHash: string;
  detectedLanguage: "tr" | "en" | "mixed" | "unknown";
  spans: EvidenceSourceSpan[];
};

export function buildEvidenceCatalog(rawText: string): EvidenceCatalog {
  const normalizedSource = normalizeLineEndings(rawText);
  const sourceHash = createHash("sha256").update(normalizedSource).digest("hex");
  const logicalLines = splitLogicalLines(normalizedSource);
  const spans: EvidenceSourceSpan[] = [];
  let currentSection: EvidenceSection = "unknown";
  let pendingParagraph: Array<{ text: string; start: number; end: number }> = [];

  const flushParagraph = () => {
    if (!pendingParagraph.length) return;
    const start = pendingParagraph[0].start;
    const end = pendingParagraph[pendingParagraph.length - 1].end;
    const raw = pendingParagraph.map((line) => line.text.trim()).join(" ").trim();
    if (isMeaningfulSpan(raw)) pushSpan(raw, start, end, "paragraph", currentSection);
    pendingParagraph = [];
  };

  const pushSpan = (
    raw: string,
    startOffset: number,
    endOffset: number,
    sourceType: EvidenceSourceSpan["sourceType"],
    section: EvidenceSection
  ) => {
    const id = `S${String(spans.length + 1).padStart(4, "0")}`;
    spans.push({
      id,
      order: spans.length + 1,
      section,
      rawText: raw,
      normalizedText: normalizeForEvidenceMatch(raw).normalized,
      startOffset,
      endOffset,
      sourceType,
    });
  };

  for (const line of logicalLines) {
    const trimmed = line.text.trim();
    if (!trimmed) {
      flushParagraph();
      continue;
    }

    const headingSection = sectionFromHeading(trimmed);
    if (headingSection) {
      flushParagraph();
      currentSection = headingSection;
      pushSpan(trimmed, line.start, line.end, "heading", currentSection);
      continue;
    }

    const tagSection = sectionFromTag(trimmed);
    if (tagSection) {
      flushParagraph();
      currentSection = tagSection.section;
      pushSpan(trimmed, line.start, line.end, "tag", currentSection);
      continue;
    }

    if (isBulletLine(trimmed)) {
      flushParagraph();
      pushSpan(trimmed, line.start, line.end, "bullet", currentSection);
      continue;
    }

    if (trimmed.length > 240) {
      flushParagraph();
      for (const sentence of splitSentences(line.text, line.start)) {
        if (isMeaningfulSpan(sentence.text)) {
          pushSpan(sentence.text.trim(), sentence.start, sentence.end, "line", currentSection);
        }
      }
      continue;
    }

    pendingParagraph.push(line);
  }
  flushParagraph();

  return {
    catalogVersion: EVIDENCE_CATALOG_VERSION,
    sourceHash,
    detectedLanguage: detectLanguage(normalizedSource),
    spans,
  };
}

export function formatEvidenceCatalogForModel(catalog: EvidenceCatalog) {
  return catalog.spans
    .map((span) => `[${span.id}][${span.section}]\n${span.rawText}`)
    .join("\n\n");
}

export function toModelEvidenceCatalog(catalog: EvidenceCatalog) {
  return {
    catalogVersion: catalog.catalogVersion,
    sourceHash: catalog.sourceHash,
    detectedLanguage: catalog.detectedLanguage,
    sourceSpans: catalog.spans.map((span) => ({
      id: span.id,
      section: span.section,
      text: span.rawText,
    })),
  };
}

export function normalizeForEvidenceMatch(value: string) {
  const operations: string[] = [];
  let normalized = value.normalize("NFKC");
  if (normalized !== value) operations.push("unicode_nfkc");
  const beforeLineEndings = normalized;
  normalized = normalized.replace(/\r\n?/g, "\n");
  if (normalized !== beforeLineEndings) operations.push("line_endings");
  const beforeNbsp = normalized;
  normalized = normalized.replace(/\u00A0/g, " ");
  if (normalized !== beforeNbsp) operations.push("nbsp_to_space");
  const beforeQuotes = normalized;
  normalized = normalized
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"');
  if (normalized !== beforeQuotes) operations.push("unicode_quotes");
  const beforeDash = normalized;
  normalized = normalized.replace(/[‐‑‒–—―]/g, "-");
  if (normalized !== beforeDash) operations.push("dash_hyphen");
  const beforeBullet = normalized;
  normalized = normalized.replace(/^\s*[•●◦▪▫◆◇*-]\s+/u, "");
  if (normalized !== beforeBullet) operations.push("bullet_prefix");
  const beforeWhitespace = normalized;
  normalized = normalized.replace(/\s+/g, " ").trim();
  if (normalized !== beforeWhitespace) operations.push("whitespace");
  return { normalized, operations };
}

export function normalizeForEvidenceCaseFold(value: string) {
  const result = normalizeForEvidenceMatch(value);
  return {
    normalized: result.normalized.toLocaleLowerCase("tr-TR"),
    operations: [...result.operations, "case_fold"],
  };
}

function splitLogicalLines(text: string) {
  const lines: Array<{ text: string; start: number; end: number }> = [];
  const matcher = /.*(?:\n|$)/g;
  let match: RegExpExecArray | null;
  while ((match = matcher.exec(text))) {
    if (!match[0] && match.index >= text.length) break;
    const raw = match[0].endsWith("\n") ? match[0].slice(0, -1) : match[0];
    lines.push({ text: raw, start: match.index, end: match.index + raw.length });
    if (matcher.lastIndex >= text.length) break;
  }
  return lines;
}

function splitSentences(text: string, baseOffset: number) {
  const parts: Array<{ text: string; start: number; end: number }> = [];
  const regex = /[^.!?\n]+(?:[.!?]+|$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text))) {
    const value = match[0].trim();
    if (!value) continue;
    const leading = match[0].search(/\S/);
    const start = baseOffset + match.index + Math.max(0, leading);
    parts.push({ text: value, start, end: start + value.length });
  }
  return parts.length ? parts : [{ text, start: baseOffset, end: baseOffset + text.length }];
}

function normalizeLineEndings(value: string) {
  return value.replace(/\r\n?/g, "\n");
}

function isMeaningfulSpan(value: string) {
  const normalized = value.trim();
  return normalized.length >= 2 && /[\p{L}\p{N}]/u.test(normalized);
}

function isBulletLine(value: string) {
  return /^\s*(?:[-*•●◦▪▫◆◇]|\d+[.)])\s+/u.test(value);
}

function sectionFromHeading(value: string): EvidenceSection | null {
  const clean = value.replace(/[:：]+$/u, "").trim().toLocaleLowerCase("tr-TR");
  if (/^(title|position|role|rol|pozisyon|job title)$/i.test(clean)) return "title";
  if (/^(about|about us|about company|şirket|firma|hakkımızda|about .+)$/i.test(clean)) {
    return "company";
  }
  if (/^(summary|role summary|pozisyon hakkında|job summary)$/i.test(clean)) {
    return "role_summary";
  }
  if (/^(responsibilities|what you will do|görevler|sorumluluklar)$/i.test(clean)) {
    return "responsibilities";
  }
  if (/^(requirements|required|qualifications|key qualifications|aranan nitelikler|zorunlu nitelikler)$/i.test(clean)) {
    return "required";
  }
  if (/^(preferred|nice to have|tercihen|preferred qualifications)$/i.test(clean)) {
    return "preferred";
  }
  if (/^(why join us|culture|kültür|yan haklar)$/i.test(clean)) return "culture";
  if (/^(employment|job type|work model|çalışma modeli)$/i.test(clean)) return "job_type";
  if (/^(compensation|salary|ücret|maaş)$/i.test(clean)) return "compensation";
  return null;
}

function sectionFromTag(value: string): { section: EvidenceSection } | null {
  const lower = value.toLocaleLowerCase("tr-TR");
  if (/^title\s*:/i.test(lower)) return { section: "title" };
  if (/^responsibilities\s*:/i.test(lower)) return { section: "responsibilities" };
  if (/^required\s*:/i.test(lower)) return { section: "required" };
  if (/^preferred\s*:/i.test(lower)) return { section: "preferred" };
  if (/^company\s*:/i.test(lower)) return { section: "company" };
  return null;
}

function detectLanguage(text: string): EvidenceCatalog["detectedLanguage"] {
  const lower = text.toLocaleLowerCase("tr-TR");
  const trHits = (lower.match(/\b(ve|ile|için|tercihen|aranan|sorumluluklar|pozisyon)\b/g) ?? []).length;
  const enHits = (lower.match(/\b(and|with|for|required|responsibilities|preferred|position)\b/g) ?? []).length;
  if (trHits && enHits) return "mixed";
  if (trHits) return "tr";
  if (enHits) return "en";
  return "unknown";
}
