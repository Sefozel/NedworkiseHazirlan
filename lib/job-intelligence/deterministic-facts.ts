import type { EvidenceCatalog, EvidenceSourceSpan } from "@/lib/job-intelligence/evidence-catalog";
import { normalizeForEvidenceCaseFold } from "@/lib/job-intelligence/evidence-catalog";
import type {
  DeterministicComparison,
  DeterministicFactReport,
  DeterministicTechnologyComparison,
} from "@/lib/job-intelligence/validation-types";

type ModelFacts = {
  compensation?: unknown;
  seniority?: unknown;
  title?: unknown;
  companyName?: unknown;
  employmentType?: unknown;
  location?: unknown;
  workModel?: unknown;
  technologies: string[];
};

const TECHNOLOGY_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: "JavaScript", pattern: /\bjavascript\b/i },
  { label: "Java", pattern: /\bjava\b(?!script)/i },
  { label: "TypeScript", pattern: /\btypescript\b/i },
  { label: "Next.js", pattern: /\bnext\.?js\b/i },
  { label: "NestJS", pattern: /\bnest\.?js\b/i },
  { label: "React Native", pattern: /\breact\s+native\b/i },
  { label: "React", pattern: /\breact(?:\.js|js)?\b(?!\s+native)/i },
  { label: "MSSQL", pattern: /\b(?:ms\s*sql|mssql|sql server)\b/i },
  { label: "PostgreSQL", pattern: /\b(?:postgresql|postgres)\b/i },
  { label: "Claude", pattern: /\bclaude\b/i },
  { label: "Cloud", pattern: /\bcloud\b/i },
  { label: "Go", pattern: /\bgo\b(?!lang)/i },
  { label: "Golang", pattern: /\bgolang\b/i },
  { label: "C#", pattern: /\bc#\b/i },
  { label: "C++", pattern: /\bc\+\+\b/i },
  { label: "Node.js", pattern: /\bnode\.?js\b/i },
  { label: "Python", pattern: /\bpython\b/i },
  { label: "SQL", pattern: /\bsql\b/i },
  { label: "RAG", pattern: /\brag\b/i },
  { label: "Vector DB", pattern: /\bvector\s+(?:db|database)s?\b/i },
];

export function validateDeterministicFacts(output: unknown, catalog: EvidenceCatalog): DeterministicFactReport {
  const text = catalog.spans.map((span) => span.rawText).join("\n");
  const model = extractModelFacts(output);
  const experience = extractExperience(catalog.spans);
  const compensation = extractCompensation(catalog.spans);
  const explicitTitleMarkers = extractTitleMarkers(catalog.spans);
  const companyName = extractCompanyName(catalog.spans);
  const employmentType = extractEmploymentType(catalog.spans);
  const workModel = extractWorkModel(catalog.spans);
  const location = extractLocation(catalog.spans);
  const sourceTechnologies = extractTechnologies(text, catalog.spans);
  const technologyComparisons = compareTechnologies(model.technologies, sourceTechnologies);

  const warnings = [];
  if (model.companyName && companyName.value && stringify(model.companyName) !== companyName.value) {
    warnings.push({
      code: "COMPANY_NAME_CONFLICT",
      message: "Model company name differs from deterministic company name candidate.",
      sourceSpanIds: companyName.sourceSpanIds,
    });
  }

  return {
    compensation: compareScalar(compensation, model.compensation, "compensation"),
    experience: compareExperience(experience, model.seniority),
    explicitTitleMarkers: compareScalar(explicitTitleMarkers, model.title, "explicit title markers"),
    companyName: compareScalar(companyName, model.companyName, "company name"),
    employmentType: compareScalar(employmentType, model.employmentType, "employment type"),
    location: compareScalar(location, model.location, "location"),
    workModel: compareScalar(workModel, model.workModel, "work model"),
    technologies: technologyComparisons,
    warnings,
  };
}

function extractModelFacts(output: unknown): ModelFacts {
  const record = isRecord(output) ? output : {};
  const roleFrame = isRecord(record.roleFrame) ? record.roleFrame : {};
  const company = isRecord(record.company) ? record.company : {};
  const employment = isRecord(record.employment) ? record.employment : {};
  return {
    compensation: isRecord(employment.compensation) ? employment.compensation : undefined,
    seniority: isRecord(roleFrame.seniority) ? roleFrame.seniority : undefined,
    title: isRecord(roleFrame.explicitTitle) ? roleFrame.explicitTitle.value : undefined,
    companyName: isRecord(company.postingCompanyName) ? company.postingCompanyName.value : undefined,
    employmentType: isRecord(employment.jobType) ? employment.jobType.value : undefined,
    location: isRecord(employment.location) ? employment.location.value : undefined,
    workModel: isRecord(employment.workModel) ? employment.workModel.value : undefined,
    technologies: collectModelTechnologyLabels(record),
  };
}

