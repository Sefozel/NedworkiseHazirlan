export type MissingFieldChoice = "leave" | "fill";

export type WorkModelValue =
  | "onsite"
  | "hybrid"
  | "remote"
  | "unknown";

export type AvailabilityValue =
  | "Hemen"
  | "2 hafta içinde"
  | "1 ay içinde"
  | "Tarih seç"
  | "Görüşmede netleşsin";

export type OnCallValue = "Yok" | "Var" | "Belirsiz" | "Görüşmede netleşsin";

export type ImportFieldEditValue = string | string[] | boolean | null;

export type ImportFieldEditStatus = "confirmed" | "edited";

export type ImportFieldEdit = {
  status: ImportFieldEditStatus;
  value: ImportFieldEditValue;
};

export type ImportFieldEdits = Record<string, ImportFieldEdit>;

export type ImportFieldEditorKind =
  | "text"
  | "textarea"
  | "list"
  | "select"
  | "boolean";

export type ImportFieldConfidence = "HIGH" | "MEDIUM" | "LOW" | "MISSING";

export type ImportFieldVisibleStatus =
  | "high"
  | "review_required"
  | "confirmed"
  | "edited"
  | "missing";

export type SeniorityReviewValue =
  | "Junior"
  | "Junior+"
  | "Mid'e yakın"
  | "Emin değilim / formda netleştireceğim";

export type HaRequirementReviewValue =
  | "required"
  | "learnable"
  | "nice_to_have"
  | "unsure";

export type EnglishModuleReviewValue =
  | "enable"
  | "report_only"
  | "disable"
  | "decide_later";

export type PracticalFieldValues = {
  location?: string;
  workModel?: WorkModelValue;
  salaryMin?: string;
  salaryMax?: string;
  salaryCurrency?: "TRY" | "USD" | "EUR" | "Diğer";
  availability?: AvailabilityValue;
  availabilityDate?: string;
  onCallOrShift?: OnCallValue;
};

export type ImportReviewAnswerState = {
  missingChoices: Record<string, MissingFieldChoice>;
  practicalValues: PracticalFieldValues;
  seniority?: SeniorityReviewValue;
  haRequirement?: HaRequirementReviewValue;
  scenarioFocus?: string;
  scenarioFocusCustomNote?: string;
  englishEnabled?: EnglishModuleReviewValue;
  useImportedContextOverride?: boolean;
};

export function emptyImportReviewAnswerState(): ImportReviewAnswerState {
  return { missingChoices: {}, practicalValues: {} };
}

export function shouldShowMissingFieldEditor(
  answers: ImportReviewAnswerState,
  field: string
) {
  return answers.missingChoices[field] === "fill";
}

export function validateSalaryRange(values: PracticalFieldValues) {
  const min = parseSalaryNumber(values.salaryMin);
  const max = parseSalaryNumber(values.salaryMax);

  if (values.salaryMin?.trim() && min === null) {
    return "Minimum maaş sayı olmalı.";
  }
  if (values.salaryMax?.trim() && max === null) {
    return "Maksimum maaş sayı olmalı.";
  }
  if (min !== null && max !== null && min > max) {
    return "Minimum maaş maksimumdan büyük olamaz.";
  }
  return null;
}

export function formatSalaryRange(values: PracticalFieldValues) {
  const min = parseSalaryNumber(values.salaryMin);
  const max = parseSalaryNumber(values.salaryMax);
  const currency = values.salaryCurrency || "TRY";

  if (min !== null && max !== null) {
    return `${formatSalaryNumber(min)}–${formatSalaryNumber(max)} ${currency}`;
  }
  if (min !== null) return `${formatSalaryNumber(min)} ${currency}+`;
  if (max !== null) return `${formatSalaryNumber(max)} ${currency}'ye kadar`;
  return "";
}

export function buildPracticalHiringNotes(
  answers: ImportReviewAnswerState
) {
  const values = answers.practicalValues;
  const notes = [
    values.location?.trim() ? `Lokasyon: ${values.location.trim()}` : null,
    values.workModel ? `Çalışma modeli: ${workModelLabel(values.workModel)}` : null,
    formatSalaryRange(values)
      ? `Maaş aralığı: ${formatSalaryRange(values)}`
      : null,
    formatAvailability(values)
      ? `Başlama tarihi: ${formatAvailability(values)}`
      : null,
    values.onCallOrShift
      ? `Mesai dışı nöbet / alarm sorumluluğu: ${values.onCallOrShift}`
      : null,
  ].filter(Boolean) as string[];

  return notes;
}

function workModelLabel(value: WorkModelValue) {
  if (value === "onsite") return "Ofisten / On-site";
  if (value === "hybrid") return "Hibrit";
  if (value === "remote") return "Uzaktan / Remote";
  return "Belirsiz / görüşmede netleşsin";
}

export function appendPracticalHiringNotes(
  baseText: string | undefined,
  answers: ImportReviewAnswerState
) {
  const notes = buildPracticalHiringNotes(answers);
  const base = baseText?.trim() ?? "";
  if (!notes.length) return base;
  return `${base}\n\nPratik işe alım bilgileri:\n${notes
    .map((note) => `- ${note}`)
    .join("\n")}`.trim();
}

export function serializeImportFieldValue(value: ImportFieldEditValue) {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  return value?.trim() ?? "";
}

export function parseImportFieldDraft(
  value: string,
  kind: ImportFieldEditorKind
): ImportFieldEditValue {
  const trimmed = value.trim();
  if (kind === "list") {
    return value
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (kind === "boolean") {
    if (/^(evet|true|aç|ac|yes)$/i.test(trimmed)) return true;
    if (/^(hayır|hayir|false|kapalı|kapali|no)$/i.test(trimmed)) return false;
    return null;
  }
  return trimmed || null;
}

export function getImportFieldEditValue(
  edits: ImportFieldEdits,
  key: string,
  fallback: ImportFieldEditValue
) {
  return Object.prototype.hasOwnProperty.call(edits, key)
    ? edits[key]?.value
    : fallback;
}

export function getImportFieldVisibleStatus(
  field: { confidence: ImportFieldConfidence; needsHumanReview?: boolean },
  edit?: ImportFieldEdit
): ImportFieldVisibleStatus {
  if (edit?.status === "edited") return "edited";
  if (edit?.status === "confirmed") return "confirmed";
  if (field.confidence === "MISSING") return "missing";
  if (field.needsHumanReview || field.confidence === "MEDIUM" || field.confidence === "LOW") {
    return "review_required";
  }
  return "high";
}

export function getImportFieldVisibleActions(
  field: { confidence: ImportFieldConfidence; needsHumanReview?: boolean },
  edit?: ImportFieldEdit
) {
  const status = getImportFieldVisibleStatus(field, edit);
  return {
    showConfirm: status === "review_required",
    showEdit: status !== "missing",
  };
}

export function stringFromImportEditValue(value: ImportFieldEditValue) {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Evet" : "Hayır";
  return value?.trim() ?? "";
}

export function listFromImportEditValue(value: ImportFieldEditValue) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    return value
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function formatAvailability(values: PracticalFieldValues) {
  if (!values.availability) return "";
  if (values.availability === "Tarih seç") {
    return values.availabilityDate?.trim() || "";
  }
  return values.availability;
}

function parseSalaryNumber(value?: string) {
  const normalized = value?.replace(/[^\d]/g, "") ?? "";
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatSalaryNumber(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 0,
  }).format(value);
}
