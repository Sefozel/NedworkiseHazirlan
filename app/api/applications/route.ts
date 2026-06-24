import { NextResponse } from "next/server";
import type { z, ZodError } from "zod";
import { buildCandidateSkillProfileFromOptionIds } from "@/lib/candidate-skill-options";
import {
  CandidateAccountConflictError,
  InvalidPhoneError,
  normalizePhone,
  resolveCandidateAccountForSubmission,
} from "@/lib/candidate-account";
import {
  createSession,
  getSessionUser,
  setSessionCookie,
} from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { requireDefaultRole } from "@/lib/candidates-db";
import { DEFAULT_TESTED_SKILLS } from "@/data/mock/skills";
import { applicationSubmissionSchema } from "@/lib/validation";
import { normalizeEmail } from "@/lib/auth/types";

const FRIENDLY_SUBMIT_ERROR =
  "Başvuru gönderilirken bir sorun oluştu. Lütfen bilgileri kontrol edip tekrar deneyin.";
const FRIENDLY_GITHUB_ERROR =
  "Lütfen geçerli bir GitHub repository URL’si girin veya bu alanı boş bırakın.";

function formatValidationIssues(error: z.ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.length ? issue.path.map(String).join(".") : "(root)",
    code: issue.code,
    message: issue.message,
  }));
}

function friendlyApplicationError(error: ZodError) {
  const issues = error.issues;
  if (issues.some((issue) => issue.path.join(".") === "profile.email")) {
    return "Lütfen geçerli bir e-posta adresi girin.";
  }
  if (issues.some((issue) => issue.path.join(".") === "profile.phone")) {
    return "Lütfen geçerli bir telefon numarası girin.";
  }
  if (issues.some((issue) => issue.path.join(".") === "profile.fullName")) {
    return "Lütfen ad soyad alanını doldurun.";
  }
  if (
    issues.some((issue) => issue.path.join(".") === "githubProject.repositoryUrl")
  ) {
    return FRIENDLY_GITHUB_ERROR;
  }
  return FRIENDLY_SUBMIT_ERROR;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (process.env.NODE_ENV === "development") {
      console.log(
        "[Neda] Received application submission payload",
        JSON.stringify(body, null, 2)
      );
    }

    const parsed = applicationSubmissionSchema.safeParse(body);
    if (process.env.NODE_ENV === "development") {
      console.log("[Neda] Application validation result", {
        success: parsed.success,
        data: parsed.success ? parsed.data : undefined,
      });
    }

    if (!parsed.success) {
      const details = formatValidationIssues(parsed.error);
      console.error("[Neda] Invalid application submission", {
        missingOrInvalidFields: details.map((detail) => detail.path),
        details,
        flattened: parsed.error.flatten(),
      });
      return NextResponse.json(
        {
          ok: false,
          error: friendlyApplicationError(parsed.error),
        },
        { status: 400 }
      );
    }

    const role = await requireDefaultRole();
    const input = parsed.data;
    const normalizedEmail = normalizeEmail(input.profile.email);
    const normalizedPhone = normalizePhone(input.profile.phone);
    const internalTestedSkills = [...DEFAULT_TESTED_SKILLS];
    const legacySkillOptionIds = input.selectedCandidateSkillOptionIds ?? [];
    const candidateSkillProfile =
      input.selectedCoreSkillOptionIds.length ||
      input.selectedSupportingSkillOptionIds.length ||
      legacySkillOptionIds.length
      ? buildCandidateSkillProfileFromOptionIds({
          roleFamily: "Frontend",
          sector: "SaaS",
          scenarioType: "Product frontend scenario",
          testedSkills: internalTestedSkills,
          selectedCoreSkillOptionIds: input.selectedCoreSkillOptionIds,
          selectedSupportingSkillOptionIds:
            input.selectedSupportingSkillOptionIds,
          selectedSkillOptionIds: legacySkillOptionIds,
        })
      : buildCandidateSkillProfile({
          testedSkills: input.selectedSkills ?? internalTestedSkills,
          selectedTestedSkills: input.selectedTestedSkills,
          supportingSkills: input.supportingSkills ?? [],
        });

    const result = await prisma.$transaction(async (tx) => {
      const account = await resolveCandidateAccountForSubmission({
        tx,
        fullName: input.profile.fullName,
        email: normalizedEmail,
        phone: input.profile.phone,
        normalizedPhone,
      });
      const candidate = await tx.candidateApplication.create({
        data: {
          roleId: role.id,
          userId: account.user.id,
          candidateProfileId: account.candidateProfile.id,
          scenarioPackageSnapshotJson: JSON.stringify({
            candidateSkillProfile,
          }),
          fullName: input.profile.fullName,
          email: account.normalizedEmail,
          normalizedEmail: account.normalizedEmail,
          phone: input.profile.phone,
          normalizedPhone,
          linkedinUrl: input.profile.linkedinUrl,
          githubUrl: input.profile.githubUrl,
          experienceLevel: input.profile.experienceLevel,
          selectedSkills: JSON.stringify(internalTestedSkills),
          supportingSkills: JSON.stringify(
            candidateSkillProfile.selectedSupportingSkills ??
              candidateSkillProfile.supportingSkills
          ),
          scenarioProblemAnalysis: input.scenario.problemAnalysis,
          scenarioDebuggingApproach: input.scenario.debuggingApproach,
          scenarioProposedSolution: input.scenario.proposedSolution,
          scenarioCodeSnippet: input.scenario.codeSnippet,
          followUpCriticalDecision: input.technicalFollowUp.criticalDecision,
          followUpTradeoffChoice: input.technicalFollowUp.tradeoffChoice,
          followUpReproductionPlan: input.technicalFollowUp.reproductionPlan,
          followUpAiUsage: input.technicalFollowUp.aiUsage,
          githubProjectRepoUrl: input.githubProject.repositoryUrl ?? "",
          githubProjectNote: input.githubProject.projectNote,
          motivation: input.motivation,
          workStyleAnswers: JSON.stringify(input.workStyleAnswers),
          status: "submitted",
        },
        select: { id: true },
      });
      return { account, candidate };
    });

    const currentSession = await getSessionUser();
    const canStartCandidateSession =
      !currentSession || currentSession.user.role === "CANDIDATE";
    const session = canStartCandidateSession
      ? await createSession(result.account.user.id)
      : null;
    const response = NextResponse.json(
      {
        ok: true,
        id: result.candidate.id,
        candidateAccountCreated: result.account.createdUser,
        candidateLoginEmail: result.account.normalizedEmail,
        candidateSessionStarted: Boolean(session),
      },
      { status: 201 }
    );
    if (session) {
      setSessionCookie(response, session.token, session.expiresAt);
    }
    return response;
  } catch (error) {
    if (error instanceof InvalidPhoneError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 400 }
      );
    }
    if (error instanceof CandidateAccountConflictError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 409 }
      );
    }
    console.error("[Neda] Application submission save failed", error);
    return NextResponse.json(
      { ok: false, error: FRIENDLY_SUBMIT_ERROR },
      { status: 500 }
    );
  }
}