function extractExperience(spans: EvidenceSourceSpan[]) {
  const matches = [];
  const range = /\b(\d+(?:[.,]\d+)?)\s*(?:[-–—]|to)\s*(\d+(?:[.,]\d+)?)\s*(?:\+?\s*)?(?:years?|yıl)\b/gi;
  const minimum = /\b(?:minimum|min\.?|at least|en az)\s*(\d+(?:[.,]\d+)?)\s*(?:\+?\s*)?(?:years?|yıl)\b/gi;
  const plus = /\b(\d+(?:[.,]\d+)?)\s*\+\s*(?:years?|yıl)\b/gi;
  for (const span of spans) {
    for (const regex of [range, minimum, plus]) {
      regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(span.rawText))) {
        matches.push({
          raw: match[0],
          min: Number(String(match[1]).replace(",", ".")),
          max: match[2] ? Number(String(match[2]).replace(",", ".")) : null,
          sourceSpanIds: [span.id],
        });
      }
    }
  }
  return matches[0]
    ? { value: matches[0], sourceSpanIds: matches[0].sourceSpanIds }
    : { value: null, sourceSpanIds: [] };
}

function extractCompensation(spans: EvidenceSourceSpan[]) {
  const regex = /(?:[$€₺]|usd|eur|try|tl)\s*\d[\d,.\s]*(?:k)?|\d[\d,.\s]*(?:usd|eur|try|tl|₺|\$|€)/gi;
  for (const span of spans) {
    const match = span.rawText.match(regex);
    if (match) return { value: match[0], sourceSpanIds: [span.id] };
  }
  return { value: null, sourceSpanIds: [] };
}

function extractTitleMarkers(spans: EvidenceSourceSpan[]) {
  const markers = /\b(?:engineer\s+(?:i|ii|iii)|junior|mid|senior|lead|principal|intern|stajyer)\b/gi;
  const values = [];
  const sourceSpanIds = [];
  for (const span of spans) {
    const matches = span.rawText.match(markers);
    if (matches?.length) {
      values.push(...matches);
      sourceSpanIds.push(span.id);
    }
  }
  return values.length
    ? { value: Array.from(new Set(values)), sourceSpanIds }
    : { value: null, sourceSpanIds: [] };
}

function extractCompanyName(spans: EvidenceSourceSpan[]) {
  for (const span of spans) {
    const match = span.rawText.match(/\b(?:About|Join|At|Company:)\s+([A-Z][A-Za-z0-9&.\- ]{1,60})/);
    if (match) return { value: match[1].replace(/[:.]\s*$/, "").trim(), sourceSpanIds: [span.id] };
    const leadingName = span.rawText.match(/^([A-ZÇĞİÖŞÜ][A-Za-zÇĞİÖŞÜçğıöşü0-9&.\-]{1,40})(?:,|\s+(?:is|are|bir)\b)/);
    if (leadingName) return { value: leadingName[1].trim(), sourceSpanIds: [span.id] };
  }
  return { value: null, sourceSpanIds: [] };
}

function extractEmploymentType(spans: EvidenceSourceSpan[]) {
  const regex = /#?full[-\s]?time|#?part[-\s]?time|contract|internship|staj/gi;
  for (const span of spans) {
    const match = span.rawText.match(regex);
    if (match) return { value: match[0], sourceSpanIds: [span.id] };
  }
  return { value: null, sourceSpanIds: [] };
}

function extractWorkModel(spans: EvidenceSourceSpan[]) {
  const regex = /\b(remote|hybrid|on[-\s]?site|onsite|uzaktan|hibrit|ofisten)\b/gi;
  for (const span of spans) {
    const match = span.rawText.match(regex);
    if (match) return { value: match[0], sourceSpanIds: [span.id] };
  }
  return { value: null, sourceSpanIds: [] };
}

function extractLocation(spans: EvidenceSourceSpan[]) {
  const regex = /\b(?:istanbul|ankara|izmir|london|berlin|new york|san francisco|turkey|türkiye|usa|united states|europe)\b/gi;
  for (const span of spans) {
    const match = span.rawText.match(regex);
    if (match) return { value: match[0], sourceSpanIds: [span.id] };
  }
  return { value: null, sourceSpanIds: [] };
}

function extractTechnologies(text: string, spans: EvidenceSourceSpan[]) {
  return TECHNOLOGY_PATTERNS.flatMap((tech) => {
    if (!tech.pattern.test(text)) return [];
    const sourceSpanIds = spans
      .filter((span) => {
        tech.pattern.lastIndex = 0;
        return tech.pattern.test(span.rawText);
      })
      .map((span) => span.id);
    return [{ technology: tech.label, sourceSpanIds }];
  });
}

