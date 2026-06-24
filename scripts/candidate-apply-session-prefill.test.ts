import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  findDuplicateApplicationForJob,
  normalizePhone,
  resolveCandidateAccountForSubmission,
} from "../lib/candidate-account";
import {
  buildCandidateApplyInitialProfile,
  resolveLoggedInCandidateAccount,
} from "../lib/candidate-apply-session";
import { normalizeEmail } from "../lib/auth/types";
import { prisma } from "../lib/prisma";

const created = {
  users: [] as string[],
  companies: [] as string[],
  analyses: [] as string[],
  applications: [] as string[],
};

function source(path: string) {
  return readFileSync(path, "utf8");
}

function assertStaticSessionPlumbing() {
  const page = source("app/jobs/[jobAnalysisId]/apply/page.tsx");
  const form = source("components/candidate/dynamic-scenario-application.tsx");
  const route = source("app/api/scenario-package-applications/route.ts");

  assert.ok(page.includes("getSessionUser"));
  assert.ok(page.includes("HeaderAccountLink"));
  assert.ok(page.includes("initialProfile={initialProfile}"));
  assert.ok(page.includes('session?.user.role === "CANDIDATE"'));
  assert.ok(page.includes('href="/candidate"'));
  assert.ok(form.includes("mergeInitialProfile(initialState, initialProfile)"));
  assert.ok(
    !form.includes("useEffect(() =>") ||
      !form.includes("setState(mergeInitialProfile"),
    "Prefill should not be reapplied through an effect that can overwrite user edits"
  );
  assert.ok(route.includes("resolveLoggedInCandidateAccount"));
  assert.ok(route.includes("sessionCandidate"));
}

async function createCandidate({
  userEmail,
  userName,
  profileEmail,
  profileName,
  phone,
}: {
  userEmail: string;
  userName: string;
  profileEmail?: string;
  profileName?: string;
  phone?: string | null;
}) {
  const user = await prisma.user.create({
    data: {
      email: normalizeEmail(userEmail),
      name: userName,
      passwordHash: "test-hash",
      role: "CANDIDATE",
    },
  });
  created.users.push(user.id);
  const profile = await prisma.candidateProfile.create({
    data: {
      userId: user.id,
      name: profileName ?? userName,
      email: normalizeEmail(profileEmail ?? userEmail),
      phone,
      normalizedPhone: phone ? normalizePhone(phone) : null,
      linkedinUrl: "https://www.linkedin.com/in/session-prefill",
      githubUrl: "https://github.com/session-prefill",
    },
  });
  return { ...user, candidateProfile: profile, companyMemberships: [] };
}

async function createJob(companyName: string) {
  const company = await prisma.companyProfile.create({
    data: {
      companyName,
      sector: "SaaS",
      productType: "Panel",
      targetUsers: "Ekipler",
      companyDescription: "Test company",
      realBusinessProblems: "Test problem",
    },
  });
  created.companies.push(company.id);
  const job = await prisma.jobAnalysis.create({
    data: {
      companyProfileId: company.id,
      jobTitle: `${companyName} Role`,
      roleFamily: "Frontend",
      seniority: "Junior",
      jobPostText: "Short job text",
      firstMonthResponsibilities: "Ship UI fixes",
      successDefinition: "Clear delivery",
      analysisDepth: "Hızlı Analiz",
      candidateTimeLimit: "12 dakika",
      scenarioPreference: "Debugging",
      analysisOutputJson: "{}",
      scenarioBriefJson: "{}",
      publicationStatus: "PUBLISHED",
      publishedAt: new Date(),
    },
  });
  created.analyses.push(job.id);
  return { company, job };
}

async function createApplication({
  jobAnalysisId,
  companyProfileId,
  userId,
  candidateProfileId,
  email,
  phone,
}: {
  jobAnalysisId: string;
  companyProfileId: string;
  userId: string;
  candidateProfileId: string;
  email: string;
  phone: string;
}) {
  const role = await prisma.role.findFirst();
  assert.ok(role, "Seed role is required");
  const application = await prisma.candidateApplication.create({
    data: {
      roleId: role.id,
      userId,
      candidateProfileId,
      jobAnalysisId,
      companyProfileId,
      applicationSource: "READY_SCENARIO_PACKAGE",
      fullName: "Session Candidate",
      email: normalizeEmail(email),
      normalizedEmail: normalizeEmail(email),
      phone,
      normalizedPhone: normalizePhone(phone),
      experienceLevel: "Junior",
      selectedSkills: "[]",
      scenarioProblemAnalysis: "Problem analysis",
      scenarioDebuggingApproach: "Debugging approach",
      scenarioProposedSolution: "Proposed solution",
      githubProjectRepoUrl: "",
      motivation: "I am interested in this role because the work fits my goals.",
      workStyleAnswers: "{}",
      status: "submitted",
    },
  });
  created.applications.push(application.id);
  return application;
}

