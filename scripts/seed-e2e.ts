import { hashPassword } from "@/lib/auth/password";
import { normalizeEmail } from "@/lib/auth/types";
import { prisma } from "@/lib/prisma";

export const E2E_COMPANY_EMAIL = "company-e2e@nedwork.local";
export const E2E_CANDIDATE_EMAIL = "candidate-e2e@nedwork.local";
export const E2E_ADMIN_EMAIL = "admin-e2e@nedwork.local";
export const E2E_PASSWORD = "Test123456!";
export const E2E_COMPANY_NAME = "NEDWORK E2E Company";
export const E2E_CANDIDATE_NAME = "E2E Candidate";

function assertSeedAllowed() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("[E2E SEED] Refusing to seed e2e accounts in production.");
  }
  if (process.env.E2E_SEED_ENABLED !== "true") {
    throw new Error(
      "[E2E SEED] Set E2E_SEED_ENABLED=true to create local e2e accounts."
    );
  }
}

async function main() {
  assertSeedAllowed();

  const passwordHash = await hashPassword(E2E_PASSWORD);
  const companyEmail = normalizeEmail(E2E_COMPANY_EMAIL);
  const candidateEmail = normalizeEmail(E2E_CANDIDATE_EMAIL);
  const adminEmail = normalizeEmail(E2E_ADMIN_EMAIL);

  const result = await prisma.$transaction(async (tx) => {
    const adminUser = await tx.user.upsert({
      where: { email: adminEmail },
      create: {
        name: "E2E Admin User",
        email: adminEmail,
        passwordHash,
        role: "ADMIN",
      },
      update: {
        name: "E2E Admin User",
        passwordHash,
        role: "ADMIN",
      },
    });

    const companyProfile = await tx.companyProfile.upsert({
      where: { companyName: E2E_COMPANY_NAME },
      create: {
        companyName: E2E_COMPANY_NAME,
        sector: "Internal Tools",
        productType: "Local e2e test platform context",
        targetUsers: "NEDA local e2e test users",
        companyDescription:
          "Synthetic company profile used only for local authenticated e2e smoke tests.",
        realBusinessProblems:
          "Validate job analysis, scenario publication, and candidate application smoke flows.",
      },
      update: {
        sector: "Internal Tools",
        productType: "Local e2e test platform context",
        targetUsers: "NEDA local e2e test users",
        companyDescription:
          "Synthetic company profile used only for local authenticated e2e smoke tests.",
        realBusinessProblems:
          "Validate job analysis, scenario publication, and candidate application smoke flows.",
      },
    });

    const companyUser = await tx.user.upsert({
      where: { email: companyEmail },
      create: {
        name: "E2E Company User",
        email: companyEmail,
        passwordHash,
        role: "COMPANY",
      },
      update: {
        name: "E2E Company User",
        passwordHash,
        role: "COMPANY",
      },
    });

    await tx.companyMembership.upsert({
      where: {
        userId_companyProfileId: {
          userId: companyUser.id,
          companyProfileId: companyProfile.id,
        },
      },
      create: {
        userId: companyUser.id,
        companyProfileId: companyProfile.id,
        role: "OWNER",
      },
      update: {
        role: "OWNER",
      },
    });

    const candidateUser = await tx.user.upsert({
      where: { email: candidateEmail },
      create: {
        name: E2E_CANDIDATE_NAME,
        email: candidateEmail,
        passwordHash,
        role: "CANDIDATE",
      },
      update: {
        name: E2E_CANDIDATE_NAME,
        passwordHash,
        role: "CANDIDATE",
      },
    });

    await tx.candidateProfile.upsert({
      where: { userId: candidateUser.id },
      create: {
        userId: candidateUser.id,
        name: E2E_CANDIDATE_NAME,
        email: candidateEmail,
      },
      update: {
        name: E2E_CANDIDATE_NAME,
        email: candidateEmail,
      },
    });

    await tx.session.deleteMany({
      where: { userId: { in: [adminUser.id, companyUser.id, candidateUser.id] } },
    });

    return {
      adminUserId: adminUser.id,
      companyUserId: companyUser.id,
      candidateUserId: candidateUser.id,
      companyProfileId: companyProfile.id,
    };
  });

  console.log("[E2E SEED] status=ready");
  console.log(`[E2E SEED] admin=${E2E_ADMIN_EMAIL}`);
  console.log(`[E2E SEED] company=${E2E_COMPANY_EMAIL}`);
  console.log(`[E2E SEED] candidate=${E2E_CANDIDATE_EMAIL}`);
  console.log(`[E2E SEED] companyProfileId=${result.companyProfileId}`);
}

main()
  .catch((error) => {
    console.error(
      `[E2E SEED] status=failed reason=${
        error instanceof Error ? error.message : String(error)
      }`
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
