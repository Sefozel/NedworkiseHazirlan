import assert from "node:assert/strict";
import { hashPassword } from "@/lib/auth/password";
import { normalizeEmail } from "@/lib/auth/types";
import {
  CandidateAccountConflictError,
  InvalidPhoneError,
  findDuplicateApplicationForJob,
  normalizePhone,
  resolveCandidateAccountForSubmission,
} from "@/lib/candidate-account";
import { prisma } from "@/lib/prisma";

async function main() {
  const suffix = Date.now();
  const createdIds: {
    users: string[];
    applications: string[];
    scenarioPackages: string[];
    jobAnalyses: string[];
    companies: string[];
  } = {
    users: [],
    applications: [],
    scenarioPackages: [],
    jobAnalyses: [],
    companies: [],
  };

  try {
    assert.equal(normalizeEmail("  DUPLICATE@NEDA.LOCAL "), "duplicate@neda.local");
    assert.equal(normalizePhone("+90 555 111 22 33"), "5551112233");
    assert.equal(normalizePhone("0555 111 22 33"), "5551112233");
    assert.equal(normalizePhone("5551112233"), "5551112233");
    assert.throws(() => normalizePhone(""), InvalidPhoneError);

    const role = await prisma.role.findFirst();
    assert.ok(role, "Seed role is required for duplicate apply test.");

    const company = await prisma.companyProfile.create({
      data: {
        companyName: `Duplicate Apply Test ${suffix}`,
        sector: "SaaS",
        productType: "Support platform",
        targetUsers: "Support teams",
        companyDescription: "Duplicate guard test company",
        realBusinessProblems: "Duplicate apply guard",
      },
    });
    createdIds.companies.push(company.id);

    const jobOne = await createJob(company.id, `Duplicate Job One ${suffix}`);
    const jobTwo = await createJob(company.id, `Duplicate Job Two ${suffix}`);
    createdIds.jobAnalyses.push(jobOne.id, jobTwo.id);

    const packageOne = await createPackage(jobOne.id, suffix, "one");
    const packageTwo = await createPackage(jobTwo.id, suffix, "two");
    createdIds.scenarioPackages.push(packageOne.id, packageTwo.id);

    const normalizedPhone = normalizePhone("+90 555 111 22 33");
    const account = await prisma.$transaction((tx) =>
      resolveCandidateAccountForSubmission({
        tx,
        fullName: "Duplicate Candidate",
        email: `duplicate-${suffix}@neda.local`,
        phone: "+90 555 111 22 33",
        normalizedPhone,
      })
    );
    createdIds.users.push(account.user.id);
    const originalPasswordHash = account.user.passwordHash;

    const application = await createApplication({
      roleId: role.id,
      userId: account.user.id,
      candidateProfileId: account.candidateProfile.id,
      companyProfileId: company.id,
      jobAnalysisId: jobOne.id,
      scenarioPackageId: packageOne.id,
      fullName: "Duplicate Candidate",
      email: account.normalizedEmail,
      phone: "+90 555 111 22 33",
    });
    createdIds.applications.push(application.id);

    const duplicateByEmail = await prisma.$transaction((tx) =>
      findDuplicateApplicationForJob({
        tx,
        jobAnalysisId: jobOne.id,
        normalizedEmail: account.normalizedEmail,
        normalizedPhone: normalizePhone("555 222 33 44"),
      })
    );
    assert.equal(duplicateByEmail?.id, application.id);
    assert.equal(duplicateByEmail?.matchReason, "email");

    const duplicateByPhone = await prisma.$transaction((tx) =>
      findDuplicateApplicationForJob({
        tx,
        jobAnalysisId: jobOne.id,
        normalizedEmail: `different-${suffix}@neda.local`,
        normalizedPhone,
      })
    );
    assert.equal(duplicateByPhone?.id, application.id);
    assert.equal(duplicateByPhone?.matchReason, "phone");

    const duplicateByCandidate = await prisma.$transaction((tx) =>
      findDuplicateApplicationForJob({
        tx,
        jobAnalysisId: jobOne.id,
        normalizedEmail: `other-${suffix}@neda.local`,
        normalizedPhone: normalizePhone("555 333 44 55"),
        userId: account.user.id,
        candidateProfileId: account.candidateProfile.id,
      })
    );
    assert.equal(duplicateByCandidate?.id, application.id);
    assert.equal(duplicateByCandidate?.matchReason, "candidate");

    const differentJobByEmail = await prisma.$transaction((tx) =>
      findDuplicateApplicationForJob({
        tx,
        jobAnalysisId: jobTwo.id,
        normalizedEmail: account.normalizedEmail,
        normalizedPhone,
        userId: account.user.id,
        candidateProfileId: account.candidateProfile.id,
      })
    );
    assert.equal(differentJobByEmail, null);

    const secondApplication = await createApplication({
      roleId: role.id,
      userId: account.user.id,
      candidateProfileId: account.candidateProfile.id,
      companyProfileId: company.id,
      jobAnalysisId: jobTwo.id,
      scenarioPackageId: packageTwo.id,
      fullName: "Duplicate Candidate",
      email: account.normalizedEmail,
      phone: "+90 555 111 22 33",
    });
    createdIds.applications.push(secondApplication.id);

    const reused = await prisma.$transaction((tx) =>
      resolveCandidateAccountForSubmission({
        tx,
        fullName: "Duplicate Candidate",
        email: account.normalizedEmail,
        phone: "+90 555 999 88 77",
        normalizedPhone: normalizePhone("+90 555 999 88 77"),
      })
    );
    assert.equal(reused.user.id, account.user.id);
    assert.equal(reused.createdUser, false);
    const unchangedUser = await prisma.user.findUniqueOrThrow({
      where: { id: account.user.id },
    });
    assert.equal(unchangedUser.passwordHash, originalPasswordHash);

    const blockedPasswordHash = await hashPassword("blocked-password");
    const companyUser = await prisma.user.create({
      data: {
        email: `company-conflict-${suffix}@neda.local`,
        name: "Company Conflict",
        passwordHash: blockedPasswordHash,
        role: "COMPANY",
      },
    });
    const adminUser = await prisma.user.create({
      data: {
        email: `admin-conflict-${suffix}@neda.local`,
        name: "Admin Conflict",
        passwordHash: blockedPasswordHash,
        role: "ADMIN",
      },
    });
    createdIds.users.push(companyUser.id, adminUser.id);
    await assert.rejects(
      () =>
        prisma.$transaction((tx) =>
          resolveCandidateAccountForSubmission({
            tx,
            fullName: "Company Conflict",
            email: companyUser.email,
            phone: "5551112233",
            normalizedPhone,
          })
        ),
      CandidateAccountConflictError
    );
    await assert.rejects(
      () =>
        prisma.$transaction((tx) =>
          resolveCandidateAccountForSubmission({
            tx,
            fullName: "Admin Conflict",
            email: adminUser.email,
            phone: "5551112233",
            normalizedPhone,
          })
        ),
      CandidateAccountConflictError
    );

    const beforeDuplicateAttemptCount = await prisma.candidateApplication.count({
      where: { jobAnalysisId: jobOne.id },
    });
    const beforeEvaluationCount = await prisma.evaluation.count({
      where: { candidateId: application.id },
    });
    const blockedDuplicate = await prisma.$transaction(async (tx) => {
      const duplicate = await findDuplicateApplicationForJob({
        tx,
        jobAnalysisId: jobOne.id,
        normalizedEmail: account.normalizedEmail,
        normalizedPhone,
        userId: account.user.id,
        candidateProfileId: account.candidateProfile.id,
      });
      if (duplicate) return duplicate;
      throw new Error("Duplicate guard did not block create.");
    });
    assert.equal(blockedDuplicate.id, application.id);
    assert.equal(
      await prisma.candidateApplication.count({
        where: { jobAnalysisId: jobOne.id },
      }),
      beforeDuplicateAttemptCount
    );
    assert.equal(
      await prisma.evaluation.count({ where: { candidateId: application.id } }),
      beforeEvaluationCount
    );

    console.log("Public apply duplicate guard tests passed.");
  } finally {
    await prisma.candidateApplication.deleteMany({
      where: { id: { in: createdIds.applications } },
    });
    await prisma.scenarioPackage.deleteMany({
      where: { id: { in: createdIds.scenarioPackages } },
    });
    await prisma.jobAnalysis.deleteMany({
      where: { id: { in: createdIds.jobAnalyses } },
    });
    await prisma.companyMembership.deleteMany({
      where: { userId: { in: createdIds.users } },
    });
    await prisma.candidateProfile.deleteMany({
      where: { userId: { in: createdIds.users } },
    });
    await prisma.session.deleteMany({
      where: { userId: { in: createdIds.users } },
    });
    await prisma.user.deleteMany({ where: { id: { in: createdIds.users } } });
    await prisma.companyProfile.deleteMany({
      where: { id: { in: createdIds.companies } },
    });
    await prisma.$disconnect();
  }
}

