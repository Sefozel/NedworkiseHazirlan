import type { Prisma, User, CandidateProfile } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { normalizeEmail } from "@/lib/auth/types";

export const TEMP_CANDIDATE_PASSWORD = "123";

export class CandidateAccountConflictError extends Error {
  constructor() {
    super(
      "Bu email başka bir hesap türüyle kullanılıyor. Başvuru için farklı bir email kullanın veya destek ile iletişime geçin."
    );
    this.name = "CandidateAccountConflictError";
  }
}

type CandidateAccountTx = Prisma.TransactionClient;

export type CandidateAccountResult = {
  user: User;
  candidateProfile: CandidateProfile;
  createdUser: boolean;
  createdCandidateProfile: boolean;
  normalizedEmail: string;
};

export class InvalidPhoneError extends Error {
  constructor() {
    super("Lütfen geçerli bir telefon numarası girin.");
    this.name = "InvalidPhoneError";
  }
}

export type DuplicateApplicationMatchReason =
  | "email"
  | "phone"
  | "candidate"
  | "multiple";

export type DuplicateApplicationResult = {
  id: string;
  status: string;
  userId: string | null;
  candidateProfileId: string | null;
  matchReason: DuplicateApplicationMatchReason;
};

export function normalizePhone(phone: string) {
  const digits = phone.trim().replace(/\D/g, "");
  let normalized = digits;
  if (normalized.length === 12 && normalized.startsWith("90")) {
    normalized = normalized.slice(2);
  }
  if (normalized.length === 11 && normalized.startsWith("0")) {
    normalized = normalized.slice(1);
  }
  if (normalized.length < 10) {
    throw new InvalidPhoneError();
  }
  return normalized;
}

export async function resolveCandidateAccountForSubmission({
  tx,
  fullName,
  email,
  phone,
  normalizedPhone,
}: {
  tx: CandidateAccountTx;
  fullName: string;
  email: string;
  phone?: string;
  normalizedPhone?: string;
}): Promise<CandidateAccountResult> {
  const normalizedEmail = normalizeEmail(email);
  const existingUser = await tx.user.findUnique({
    where: { email: normalizedEmail },
    include: { candidateProfile: true },
  });

  if (existingUser && existingUser.role !== "CANDIDATE") {
    throw new CandidateAccountConflictError();
  }

  if (existingUser) {
    const candidateProfile =
      existingUser.candidateProfile ??
      (await tx.candidateProfile.create({
        data: {
          userId: existingUser.id,
          name: existingUser.name || fullName,
          email: normalizedEmail,
          phone,
          normalizedPhone,
        },
      }));
    if (
      existingUser.candidateProfile &&
      normalizedPhone &&
      !existingUser.candidateProfile.normalizedPhone
    ) {
      await tx.candidateProfile.update({
        where: { id: existingUser.candidateProfile.id },
        data: { phone, normalizedPhone },
      });
      candidateProfile.phone = phone ?? candidateProfile.phone;
      candidateProfile.normalizedPhone = normalizedPhone;
    }
    return {
      user: existingUser,
      candidateProfile,
      createdUser: false,
      createdCandidateProfile: !existingUser.candidateProfile,
      normalizedEmail,
    };
  }

  const user = await tx.user.create({
    data: {
      name: fullName,
      email: normalizedEmail,
      passwordHash: await hashPassword(TEMP_CANDIDATE_PASSWORD, {
        enforceMinimumLength: false,
      }),
      role: "CANDIDATE",
    },
  });
  const candidateProfile = await tx.candidateProfile.create({
    data: {
      userId: user.id,
      name: fullName,
      email: normalizedEmail,
      phone,
      normalizedPhone,
    },
  });

  return {
    user,
    candidateProfile,
    createdUser: true,
    createdCandidateProfile: true,
    normalizedEmail,
  };
}

export async function findDuplicateApplicationForJob({
  tx,
  jobAnalysisId,
  normalizedEmail,
  normalizedPhone,
  userId,
  candidateProfileId,
}: {
  tx: CandidateAccountTx;
  jobAnalysisId: string;
  normalizedEmail: string;
  normalizedPhone: string;
  userId?: string;
  candidateProfileId?: string;
}): Promise<DuplicateApplicationResult | null> {
  const rows = await tx.candidateApplication.findMany({
    where: {
      jobAnalysisId,
      OR: [
        userId ? { userId } : undefined,
        candidateProfileId ? { candidateProfileId } : undefined,
        { normalizedEmail },
        { email: normalizedEmail },
        { normalizedPhone },
      ].filter(Boolean) as Prisma.CandidateApplicationWhereInput[],
    },
    orderBy: { appliedAt: "desc" },
    select: {
      id: true,
      status: true,
      userId: true,
      candidateProfileId: true,
      email: true,
      normalizedEmail: true,
      normalizedPhone: true,
    },
  });

  const duplicate =
    rows.find((row) => row.status === "evaluated") ??
    rows.find((row) => row.status === "submitted") ??
    rows[0] ??
    null;
  if (!duplicate) return null;

  const reasons = new Set<Exclude<DuplicateApplicationMatchReason, "multiple">>();
  if (
    duplicate.normalizedEmail === normalizedEmail ||
    duplicate.email.toLocaleLowerCase("tr-TR").trim() === normalizedEmail
  ) {
    reasons.add("email");
  }
  if (duplicate.normalizedPhone === normalizedPhone) {
    reasons.add("phone");
  }
  if (
    (userId && duplicate.userId === userId) ||
    (candidateProfileId && duplicate.candidateProfileId === candidateProfileId)
  ) {
    reasons.add("candidate");
  }

  return {
    id: duplicate.id,
    status: duplicate.status,
    userId: duplicate.userId,
    candidateProfileId: duplicate.candidateProfileId,
    matchReason: reasons.size > 1 ? "multiple" : reasons.values().next().value ?? "email",
  };
}

export function duplicateApplicationMessage(reason: DuplicateApplicationMatchReason) {
  if (reason === "email") {
    return "Bu email adresiyle bu ilana daha önce başvuru yapılmış. Yeni başvuru oluşturulmadı. Başvurunuzu aday hesabınızdan takip edebilirsiniz.";
  }
  if (reason === "phone") {
    return "Bu telefon numarasıyla bu ilana daha önce başvuru yapılmış. Her aday aynı ilana yalnızca bir kez başvurabilir. Yeni başvuru oluşturulmadı.";
  }
  return "Bu ilana daha önce başvurdunuz. Yeni başvuru oluşturulmadı. Başvurunuzu aday hesabınızdan takip edebilirsiniz.";
}
