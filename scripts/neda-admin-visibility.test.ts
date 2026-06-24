import assert from "node:assert/strict";
import { hashPassword } from "@/lib/auth/password";
import { getAdminApplicationCenterRows, getAdminApplicationReportContext } from "@/lib/admin/applications";
import {
  getApplicationReportContext,
  getCompanyJobsWithApplicationStats,
} from "@/lib/company-jobs-db";
import { prisma } from "@/lib/prisma";

async function main() {
  const suffix = Date.now();
  const createdIds: {
    users: string[];
    applications: string[];
    evaluations: string[];
    jobAnalyses: string[];
    companies: string[];
  } = {
    users: [],
    applications: [],
    evaluations: [],
    jobAnalyses: [],
    companies: [],
  };

  try {
    const role = await prisma.role.findFirst();
    assert.ok(role, "Seed role is required for admin visibility test.");
    const passwordHash = await hashPassword("visibility-password");

    const companyA = await createCompany(`Admin Visibility A ${suffix}`);
    const companyB = await createCompany(`Admin Visibility B ${suffix}`);
    createdIds.companies.push(companyA.id, companyB.id);

    const companyUserA = await prisma.user.create({
      data: {
        email: `visibility-company-a-${suffix}@neda.local`,
        name: "Company A User",
        passwordHash,
        role: "COMPANY",
        companyMemberships: {
          create: { companyProfileId: companyA.id, role: "OWNER" },
        },
      },
    });
    const candidateUserA = await prisma.user.create({
      data: {
        email: `visibility-candidate-a-${suffix}@neda.local`,
        name: "Candidate A",
        passwordHash,
        role: "CANDIDATE",
        candidateProfile: {
          create: {
            name: "Candidate A",
            email: `visibility-candidate-a-${suffix}@neda.local`,
          },
        },
      },
      include: { candidateProfile: true },
    });
    const candidateUserB = await prisma.user.create({
      data: {
        email: `visibility-candidate-b-${suffix}@neda.local`,
        name: "Candidate B",
        passwordHash,
        role: "CANDIDATE",
        candidateProfile: {
          create: {
            name: "Candidate B",
            email: `visibility-candidate-b-${suffix}@neda.local`,
          },
        },
      },
      include: { candidateProfile: true },
    });
    createdIds.users.push(companyUserA.id, candidateUserA.id, candidateUserB.id);

    const jobA = await createJob(companyA.id, `Visibility Job A ${suffix}`);
    const jobB = await createJob(companyB.id, `Visibility Job B ${suffix}`);
    createdIds.jobAnalyses.push(jobA.id, jobB.id);

    const applicationA = await createApplication({
      roleId: role.id,
      companyProfileId: companyA.id,
      jobAnalysisId: jobA.id,
      userId: candidateUserA.id,
      candidateProfileId: candidateUserA.candidateProfile?.id,
      fullName: "Visibility Candidate A",
      email: candidateUserA.email,
    });
    const applicationB = await createApplication({
      roleId: role.id,
      companyProfileId: companyB.id,
      jobAnalysisId: jobB.id,
      userId: candidateUserB.id,
      candidateProfileId: candidateUserB.candidateProfile?.id,
      fullName: "Visibility Candidate B",
      email: candidateUserB.email,
    });
    createdIds.applications.push(applicationA.id, applicationB.id);

    const evaluationA = await createEvaluation(applicationA.id, "B", 72);
    const evaluationB = await createEvaluation(applicationB.id, "D", 18);
    createdIds.evaluations.push(evaluationA.id, evaluationB.id);

    const adminRows = await getAdminApplicationCenterRows();
    assert.ok(
      adminRows.some(
        (row) => row.application.id === applicationA.id && row.companyName === companyA.companyName
      ),
      "ADMIN should see company A application."
    );
    assert.ok(
      adminRows.some(
        (row) => row.application.id === applicationB.id && row.companyName === companyB.companyName
      ),
      "ADMIN should see company B application."
    );

    const adminBDetail = await getAdminApplicationReportContext(applicationB.id);
    assert.equal(adminBDetail.companyName, companyB.companyName);
    assert.equal(adminBDetail.application.evaluation.overallFit, 18);

    const companyAJobs = await getCompanyJobsWithApplicationStats({
      companyProfileId: companyA.id,
    });
    assert.ok(companyAJobs.some((job) => job.id === jobA.id));
    assert.ok(!companyAJobs.some((job) => job.id === jobB.id));

    const ownCompanyContext = await getApplicationReportContext(jobA.id, applicationA.id, {
      companyProfileId: companyA.id,
    });
    assert.ok(ownCompanyContext, "Company A should access its own application.");
    const crossCompanyContext = await getApplicationReportContext(jobB.id, applicationB.id, {
      companyProfileId: companyA.id,
    });
    assert.equal(crossCompanyContext, null, "Company A must not access company B application.");

    const candidateAApplications = await prisma.candidateApplication.findMany({
      where: {
        OR: [
          { userId: candidateUserA.id },
          { candidateProfileId: candidateUserA.candidateProfile?.id ?? "__never__" },
        ],
      },
    });
    assert.deepEqual(
      candidateAApplications.map((application) => application.id),
      [applicationA.id]
    );

    console.log("Admin visibility tests passed.");
  } finally {
    await prisma.evaluation.deleteMany({ where: { id: { in: createdIds.evaluations } } });
    await prisma.candidateApplication.deleteMany({
      where: { id: { in: createdIds.applications } },
    });
    await prisma.jobAnalysis.deleteMany({ where: { id: { in: createdIds.jobAnalyses } } });
    await prisma.companyMembership.deleteMany({
      where: { userId: { in: createdIds.users } },
    });
    await prisma.candidateProfile.deleteMany({
      where: { userId: { in: createdIds.users } },
    });
    await prisma.session.deleteMany({ where: { userId: { in: createdIds.users } } });
    await prisma.user.deleteMany({ where: { id: { in: createdIds.users } } });
    await prisma.companyProfile.deleteMany({ where: { id: { in: createdIds.companies } } });
    await prisma.$disconnect();
  }
}

