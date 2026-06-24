"use server";

import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { normalizePhone, InvalidPhoneError } from "@/lib/candidate-account";
import {
  AVAILABILITY_LABELS,
  WORK_MODEL_LABELS,
  isReferenceSharingConsent,
  normalizeOptionalText,
  normalizeOptionalUrl,
  parseOptionalInt,
} from "@/lib/candidate-evidence-profile";
import { getOrCreateCandidateEvidenceProfileForUser } from "@/lib/candidate-evidence-profile-db";
import { prisma } from "@/lib/prisma";

const PROFILE_PATH = "/candidate/profile";
const CURRENCIES = new Set(["TRY", "USD", "EUR"]);

async function requireStrictCandidate() {
  const session = await requireUser(PROFILE_PATH);
  if (session.user.role !== "CANDIDATE") notFound();
  return session;
}

function redirectWithStatus(kind: "saved" | "error", message?: string): never {
  const params = new URLSearchParams();
  params.set(kind, message ?? "1");
  redirect(`${PROFILE_PATH}?${params.toString()}`);
}

function readEnumValue(
  formData: FormData,
  key: string,
  allowed: Set<string> | string[]
) {
  const value = normalizeOptionalText(formData.get(key));
  if (!value) return null;
  const list = Array.isArray(allowed) ? allowed : Array.from(allowed);
  if (!list.includes(value)) {
    throw new Error("Geçersiz seçim yapıldı.");
  }
  return value;
}

function readPhone(formData: FormData) {
  const phone = normalizeOptionalText(formData.get("phone"));
  if (!phone) return { phone: null, normalizedPhone: null };
  try {
    return { phone, normalizedPhone: normalizePhone(phone) };
  } catch (error) {
    if (error instanceof InvalidPhoneError) {
      throw new Error(error.message);
    }
    throw error;
  }
}

function readSalary(formData: FormData) {
  const salaryVisible = String(formData.get("salaryVisible") ?? "") === "true";
  const salaryExpectationMin = parseOptionalInt(formData.get("salaryExpectationMin"));
  const salaryExpectationMax = parseOptionalInt(formData.get("salaryExpectationMax"));
  if (
    typeof salaryExpectationMin === "number" &&
    typeof salaryExpectationMax === "number" &&
    salaryExpectationMin > salaryExpectationMax
  ) {
    throw new Error("Minimum maaş beklentisi maksimumdan büyük olamaz.");
  }
  const currency = readEnumValue(formData, "salaryCurrency", CURRENCIES) ?? "TRY";
  return {
    salaryVisible,
    salaryExpectationMin,
    salaryExpectationMax,
    salaryCurrency: salaryExpectationMin || salaryExpectationMax ? currency : null,
  };
}

function readAvailability(formData: FormData) {
  const availabilityType = readEnumValue(
    formData,
    "availabilityType",
    Object.keys(AVAILABILITY_LABELS)
  );
  const rawDate = normalizeOptionalText(formData.get("availabilityDate"));
  const availabilityDate =
    availabilityType === "DATE" && rawDate ? new Date(`${rawDate}T00:00:00`) : null;
  if (availabilityDate && Number.isNaN(availabilityDate.getTime())) {
    throw new Error("Başlama tarihi geçerli değil.");
  }
  return { availabilityType, availabilityDate };
}