async function assertPrefillAndCandidateAccount() {
  const suffix = `${Date.now()}-${Math.random()}`;
  const candidate = await createCandidate({
    userEmail: `session-user-${suffix}@neda.local`,
    userName: "User Name",
    profileEmail: `profile-email-${suffix}@neda.local`,
    profileName: "Profile Name",
    phone: "0555 111 22 33",
  });

  const prefill = buildCandidateApplyInitialProfile({
    sessionId: "test-session",
    expiresAt: new Date(Date.now() + 60_000),
    user: candidate,
  });
  assert.equal(prefill.fullName, "Profile Name");
  assert.equal(prefill.email, `profile-email-${suffix}@neda.local`);
  assert.equal(prefill.phone, "0555 111 22 33");
  assert.equal(prefill.linkedinUrl, "https://www.linkedin.com/in/session-prefill");
  assert.equal(prefill.githubUrl, "https://github.com/session-prefill");

  const noPhoneCandidate = await createCandidate({
    userEmail: `no-phone-${suffix}@neda.local`,
    userName: "No Phone",
    phone: null,
  });
  const noPhonePrefill = buildCandidateApplyInitialProfile({
    sessionId: "test-session-2",
    expiresAt: new Date(Date.now() + 60_000),
    user: noPhoneCandidate,
  });
  assert.equal(noPhonePrefill.phone, "");

  const account = await prisma.$transaction((tx) =>
    resolveLoggedInCandidateAccount({
      tx,
      userId: noPhoneCandidate.id,
      fullName: "Changed Name",
      phone: "0555 222 33 44",
      normalizedPhone: normalizePhone("0555 222 33 44"),
    })
  );
  assert.equal(account.user.id, noPhoneCandidate.id);
  assert.equal(account.candidateProfile.id, noPhoneCandidate.candidateProfile.id);
  assert.equal(account.createdUser, false);
  assert.equal(account.createdCandidateProfile, false);
  assert.equal(account.normalizedEmail, normalizeEmail(noPhoneCandidate.email));
  assert.equal(account.candidateProfile.phone, "0555 222 33 44");

  const userCountAfterLoggedInResolve = await prisma.user.count({
    where: { email: noPhoneCandidate.email },
  });
  assert.equal(userCountAfterLoggedInResolve, 1);
}

async function assertDuplicateGuardWithCandidateIdentity() {
  const suffix = `${Date.now()}-${Math.random()}`;
  const candidate = await createCandidate({
    userEmail: `duplicate-candidate-${suffix}@neda.local`,
    userName: "Duplicate Candidate",
    phone: "0555 333 44 55",
  });
  const first = await createJob(`Session Duplicate One ${suffix}`);
  const second = await createJob(`Session Duplicate Two ${suffix}`);

  await createApplication({
    jobAnalysisId: first.job.id,
    companyProfileId: first.company.id,
    userId: candidate.id,
    candidateProfileId: candidate.candidateProfile.id,
    email: candidate.email,
    phone: "0555 333 44 55",
  });

  const duplicate = await prisma.$transaction((tx) =>
    findDuplicateApplicationForJob({
      tx,
      jobAnalysisId: first.job.id,
      normalizedEmail: "changed-email@neda.local",
      normalizedPhone: normalizePhone("0555 000 00 00"),
      userId: candidate.id,
      candidateProfileId: candidate.candidateProfile.id,
    })
  );
  assert.ok(duplicate, "Candidate id should block duplicate application");
  assert.equal(duplicate.matchReason, "candidate");

  const otherJobDuplicate = await prisma.$transaction((tx) =>
    findDuplicateApplicationForJob({
      tx,
      jobAnalysisId: second.job.id,
      normalizedEmail: normalizeEmail(candidate.email),
      normalizedPhone: normalizePhone("0555 333 44 55"),
      userId: candidate.id,
      candidateProfileId: candidate.candidateProfile.id,
    })
  );
  assert.equal(
    otherJobDuplicate,
    null,
    "Same candidate/email/phone should be allowed for another job"
  );

  const anonymousAccount = await prisma.$transaction((tx) =>
    resolveCandidateAccountForSubmission({
      tx,
      fullName: "Anonymous Candidate",
      email: `anonymous-${suffix}@neda.local`,
      phone: "0555 444 55 66",
      normalizedPhone: normalizePhone("0555 444 55 66"),
    })
  );
  created.users.push(anonymousAccount.user.id);
  assert.equal(anonymousAccount.createdUser, true);
  assert.equal(anonymousAccount.createdCandidateProfile, true);
}

async function main() {
  assertStaticSessionPlumbing();
  try {
    await assertPrefillAndCandidateAccount();
    await assertDuplicateGuardWithCandidateIdentity();
    console.log("Candidate apply session prefill tests passed.");
  } finally {
    await prisma.candidateApplication.deleteMany({
      where: { id: { in: created.applications } },
    });
    await prisma.jobAnalysis.deleteMany({
      where: { id: { in: created.analyses } },
    });
    await prisma.companyProfile.deleteMany({
      where: { id: { in: created.companies } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: created.users } },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