function buildCandidateSkillProfile({
  testedSkills,
  selectedTestedSkills,
  supportingSkills,
}: {
  testedSkills: string[];
  selectedTestedSkills: string[];
  supportingSkills: string[];
}) {
  const tested = dedupe(testedSkills);
  const selected = dedupe(selectedTestedSkills).filter((skill) =>
    tested.includes(skill)
  );
  const ratio = tested.length ? selected.length / tested.length : null;
  return {
    displayedSkillOptions: [],
    displayedCoreSkillOptions: [],
    displayedSupportingSkillOptions: [],
    selectedSkillOptionIds: [],
    selectedCandidateSkillOptionIds: [],
    selectedCoreSkillOptionIds: [],
    selectedSupportingSkillOptionIds: [],
    testedSkills: tested,
    selectedMappedTestedSkills: selected,
    selectedTestedSkills: selected,
    coreSkillMatchRatio: ratio,
    coreSkillMatchScore: ratio === null ? null : Math.round(ratio * 100),
    testedSkillMatchRatio: ratio,
    requiredSkillMatchScore:
      ratio === null ? null : Math.round(ratio * 100),
    selectedSupportingSkills: dedupe(supportingSkills).filter(
      (skill) => !tested.includes(skill)
    ),
    supportingSkills: dedupe(supportingSkills).filter(
      (skill) => !tested.includes(skill)
    ),
    supportingSkillsScored: false,
  };
}

function dedupe(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

export async function GET() {
  const applications = await prisma.candidateApplication.findMany({
    orderBy: { appliedAt: "desc" },
    select: {
      id: true,
      fullName: true,
      email: true,
      status: true,
      appliedAt: true,
    },
  });

  return NextResponse.json({ ok: true, applications });
}
