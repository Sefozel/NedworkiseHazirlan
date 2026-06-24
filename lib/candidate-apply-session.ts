import type { Prisma } from "@prisma/client";
import type { SessionUser } from "@/lib/auth/session";
import {
  CandidateAccountConflictError,
  type CandidateAccountResult,
} from "@/lib/candidate-account";
import { normalizeEmail } from "@/lib/auth/types";

export type CandidateApplyInitialProfile = {
  fullName?: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  experienceLevel?: "" | "Junior" | "Mid" | "Senior";
};

export function buildCandidateApplyInitialProfile(
  session: SessionUser
): CandidateApplyInitialProfile {
  const profile = session.user.candidateProfile;
  return {
    fullName: profile?.name || session.user.name || "",
    email: profile?.email || session.user.email || "",
    phone: profile?.phone ?? "",
    linkedinUrl: profile?.linkedinUrl ?? "",
    githubUrl: profile?.githubUrl ?? "",
  };
}

export async function resolveLoggedInCandidateAccount({
  tx,
  userId,
  fullName,
  phone,
  normalizedPhone,
}: {
  tx: Prisma.TransactionClient;
  userId: string;
  fullName: string;
  phone?: string;
  normalizedPhone?: string;
}): Promise<CandidateAccountResult> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    include: { candidateProfile: true },
  });
  if (!user || user.role !== "CANDIDATE") {
    throw new CandidateAccountConflictError();
  }

  const normalizedEmail = normalizeEmail(user.email);
  const candidateProfile =
    user.candidateProfile ??
    (await tx.candidateProfile.create({
      data: {
        userId: user.id,
        name: user.name || fullName,
        email: normalizedEmail,
        phone,
        normalizedPhone,
      },
    }));

  if (user.candidateProfile && normalizedPhone && !user.candidateProfile.normalizedPhone) {
    await tx.candidateProfile.update({
      where: { id: user.candidateProfile.id },
      data: { phone, normalizedPhone },
    });
    candidateProfile.phone = phone ?? candidateProfile.phone;
    candidateProfile.normalizedPhone = normalizedPhone;
  }

  return {
    user,
    candidateProfile,
    createdUser: false,
    createdCandidateProfile: !user.candidateProfile,
    normalizedEmail,
  };
}
