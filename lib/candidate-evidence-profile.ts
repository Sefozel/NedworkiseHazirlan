import type {
  CandidateApplication,
  CandidateEvidenceProfile,
  CandidateEvidenceReference,
  CandidateReferenceSharingConsent,
} from "@/types";

export const CANDIDATE_REFERENCE_CONSENTS: CandidateReferenceSharingConsent[] = [
  "HIDDEN",
  "ON_REQUEST",
  "SHARE_WITH_APPLIED_COMPANIES",
];

export const WORK_MODEL_LABELS: Record<string, string> = {
  OFFICE: "Ofis",
  HYBRID: "Hibrit",
  REMOTE: "Remote",
  FLEXIBLE: "Farketmez",
};

export const AVAILABILITY_LABELS: Record<string, string> = {
  IMMEDIATE: "Hemen",
  TWO_WEEKS: "2 hafta içinde",
  ONE_MONTH: "1 ay içinde",
  DATE: "Tarih seçildi",
  DISCUSS: "Görüşmede netleşsin",
};

export type CandidateEvidenceProfileSummary = {
  evidenceItems: string[];
  openItems: string[];
  links: Array<{ label: string; href: string }>;
  referenceStatus: string;
  referenceDisclosure: CandidateReferenceDisclosure;
};

export type CandidateReferenceDisclosureAudience = "company" | "admin" | "candidate";

export type CandidateReferenceDisclosure = {
  hasReferences: boolean;
  status: string;
  message: string;
  visibleReferences: CandidateEvidenceReference[];
};

export function canCandidateAccessEvidenceProfile({
  userId,
  profileUserId,
}: {
  userId: string;
  profileUserId: string;
}) {
  return userId === profileUserId;
}

export function canCompanyViewCandidateEvidenceProfile({
  applicationCompanyProfileId,
  companyProfileIds,
}: {
  applicationCompanyProfileId?: string | null;
  companyProfileIds: string[];
}) {
  return Boolean(
    applicationCompanyProfileId &&
      companyProfileIds.includes(applicationCompanyProfileId)
  );
}

export function isReferenceSharingConsent(
  value: string
): value is CandidateReferenceSharingConsent {
  return CANDIDATE_REFERENCE_CONSENTS.includes(
    value as CandidateReferenceSharingConsent
  );
}

export function normalizeOptionalText(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text || null;
}

export function normalizeOptionalUrl(value: FormDataEntryValue | null) {
  const text = normalizeOptionalText(value);
  if (!text) return null;
  const withProtocol = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
    return url.toString();
  } catch {
    throw new Error("Lütfen geçerli bir URL girin.");
  }
}

export function parseOptionalInt(value: FormDataEntryValue | null) {
  const text = normalizeOptionalText(value);
  if (!text) return null;
  const parsed = Number.parseInt(text, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error("Maaş beklentisi pozitif bir sayı olmalı.");
  }
  return parsed;
}

export function formatWorkModel(value?: string | null) {
  return value ? WORK_MODEL_LABELS[value] ?? value : null;
}