async function createCompany(companyName: string) {
  return prisma.companyProfile.create({
    data: {
      companyName,
      sector: "SaaS",
      productType: "Workflow platform",
      targetUsers: "Operations teams",
      companyDescription: "Admin visibility test company",
      realBusinessProblems: "Scope visibility",
    },
  });
}

async function createJob(companyProfileId: string, jobTitle: string) {
  return prisma.jobAnalysis.create({
    data: {
      companyProfileId,
      jobTitle,
      roleFamily: "Full-stack",
      seniority: "Junior",
      jobPostText: "Admin visibility test role",
      firstMonthResponsibilities: "Investigate product issues",
      successDefinition: "Clear technical communication",
      analysisDepth: "Hızlı Analiz",
      candidateTimeLimit: "12 dakika",
      scenarioPreference: "Debugging senaryosu",
      analysisOutputJson: "{}",
      scenarioBriefJson: "{}",
    },
  });
}

async function createApplication(input: {
  roleId: string;
  companyProfileId: string;
  jobAnalysisId: string;
  userId: string;
  candidateProfileId?: string;
  fullName: string;
  email: string;
}) {
  return prisma.candidateApplication.create({
    data: {
      roleId: input.roleId,
      userId: input.userId,
      candidateProfileId: input.candidateProfileId,
      companyProfileId: input.companyProfileId,
      jobAnalysisId: input.jobAnalysisId,
      applicationSource: "READY_SCENARIO_PACKAGE",
      fullName: input.fullName,
      email: input.email,
      normalizedEmail: input.email.toLowerCase(),
      phone: "0555 111 22 33",
      normalizedPhone: "5551112233",
      experienceLevel: "Junior",
      selectedSkills: "[]",
      scenarioProblemAnalysis: "I would inspect the issue.",
      scenarioDebuggingApproach: "Check API response and saved state.",
      scenarioProposedSolution: "Fix the source of truth.",
      githubProjectRepoUrl: "",
      motivation: "I am interested in this role.",
      workStyleAnswers: "{}",
      status: "submitted",
    },
  });
}

async function createEvaluation(candidateId: string, segment: string, overallFit: number) {
  return prisma.evaluation.create({
    data: {
      candidateId,
      segment,
      overallFit,
      evidenceConfidence: overallFit > 50 ? "MEDIUM" : "LOW",
      summary: "Admin visibility test evaluation.",
      strengths: JSON.stringify(["Test strength"]),
      risks: JSON.stringify(["Test risk"]),
      interviewQuestions: JSON.stringify(["What would you verify first?"]),
      technicalScenarioScore: overallFit,
      evaluationSource: "MANUAL",
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
