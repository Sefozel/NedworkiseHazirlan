import { normalizeEmail } from "@/lib/auth/types";
import { prisma } from "@/lib/prisma";

const E2E_COMPANY_EMAIL = "company-e2e@nedwork.local";
const E2E_CANDIDATE_EMAIL = "candidate-e2e@nedwork.local";
const E2E_COMPANY_NAME = "NEDWORK E2E Company";

function assertCleanupAllowed() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("[E2E CLEANUP] Refusing to cleanup e2e data in production.");
  }
  if (process.env.E2E_SEED_ENABLED !== "true") {
    throw new Error(
      "[E2E CLEANUP] Set E2E_SEED_ENABLED=true to cleanup local e2e accounts."
    );
  }
}

async function main() {
  assertCleanupAllowed();
  const companyEmail = normalizeEmail(E2E_COMPANY_EMAIL);
  const candidateEmail = normalizeEmail(E2E_CANDIDATE_EMAIL);

  const result = await prisma.$transaction(async (tx) => {
    const companyProfile = await tx.companyProfile.findUnique({
      where: { companyName: E2E_COMPANY_NAME },
      select: { id: true },
    });
    const users = await tx.user.findMany({
      where: { email: { in: [companyEmail, candidateEmail] } },
      select: { id: true, email: true },
    });

    if (companyProfile) {
      await tx.companyProfile.delete({ where: { id: companyProfile.id } });
    }
    if (users.length) {
      await tx.user.deleteMany({ where: { id: { in: users.map((user) => user.id) } } });
    }

    return {
      removedCompanyProfile: Boolean(companyProfile),
      removedUsers: users.length,
    };
  });

  console.log(
    `[E2E CLEANUP] status=done removedCompanyProfile=${result.removedCompanyProfile} removedUsers=${result.removedUsers}`
  );
}

main()
  .catch((error) => {
    console.error(
      `[E2E CLEANUP] status=failed reason=${
        error instanceof Error ? error.message : String(error)
      }`
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
