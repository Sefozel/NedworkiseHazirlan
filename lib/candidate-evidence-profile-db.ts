import { prisma } from "@/lib/prisma";

export function includeCandidateEvidenceProfileReferences() {
  return {
    references: {
      where: { deletedAt: null },
      orderBy: { createdAt: "asc" },
    },
  } as const;
}

export async function getOrCreateCandidateEvidenceProfileForUser({
  userId,
  name,
  email,
}: {
  userId: string;
  name?: string | null;
  email: string;
}) {
  const existing = await prisma.candidateProfile.findUnique({
    where: { userId },
    include: includeCandidateEvidenceProfileReferences(),
  });
  if (existing) return existing;

  return prisma.candidateProfile.create({
    data: {
      userId,
      name: name || email,
      email,
    },
    include: includeCandidateEvidenceProfileReferences(),
  });
}
