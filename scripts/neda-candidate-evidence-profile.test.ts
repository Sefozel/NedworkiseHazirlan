import assert from "node:assert/strict";
import {
  buildCandidateEvidenceProfileSummary,
  buildReferenceDisclosure,
  canCandidateAccessEvidenceProfile,
  canCompanyViewCandidateEvidenceProfile,
  referenceSharingSummary,
  visibleReferenceDetailsForCompany,
} from "@/lib/candidate-evidence-profile";
import type { CandidateApplication, CandidateEvidenceProfile } from "@/types";

function profile(
  overrides: Partial<CandidateEvidenceProfile> = {}
): CandidateEvidenceProfile {
  return {
    id: "profile_1",
    name: "Elif Kaya",
    email: "elif@example.com",
    salaryVisible: false,
    references: [],
    ...overrides,
  };
}

function candidate(
  overrides: Partial<CandidateApplication> = {}
): CandidateApplication {
  return {
    id: "app_1",
    userId: "candidate_user_1",
    candidateProfileId: "profile_1",
    jobAnalysisId: "job_1",
    companyProfileId: "company_a",
    fullName: "Elif Kaya",
    email: "elif@example.com",
    phone: "0555 111 22 33",
    normalizedPhone: "5551112233",
    linkedinUrl: "",
    githubUrl: "",
    experienceLevel: "Junior",
    appliedAt: new Date("2026-06-17T09:00:00.000Z").toISOString(),
    selectedSkills: [],
    supportingSkills: [],
    scenario: {
      problemAnalysis: "",
      debuggingApproach: "",
      proposedSolution: "",
    },
    technicalFollowUp: {},
    githubProject: { repoUrl: "", note: "" },
    motivation: "",
    workStyleAnswers: {},
    status: "evaluated",
    evaluation: {
      segment: "B",
      overallFit: 75,
      evidenceConfidence: "MEDIUM",
      summary: "",
      strengths: [],
      risks: [],
      interviewQuestions: [],
      skillAreaScores: {} as CandidateApplication["evaluation"]["skillAreaScores"],
      nedaCandidateCommentShort: "",
      nedaCandidateCommentDetailed: "",
      seniorityExplanation: "",
      seniorityInterviewCheckpoints: [],
      scoreBreakdown: { technicalScenarioScore: 82 },
      showAiUsageToCompany: false,
      miniVerificationRequired: false,
      miniVerificationPriority: "LOW",
      miniVerificationReason: "",
      miniVerificationQuestions: [],
      miniVerificationStatus: "NOT_INVITED",
      miniVerificationResult: "NOT_ASSESSED",
      evaluationSource: "MANUAL",
    },
    ...overrides,
  };
}

function assertCandidateAccessRules() {
  assert.equal(
    canCandidateAccessEvidenceProfile({
      userId: "candidate_user_1",
      profileUserId: "candidate_user_1",
    }),
    true,
    "Candidate should access own profile"
  );
  assert.equal(
    canCandidateAccessEvidenceProfile({
      userId: "candidate_user_1",
      profileUserId: "candidate_user_2",
    }),
    false,
    "Candidate should not access another candidate profile"
  );
}

function assertCompanyAccessRules() {
  assert.equal(
    canCompanyViewCandidateEvidenceProfile({
      applicationCompanyProfileId: "company_a",
      companyProfileIds: ["company_a"],
    }),
    true,
    "Company should view applied candidate profile summary"
  );
  assert.equal(
    canCompanyViewCandidateEvidenceProfile({
      applicationCompanyProfileId: "company_b",
      companyProfileIds: ["company_a"],
    }),
    false,
    "Company should not view another company's candidate profile"
  );
}

