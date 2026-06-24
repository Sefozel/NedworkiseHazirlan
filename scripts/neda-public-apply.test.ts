import assert from "node:assert/strict";
import { verifyPassword } from "@/lib/auth/password";
import {
  CandidateAccountConflictError,
  findDuplicateApplicationForJob,
  normalizePhone,
  resolveCandidateAccountForSubmission,
  TEMP_CANDIDATE_PASSWORD,
} from "@/lib/candidate-account";
import {
  getPublicJobApplyState,
  isJobOpenForPublicApplication,
  listPublicJobs,
} from "@/lib/public-jobs";
import { prisma } from "@/lib/prisma";

async function main() {
  const suffix = Date.now();
  const emails = {
    candidate: `public-apply-${suffix}@neda.local`,
    company: `public-company-${suffix}@neda.local`,
  };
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
    const role = await prisma.role.findFirst();
    assert.ok(role, "Seed role is required for public apply test.");

    const company = await prisma.companyProfile.create({
      data: {
        companyName: `Public Apply Test ${suffix}`,
        sector: "SaaS",
        productType: "Dashboard",
        targetUsers: "Support teams",
        companyDescription: "Test company",
        realBusinessProblems: "Test problem",
      },
    });
    createdIds.companies.push(company.id);

    const job = await prisma.jobAnalysis.create({
      data: {
        companyProfileId: company.id,
        jobTitle: "Junior Support Engineer",
        roleFamily: "Full-stack",
        seniority: "Junior",
        jobPostText: "Short public job summary",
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
    createdIds.jobAnalyses.push(job.id);

    const pkg = await prisma.scenarioPackage.create({
      data: {
        jobAnalysisId: job.id,
        sourceScenarioSuggestionId: `suggestion-${suffix}`,
        status: "PUBLISHED",
        title: "Support dashboard mismatch",
        variant: "A",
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
    createdIds.scenarioPackages.push(pkg.id);

    assert.equal(
      isJobOpenForPublicApplication({
        publicationStatus: "PUBLISHED",
        scenarioPackage: pkg,
      }),
      true
    );
    assert.equal(
      isJobOpenForPublicApplication({
        publicationStatus: "READY_TO_PUBLISH",
        scenarioPackage: pkg,
      }),
      false
    );
    assert.equal(
      isJobOpenForPublicApplication({
        publicationStatus: "PUBLISHED",
        scenarioPackage: null,
      }),
      false
    );
    assert.equal(
      isJobOpenForPublicApplication({
        publicationStatus: "PAUSED",
        scenarioPackage: pkg,
      }),
      false
    );
    assert.ok((await listPublicJobs()).some((item) => item.id === job.id));
    await prisma.jobAnalysis.update({
      where: { id: job.id },
      data: { publicationStatus: "PAUSED" },
    });
    assert.equal((await getPublicJobApplyState(job.id))?.state, "PAUSED");
    assert.ok(!(await listPublicJobs()).some((item) => item.id === job.id));
    await prisma.jobAnalysis.update({
      where: { id: job.id },
      data: { publicationStatus: "PUBLISHED" },
    });
    assert.equal((await getPublicJobApplyState(job.id))?.state, "OPEN");

    const account = await prisma.$transaction((tx) =>
      resolveCandidateAccountForSubmission({
        tx,
        fullName: "Public Apply Candidate",
        email: emails.candidate,
        phone: "+90 555 111 22 33",
        normalizedPhone: normalizePhone("+90 555 111 22 33"),
      })
    );
    createdIds.users.push(account.user.id);
    assert.equal(account.createdUser, true);
    assert.equal(account.normalizedEmail, emails.candidate);
    assert.notEqual(account.user.passwordHash, TEMP_CANDIDATE_PASSWORD);
    assert.equal(
      await verifyPassword(TEMP_CANDIDATE_PASSWORD, account.user.passwordHash),
      true
    );

    const reused = await prisma.$transaction((tx) =>
      resolveCandidateAccountForSubmission({
        tx,
        fullName: "Public Apply Candidate",
        email: emails.candidate,
        phone: "0555 111 22 33",
        normalizedPhone: normalizePhone("0555 111 22 33"),
      })
    );
    assert.equal(reused.user.id, account.user.id);
    assert.equal(reused.createdUser, false);

    const companyUser = await prisma.user.create({
      data: {
        email: emails.company,
        name: "Company Conflict",
        passwordHash: account.user.passwordHash,
        role: "COMPANY",
      },
    });
    createdIds.users.push(companyUser.id);
    await assert.rejects(
      () =>
        prisma.$transaction((tx) =>
          resolveCandidateAccountForSubmission({
            tx,
            fullName: "Conflict",
            email: emails.company,
            phone: "5551112233",
            normalizedPhone: normalizePhone("5551112233"),
          })
        ),
      CandidateAccountConflictError
    );

    const application = await prisma.candidateApplication.create({
      data: {
        roleId: role.id,
        userId: account.user.id,
        candidateProfileId: account.candidateProfile.id,
        jobAnalysisId: job.id,
        companyProfileId: company.id,
        scenarioPackageId: pkg.id,
        applicationSource: "READY_SCENARIO_PACKAGE",
        fullName: "Public Apply Candidate",
        email: account.normalizedEmail,
        normalizedEmail: account.normalizedEmail,
        phone: "+90 555 111 22 33",
        normalizedPhone: normalizePhone("+90 555 111 22 33"),
        experienceLevel: "Junior",
        selectedSkills: "[]",
        scenarioProblemAnalysis: "I would inspect the mismatch.",
        scenarioDebuggingApproach: "Check API response and state.",
        scenarioProposedSolution: "Fix the source of truth.",
        githubProjectRepoUrl: "",
        motivation: "I am interested in this role because I enjoy support engineering.",
        workStyleAnswers: "{}",
        status: "submitted",
      },
    });
    createdIds.applications.push(application.id);
    assert.equal(application.userId, account.user.id);
    assert.equal(application.candidateProfileId, account.candidateProfile.id);

    const duplicate = await prisma.$transaction((tx) =>
      findDuplicateApplicationForJob({
        tx,
        jobAnalysisId: job.id,
        normalizedEmail: account.normalizedEmail,
        normalizedPhone: normalizePhone("5551112233"),
        userId: account.user.id,
        candidateProfileId: account.candidateProfile.id,
      })
    );
    assert.equal(duplicate?.id, application.id);

    const ownApplications = await prisma.candidateApplication.findMany({
      where: { userId: account.user.id },
    });
    assert.equal(ownApplications.length, 1);

    console.log("Public apply helper tests passed.");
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

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