async function createJob(companyProfileId: string, jobTitle: string) {
  return prisma.jobAnalysis.create({
    data: {
      companyProfileId,
      jobTitle,
      roleFamily: "Full-stack",
      seniority: "Junior",
      jobPostText: "Duplicate guard test job",
      firstMonthResponsibilities: "Investigate support issues",
      successDefinition: "Clear technical communication",
      analysisDepth: "Hızlı Analiz",
      candidateTimeLimit: "12 dakika",
      scenarioPreference: "Debugging senaryosu",
      analysisOutputJson: "{}",
      scenarioBriefJson: "{}",
      publicationStatus: "PUBLISHED",
      publishedAt: new Date(),
    },
  });
}

async function createPackage(
  jobAnalysisId: string,
  suffix: number,
  variant: string
) {
  return prisma.scenarioPackage.create({
    data: {
      jobAnalysisId,
      sourceScenarioSuggestionId: `duplicate-${variant}-${suffix}`,
      status: "PUBLISHED",
      title: `Duplicate guard scenario ${variant}`,
      variant,
      scenarioType: "Debugging",
      difficulty: "Junior",
      estimatedDurationMinutes: 12,
      companyContext: "Support dashboard",
      problemContext: "Status mismatch",
      reportedProblemJson: JSON.stringify(["Customer sees a mismatch"]),
      candidateTask: "Explain what you would check first.",
      answerFieldsJson: JSON.stringify(["Problem analizi"]),
      measuredSkillAreasJson: JSON.stringify(["Debugging"]),
      testedSkillsJson: JSON.stringify(["API"]),
      supportingSkillsJson: JSON.stringify([]),
      expectedStrongSignalsJson: JSON.stringify([]),
      weakSignalsJson: JSON.stringify([]),
      followUpQuestionsJson: JSON.stringify([]),
      rubricProfile: "junior",
      companyExplanation: "Test",
      publishedAt: new Date(),
    },
  });
}

async function createApplication({
  roleId,
  userId,
  candidateProfileId,
  companyProfileId,
  jobAnalysisId,
  scenarioPackageId,
  fullName,
  email,
  phone,
}: {
  roleId: string;
  userId: string;
  candidateProfileId: string;
  companyProfileId: string;
  jobAnalysisId: string;
  scenarioPackageId: string;
  fullName: string;
  email: string;
  phone: string;
}) {
  return prisma.candidateApplication.create({
    data: {
      roleId,
      userId,
      candidateProfileId,
      companyProfileId,
      jobAnalysisId,
      scenarioPackageId,
      applicationSource: "READY_SCENARIO_PACKAGE",
      fullName,
      email,
      normalizedEmail: normalizeEmail(email),
      phone,
      normalizedPhone: normalizePhone(phone),
      experienceLevel: "Junior",
      selectedSkills: "[]",
      scenarioProblemAnalysis: "I would inspect the mismatch.",
      scenarioDebuggingApproach: "Check API response and state.",
      scenarioProposedSolution: "Fix the source of truth.",
      githubProjectRepoUrl: "",
      motivation:
        "I am interested in this role because I enjoy support engineering.",
      workStyleAnswers: "{}",
      status: "submitted",
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