function assertReferencePrivacyRules() {
  const hidden = profile({
    references: [
      {
        id: "ref_hidden",
        fullName: "Gizli Referans",
        email: "hidden@example.com",
        phone: "5551112233",
        sharingConsent: "HIDDEN",
      },
    ],
  });
  assert.equal(
    referenceSharingSummary(hidden.references),
    "Referans mevcut, gizli"
  );
  assert.equal(
    visibleReferenceDetailsForCompany({
      references: hidden.references,
      canViewProfile: true,
    }).length,
    0,
    "Hidden references should not expose raw contact details"
  );
  const hiddenCompanyDisclosure = buildReferenceDisclosure({
    references: hidden.references,
    audience: "company",
    canViewProfile: true,
  });
  assert.equal(hiddenCompanyDisclosure.visibleReferences.length, 0);
  assert.doesNotMatch(
    JSON.stringify(hiddenCompanyDisclosure),
    /hidden@example.com|5551112233|Gizli Referans/,
    "Hidden company disclosure should not include raw reference details"
  );

  const onRequest = profile({
    references: [
      {
        id: "ref_request",
        fullName: "Talep Edilebilir",
        sharingConsent: "ON_REQUEST",
      },
    ],
  });
  assert.equal(
    referenceSharingSummary(onRequest.references),
    "Referans mevcut, talep edilebilir"
  );
  assert.equal(
    visibleReferenceDetailsForCompany({
      references: onRequest.references,
      canViewProfile: true,
    }).length,
    0,
    "On-request references should only show a requestable summary"
  );
  const onRequestCompanyDisclosure = buildReferenceDisclosure({
    references: onRequest.references,
    audience: "company",
    canViewProfile: true,
  });
  assert.equal(onRequestCompanyDisclosure.visibleReferences.length, 0);
  assert.match(onRequestCompanyDisclosure.message, /talep edilebilir/);

  const shareable = profile({
    references: [
      {
        id: "ref_share",
        fullName: "Paylaşılabilir Referans",
        email: "share@example.com",
        phone: "5551112233",
        sharingConsent: "SHARE_WITH_APPLIED_COMPANIES",
      },
    ],
  });
  assert.equal(
    referenceSharingSummary(shareable.references),
    "Referans mevcut, paylaşım izni var"
  );
  assert.equal(
    visibleReferenceDetailsForCompany({
      references: shareable.references,
      canViewProfile: true,
    }).length,
    1,
    "Share-with-applied-companies references can expose raw details to scoped company"
  );
  const shareableCompanyDisclosure = buildReferenceDisclosure({
    references: shareable.references,
    audience: "company",
    canViewProfile: true,
  });
  assert.equal(shareableCompanyDisclosure.visibleReferences.length, 1);
  assert.equal(shareableCompanyDisclosure.visibleReferences[0]?.email, "share@example.com");
  assert.equal(
    visibleReferenceDetailsForCompany({
      references: shareable.references,
      canViewProfile: false,
    }).length,
    0,
    "Unscoped company should not see reference details"
  );

  const adminDisclosure = buildReferenceDisclosure({
    references: hidden.references,
    audience: "admin",
  });
  assert.equal(adminDisclosure.visibleReferences.length, 1);
  assert.equal(adminDisclosure.visibleReferences[0]?.email, "hidden@example.com");

  const candidateDisclosure = buildReferenceDisclosure({
    references: hidden.references,
    audience: "candidate",
  });
  assert.equal(candidateDisclosure.visibleReferences.length, 1);

  const softDeleted = profile({
    references: [
      {
        id: "ref_deleted",
        fullName: "Silinmiş Referans",
        email: "deleted@example.com",
        phone: "5550000000",
        sharingConsent: "SHARE_WITH_APPLIED_COMPANIES",
        deletedAt: new Date().toISOString(),
      },
    ],
  });
  const softDeletedDisclosure = buildReferenceDisclosure({
    references: softDeleted.references,
    audience: "admin",
  });
  assert.equal(softDeletedDisclosure.visibleReferences.length, 0);
  assert.doesNotMatch(
    JSON.stringify(softDeletedDisclosure),
    /deleted@example.com|Silinmiş Referans/,
    "Soft-deleted references should not show in admin/company disclosure"
  );
}

function assertReportSummaryBehavior() {
  const emptySummary = buildCandidateEvidenceProfileSummary(candidate());
  const emptyText = [
    ...emptySummary.evidenceItems,
    ...emptySummary.openItems,
  ].join(" ");
  assert.doesNotMatch(
    emptyText,
    /Henüz alınmadı|Görüşmede sorulmalı/,
    "Empty profile fields should not render as large empty placeholders"
  );
  assert.ok(emptySummary.openItems.includes("Lokasyon"));
  assert.ok(emptySummary.openItems.includes("Maaş beklentisi"));

  const filled = candidate({
    candidateEvidenceProfile: profile({
      phone: "0555 111 22 33",
      location: "İstanbul",
      preferredWorkModel: "REMOTE",
      salaryVisible: true,
      salaryExpectationMin: 40000,
      salaryExpectationMax: 55000,
      salaryCurrency: "TRY",
      availabilityType: "TWO_WEEKS",
      githubUrl: "https://github.com/elif",
      linkedinUrl: "https://linkedin.com/in/elif",
      portfolioUrl: "https://elif.dev",
      projectNote: "Frontend state yönetimi örneği.",
      references: [
        {
          id: "ref_share",
          fullName: "Paylaşılabilir Referans",
          sharingConsent: "SHARE_WITH_APPLIED_COMPANIES",
        },
      ],
    }),
  });
  const filledSummary = buildCandidateEvidenceProfileSummary(filled);
  const filledText = filledSummary.evidenceItems.join(" ");
  assert.match(filledText, /Lokasyon: İstanbul/);
  assert.match(filledText, /Çalışma: Remote/);
  assert.match(filledText, /Maaş beklentisi:/);
  assert.match(filledText, /Referans mevcut, paylaşım izni var/);
  assert.equal(filledSummary.links.length, 3);

  const hiddenSalary = candidate({
    candidateEvidenceProfile: profile({
      salaryVisible: false,
      salaryExpectationMin: 40000,
      salaryExpectationMax: 55000,
    }),
  });
  const hiddenSalarySummary = buildCandidateEvidenceProfileSummary(hiddenSalary);
  assert.doesNotMatch(
    hiddenSalarySummary.evidenceItems.join(" "),
    /Maaş beklentisi:/,
    "Hidden salary should not show detailed salary evidence"
  );
}

function assertScoreDataIsReadOnly() {
  const app = candidate();
  const before = {
    segment: app.evaluation.segment,
    overallFit: app.evaluation.overallFit,
    technical: app.evaluation.scoreBreakdown.technicalScenarioScore,
  };
  buildCandidateEvidenceProfileSummary(app);
  assert.deepEqual(
    {
      segment: app.evaluation.segment,
      overallFit: app.evaluation.overallFit,
      technical: app.evaluation.scoreBreakdown.technicalScenarioScore,
    },
    before,
    "Candidate evidence profile summary must not mutate scoring or segment"
  );
}

assertCandidateAccessRules();
assertCompanyAccessRules();
assertReferencePrivacyRules();
assertReportSummaryBehavior();
assertScoreDataIsReadOnly();

console.log("neda-candidate-evidence-profile tests passed");