function compareTechnologies(
  modelTechnologies: string[],
  sourceTechnologies: Array<{ technology: string; sourceSpanIds: string[] }>
): DeterministicTechnologyComparison[] {
  const sourceLabels = new Map(
    sourceTechnologies.map((item) => [normalizeLabel(item.technology), item])
  );
  return modelTechnologies.slice(0, 40).map((label) => {
    const source = sourceLabels.get(normalizeLabel(label));
    return {
      technology: label,
      extractedValue: source?.technology ?? null,
      modelValue: label,
      status: source ? "agree" : "not_found",
      sourceSpanIds: source?.sourceSpanIds ?? [],
      message: source
        ? "Technology is explicitly mentioned in the source."
        : "Technology was not found by deterministic token-aware scan.",
    };
  });
}

function compareScalar(
  extracted: { value: unknown; sourceSpanIds: string[] },
  modelValue: unknown,
  label: string
): DeterministicComparison {
  if (!extracted.value && !modelValue) {
    return {
      extractedValue: null,
      modelValue: modelValue ?? null,
      status: "not_found",
      sourceSpanIds: [],
      message: `${label} was not found in source and model did not provide a value.`,
    };
  }
  if (!extracted.value && isEmptyModelValue(modelValue)) {
    return {
      extractedValue: null,
      modelValue: modelValue ?? null,
      status: "not_found",
      sourceSpanIds: [],
      message: `${label} was not found in source and model did not provide a substantive value.`,
    };
  }
  if (!extracted.value) {
    return {
      extractedValue: null,
      modelValue: modelValue ?? null,
      status: label === "explicit title markers" ? "not_checked" : "conflict",
      sourceSpanIds: [],
      message: `${label} was not deterministically found in source.`,
    };
  }
  if (!modelValue) {
    return {
      extractedValue: extracted.value,
      modelValue: null,
      status: "not_checked",
      sourceSpanIds: extracted.sourceSpanIds,
      message: `${label} found in source; model did not provide a comparable value.`,
    };
  }
  const agrees = normalizeLabel(stringify(extracted.value)).includes(normalizeLabel(stringify(modelValue))) ||
    normalizeLabel(stringify(modelValue)).includes(normalizeLabel(stringify(extracted.value)));
  return {
    extractedValue: extracted.value,
    modelValue,
    status: agrees ? "agree" : "partial_agreement",
    sourceSpanIds: extracted.sourceSpanIds,
    message: agrees ? `${label} agrees.` : `${label} is present but not exactly comparable.`,
  };
}

function compareExperience(
  extracted: { value: unknown; sourceSpanIds: string[] },
  modelSeniority: unknown
): DeterministicComparison {
  if (!extracted.value) {
    return {
      extractedValue: null,
      modelValue: modelSeniority ?? null,
      status: "not_found",
      sourceSpanIds: [],
      message: "No explicit years-of-experience phrase found.",
    };
  }
  return {
    extractedValue: extracted.value,
    modelValue: modelSeniority ?? null,
    status: "agree",
    sourceSpanIds: extracted.sourceSpanIds,
    message: "Experience-year phrase was deterministically found; seniority remains a model inference.",
  };
}

function collectModelTechnologyLabels(record: Record<string, unknown>) {
  const labels: string[] = [];
  const collect = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }
    const item = value as Record<string, unknown>;
    for (const key of ["displayLabel", "canonicalLabel", "label"]) {
      if (typeof item[key] === "string") labels.push(item[key]);
    }
    Object.values(item).forEach(collect);
  };
  collect(record.skills);
  collect(record.roleFrame);
  return Array.from(new Set(labels.filter((label) => label.length <= 80)));
}

function normalizeLabel(value: string) {
  return normalizeForEvidenceCaseFold(value).normalized.replace(/[^a-z0-9çğıöşü+#.]+/gi, " ").trim();
}

function stringify(value: unknown) {
  return typeof value === "string" ? value : JSON.stringify(value);
}

function isEmptyModelValue(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase().replace(/[_-]+/g, " ");
    return (
      normalized.length === 0 ||
      ["unknown", "missing", "not found", "not mentioned", "not specified", "n/a", "none", "null"].includes(normalized)
    );
  }
  if (Array.isArray(value)) return value.length === 0;
  if (isRecord(value)) {
    return Object.entries(value)
      .filter(([key]) => key !== "status" && key !== "confidence" && key !== "evidence")
      .every(([, nested]) => isEmptyModelValue(nested));
  }
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