export function formatAvailability(profile?: CandidateEvidenceProfile) {
  if (!profile?.availabilityType) return null;
  if (profile.availabilityType === "DATE" && profile.availabilityDate) {
    return new Intl.DateTimeFormat("tr-TR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(profile.availabilityDate));
  }
  return AVAILABILITY_LABELS[profile.availabilityType] ?? profile.availabilityType;
}

export function formatSalaryExpectation(profile?: CandidateEvidenceProfile) {
  if (!profile?.salaryVisible) return null;
  const min = profile.salaryExpectationMin;
  const max = profile.salaryExpectationMax;
  if (typeof min !== "number" && typeof max !== "number") return null;
  const currency = profile.salaryCurrency || "TRY";
  if (typeof min === "number" && typeof max === "number") {
    return `${formatAmount(min)}–${formatAmount(max)} ${currency}`;
  }
  if (typeof min === "number") return `${formatAmount(min)}+ ${currency}`;
  return `${formatAmount(max as number)} ${currency} üst sınır`;
}

export function referenceSharingSummary(
  references: CandidateEvidenceReference[] = []
) {
  const active = activeReferences(references);
  if (!active.length) return "Referans: adaydan istenebilir";
  if (
    active.some(
      (reference) => reference.sharingConsent === "SHARE_WITH_APPLIED_COMPANIES"
    )
  ) {
    return "Referans mevcut, paylaşım izni var";
  }
  if (
    active.some((reference) => reference.sharingConsent === "ON_REQUEST")
  ) {
    return "Referans mevcut, talep edilebilir";
  }
  return "Referans mevcut, gizli";
}

export function visibleReferenceDetailsForCompany({
  references,
  canViewProfile,
}: {
  references: CandidateEvidenceReference[];
  canViewProfile: boolean;
}) {
  if (!canViewProfile) return [];
  return activeReferences(references).filter(
    (reference) => reference.sharingConsent === "SHARE_WITH_APPLIED_COMPANIES"
  );
}

export function buildReferenceDisclosure({
  references,
  audience,
  canViewProfile = true,
}: {
  references: CandidateEvidenceReference[];
  audience: CandidateReferenceDisclosureAudience;
  canViewProfile?: boolean;
}): CandidateReferenceDisclosure {
  const active = activeReferences(references);
  const status = referenceSharingSummary(active);
  if (!active.length) {
    return {
      hasReferences: false,
      status,
      message: "Referans henüz eklenmedi.",
      visibleReferences: [],
    };
  }

  if (audience === "admin" || audience === "candidate") {
    return {
      hasReferences: true,
      status,
      message: "Referans detayları izin durumu etiketiyle birlikte gösterilir.",
      visibleReferences: active,
    };
  }

  const visibleReferences = visibleReferenceDetailsForCompany({
    references: active,
    canViewProfile,
  });
  if (visibleReferences.length) {
    return {
      hasReferences: true,
      status,
      message: "Aday bu referans detaylarını başvurduğu firmalarla paylaşılabilir yaptı.",
      visibleReferences,
    };
  }
  if (active.some((reference) => reference.sharingConsent === "ON_REQUEST")) {
    return {
      hasReferences: true,
      status,
      message: "Referans mevcut. Adaydan paylaşım izni talep edilebilir.",
      visibleReferences: [],
    };
  }
  return {
    hasReferences: true,
    status,
    message: "Referans mevcut ancak aday paylaşım izni vermemiş.",
    visibleReferences: [],
  };
}

export function buildCandidateEvidenceProfileSummary(
  candidate: CandidateApplication,
  audience: CandidateReferenceDisclosureAudience = "company",
  canViewProfile = true
): CandidateEvidenceProfileSummary {
  const profile = candidate.candidateEvidenceProfile;
  const phone = profile?.phone ?? candidate.phone ?? candidate.normalizedPhone;
  const githubHref = safeExternalHref(
    profile?.githubUrl ?? candidate.githubUrl ?? candidate.githubProject.repoUrl
  );
  const linkedinHref = safeExternalHref(profile?.linkedinUrl ?? candidate.linkedinUrl);
  const portfolioHref = safeExternalHref(profile?.portfolioUrl);
  const hasProjectNote = Boolean(
    profile?.projectNote?.trim() || candidate.githubProject.note?.trim()
  );
  const hasProjectEvidence = Boolean(githubHref || portfolioHref || hasProjectNote);
  const location = profile?.location?.trim();
  const workModel = formatWorkModel(profile?.preferredWorkModel);
  const availability = formatAvailability(profile);
  const salary = formatSalaryExpectation(profile);
  const referenceStatus = referenceSharingSummary(profile?.references ?? []);
  const activeReferenceCount = activeReferences(profile?.references ?? []).length;
  const referenceDisclosure = buildReferenceDisclosure({
    references: profile?.references ?? [],
    audience,
    canViewProfile,
  });

  const evidenceItems = [
    phone ? "Telefon var" : null,
    location ? `Lokasyon: ${location}` : null,
    workModel ? `Çalışma: ${workModel}` : null,
    availability ? `Başlama: ${availability}` : null,
    salary ? `Maaş beklentisi: ${salary}` : null,
    hasProjectEvidence
      ? hasProjectNote
        ? "Proje notu var"
        : portfolioHref
          ? "Portfolyo var"
          : "GitHub var"
      : null,
    linkedinHref ? "LinkedIn var" : null,
    referenceStatus,
  ].filter((item): item is string => Boolean(item));

  const openItems = [
    location ? null : "Lokasyon",
    workModel ? null : "Çalışma modeli",
    availability ? null : "Başlama tarihi",
    salary ? null : "Maaş beklentisi",
    hasProjectEvidence ? null : "Proje/portfolyo kanıtı",
    activeReferenceCount ? null : "Referans",
  ].filter((item): item is string => Boolean(item));

  return {
    evidenceItems: evidenceItems.length ? evidenceItems : ["Email var"],
    openItems,
    links: [
      githubHref ? { label: "GitHub", href: githubHref } : null,
      linkedinHref ? { label: "LinkedIn", href: linkedinHref } : null,
      portfolioHref ? { label: "Portfolyo", href: portfolioHref } : null,
    ].filter((item): item is { label: string; href: string } => Boolean(item)),
    referenceStatus,
    referenceDisclosure,
  };
}

function activeReferences(references: CandidateEvidenceReference[] = []) {
  return references.filter((reference) => !reference.deletedAt);
}

function safeExternalHref(value?: string | null) {
  const trimmed = value?.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

function formatAmount(value: number) {
  return new Intl.NumberFormat("tr-TR").format(value);
}