export async function updateCandidateEvidenceProfileAction(formData: FormData) {
  const session = await requireStrictCandidate();
  let errorMessage: string | null = null;
  try {
    const profile = await getOrCreateCandidateEvidenceProfileForUser({
      userId: session.user.id,
      name: session.user.name,
      email: session.user.email,
    });
    const name = normalizeOptionalText(formData.get("name"));
    if (!name) throw new Error("Ad soyad zorunludur.");
    const { phone, normalizedPhone } = readPhone(formData);
    const salary = readSalary(formData);
    const availability = readAvailability(formData);
    const preferredWorkModel = readEnumValue(
      formData,
      "preferredWorkModel",
      Object.keys(WORK_MODEL_LABELS)
    );

    await prisma.$transaction([
      prisma.user.update({
        where: { id: session.user.id },
        data: { name },
      }),
      prisma.candidateProfile.update({
        where: { id: profile.id },
        data: {
          name,
          phone,
          normalizedPhone,
          location: normalizeOptionalText(formData.get("location")),
          preferredWorkModel,
          ...salary,
          ...availability,
          githubUrl: normalizeOptionalUrl(formData.get("githubUrl")),
          linkedinUrl: normalizeOptionalUrl(formData.get("linkedinUrl")),
          portfolioUrl: normalizeOptionalUrl(formData.get("portfolioUrl")),
          projectNote: normalizeOptionalText(formData.get("projectNote")),
        },
      }),
    ]);

  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Profil kaydedilemedi.";
  }
  if (errorMessage) redirectWithStatus("error", errorMessage);
  revalidatePath("/candidate");
  revalidatePath(PROFILE_PATH);
  redirectWithStatus("saved");
}

function readReferenceInput(formData: FormData) {
  const fullName = normalizeOptionalText(formData.get("referenceFullName"));
  if (!fullName) throw new Error("Referans için ad soyad girin.");
  const sharingConsent =
    normalizeOptionalText(formData.get("sharingConsent")) ?? "HIDDEN";
  if (!isReferenceSharingConsent(sharingConsent)) {
    throw new Error("Referans paylaşım izni geçersiz.");
  }
  return {
    fullName,
    company: normalizeOptionalText(formData.get("referenceCompany")),
    title: normalizeOptionalText(formData.get("referenceTitle")),
    relationship: normalizeOptionalText(formData.get("referenceRelationship")),
    email: normalizeOptionalText(formData.get("referenceEmail")),
    phone: normalizeOptionalText(formData.get("referencePhone")),
    note: normalizeOptionalText(formData.get("referenceNote")),
    sharingConsent,
  };
}

export async function addCandidateReferenceAction(formData: FormData) {
  const session = await requireStrictCandidate();
  let errorMessage: string | null = null;
  try {
    const profile = await getOrCreateCandidateEvidenceProfileForUser({
      userId: session.user.id,
      name: session.user.name,
      email: session.user.email,
    });
    await prisma.candidateReference.create({
      data: {
        candidateProfileId: profile.id,
        ...readReferenceInput(formData),
      },
    });
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Referans eklenemedi.";
  }
  if (errorMessage) redirectWithStatus("error", errorMessage);
  revalidatePath(PROFILE_PATH);
  redirectWithStatus("saved", "Referans eklendi.");
}

export async function updateCandidateReferenceAction(formData: FormData) {
  const session = await requireStrictCandidate();
  const referenceId = normalizeOptionalText(formData.get("referenceId"));
  if (!referenceId) redirectWithStatus("error", "Referans bulunamadı.");
  let errorMessage: string | null = null;
  try {
    await getOrCreateCandidateEvidenceProfileForUser({
      userId: session.user.id,
      name: session.user.name,
      email: session.user.email,
    });
    await prisma.candidateReference.updateMany({
      where: {
        id: referenceId,
        deletedAt: null,
        candidateProfile: { userId: session.user.id },
      },
      data: readReferenceInput(formData),
    });
  } catch (error) {
    errorMessage =
      error instanceof Error ? error.message : "Referans güncellenemedi.";
  }
  if (errorMessage) redirectWithStatus("error", errorMessage);
  revalidatePath(PROFILE_PATH);
  redirectWithStatus("saved", "Referans güncellendi.");
}

export async function removeCandidateReferenceAction(formData: FormData) {
  const session = await requireStrictCandidate();
  const referenceId = normalizeOptionalText(formData.get("referenceId"));
  if (!referenceId) redirectWithStatus("error", "Referans bulunamadı.");
  await prisma.candidateReference.updateMany({
    where: {
      id: referenceId,
      deletedAt: null,
      candidateProfile: { userId: session.user.id },
    },
    data: { deletedAt: new Date() },
  });
  revalidatePath(PROFILE_PATH);
  redirectWithStatus("saved", "Referans kaldırıldı.");
}
