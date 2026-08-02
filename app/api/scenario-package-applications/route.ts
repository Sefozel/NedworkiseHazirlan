import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z, type ZodError } from "zod";
import {
  MAX_CORE_SKILL_SELECTIONS,
  MAX_SUPPORTING_SKILL_SELECTIONS,
} from "@/data/mock/candidate-skill-options";
import { buildCandidateSkillProfileFromOptionIds } from "@/lib/candidate-skill-options";
import {
  CandidateAccountConflictError,
  InvalidPhoneError,
  duplicateApplicationMessage,
  findDuplicateApplicationForJob,
  normalizePhone,
  resolveCandidateAccountForSubmission,
  TEMP_CANDIDATE_PASSWORD,
} from "@/lib/candidate-account";
import { normalizeEmail } from "@/lib/auth/types";
import { resolveLoggedInCandidateAccount } from "@/lib/candidate-apply-session";
import {
  createSession,
  getSessionUser,
  setSessionCookie,
} from "@/lib/auth/session";
import { requireDefaultRole } from "@/lib/candidates-db";
import { normalizeJobPublicationStatus } from "@/lib/job-publication";
import { parseJsonArray } from "@/lib/job-analysis";
import { prisma } from "@/lib/prisma";
import { validateScenarioApplicationAnswers } from "@/lib/scenario-application-answer-validation";
import { getScenarioPackageVisibilityBlockReason } from "@/lib/scenario-package-visibility";
import { getScenarioEngineV2Metadata } from "@/lib/scenario-template-registry";
import { resolvePersistedJobSectorSelection } from "@/lib/job-sector-selection";
import { isGenerationContractIdentityError } from "@/lib/generation-contract-snapshot";
import { assertScenarioPackageSnapshotBoundForCandidateExposure } from "@/lib/scenario-packages-db";
import {
  NEDWORK_HANDOFF_COOKIE,
  buildNedaCandidateResultUrl,
  pushApplicationStatus,
  splitCandidateName,
  transferCandidateToNedwork,
  verifyNedworkApplyToken,
} from "@/lib/nedwork-bridge";

const dynamicAnswerSchema = z.object({
  answerSectionId: z.string().trim().min(1).max(160),
  label: z.string().trim().min(1).max(240).optional(),
  value: z.string().trim().max(8000),
  parts: z
    .record(
      z.string().trim().min(1).max(160),
      z.string().trim().max(8000)
    )
    .refine((parts) => Object.keys(parts).length <= 30, {
      message: "Too many answer parts.",
    })
    .optional(),
});

const dynamicFollowUpSchema = z.object({
  question: z.string().trim().min(1).max(500),
  answer: z.string().trim().max(8000),
});

const englishAnswerSchema = z.object({
  id: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(1000),
  answer: z.string().trim().max(4000),
});

const englishQuestionSchema = z.object({
  id: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(1000),
  purpose: z
    .enum(["comprehension", "technical_clarity", "professional_tone"])
    .default("technical_clarity"),
});

const optionalUrlSchema = z
  .preprocess((value) => normalizeUrlInput(value), z.string().trim().optional())
  .transform((value) => value || undefined)
  .pipe(z.string().url().optional());

const FRIENDLY_SUBMIT_ERROR =
  "Başvuru gönderilirken bir sorun oluştu. Lütfen bilgileri kontrol edip tekrar deneyin.";
const FRIENDLY_GITHUB_ERROR =
  "Lütfen geçerli bir GitHub repository URL’si girin veya bu alanı boş bırakın.";

const submissionSchema = z
  .object({
    scenarioPackageId: z.string().trim().min(1),
    profile: z.object({
      fullName: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(180),
      phone: z
        .string()
        .trim()
        .min(1)
        .max(40)
        .refine(
          (value) => {
            try {
              normalizePhone(value);
              return true;
            } catch {
              return false;
            }
          },
          { message: "Lütfen geçerli bir telefon numarası girin." }
        ),
      linkedinUrl: optionalUrlSchema,
      githubUrl: optionalUrlSchema,
      experienceLevel: z.enum(["Junior", "Mid", "Senior"]),
    }),
    testedSkills: z.array(z.string().trim().min(1)).min(1).max(8).optional(),
    selectedTestedSkills: z.array(z.string().trim().min(1)).max(8).default([]),
    selectedCandidateSkillOptionIds: z
      .array(z.string().trim().min(1))
      .max(MAX_CORE_SKILL_SELECTIONS + MAX_SUPPORTING_SKILL_SELECTIONS)
      .default([]),
    selectedCoreSkillOptionIds: z
      .array(z.string().trim().min(1))
      .max(MAX_CORE_SKILL_SELECTIONS)
      .default([]),
    selectedSupportingSkillOptionIds: z
      .array(z.string().trim().min(1))
      .max(MAX_SUPPORTING_SKILL_SELECTIONS)
      .default([]),
    supportingSkills: z.array(z.string().trim().min(1)).max(60).default([]),
    dynamicScenarioAnswers: z.array(dynamicAnswerSchema).max(12).default([]),
    dynamicFollowUpAnswers: z.array(dynamicFollowUpSchema).default([]),
    englishQuestionSet: z.array(englishQuestionSchema).default([]),
    englishAnswers: z.array(englishAnswerSchema).default([]),
    aiUsage: z.string().trim().max(5000).optional(),
    githubProject: z.object({
      repositoryUrl: z.preprocess(
        (value) => normalizeUrlInput(value),
        z.string().trim().url().optional()
      ),
      projectNote: z.string().trim().max(2000).optional(),
    }),
    motivation: z.string().trim().min(30).max(5000),
    workStyleAnswers: z
      .record(z.string(), z.number().int().min(1).max(5))
      .refine((answers) => Object.keys(answers).length >= 6, {
        message: "All work-style questions must be answered.",
      }),
  })
  .superRefine((input, ctx) => {
    if (!input.testedSkills?.length) return;
    const tested = new Set(
      input.testedSkills.map((skill) => skill.toLocaleLowerCase("tr-TR"))
    );
    const invalidSelected = input.selectedTestedSkills.filter(
      (skill) => !tested.has(skill.toLocaleLowerCase("tr-TR"))
    );
    if (invalidSelected.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["selectedTestedSkills"],
        message:
          "Selected tested skills must be a subset of scenario-tested skills.",
      });
    }
  });

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = submissionSchema.safeParse(body);

    if (!parsed.success) {
      const invalidScenarioAnswers = parsed.error.issues.some(
        (issue) => issue.path[0] === "dynamicScenarioAnswers"
      );
      return NextResponse.json(
        {
          ok: false,
          error: friendlyApplicationError(parsed.error),
          ...(invalidScenarioAnswers
            ? {
                code: "SCENARIO_ANSWERS_INVALID",
                missingSectionIds: [],
                incompleteSectionIds: [],
                unknownSectionIds: [],
                duplicateSectionIds: [],
              }
            : {}),
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const normalizedEmail = normalizeEmail(input.profile.email);
    const normalizedPhone = normalizePhone(input.profile.phone);
    const scenarioPackage = await prisma.scenarioPackage.findUnique({
      where: { id: input.scenarioPackageId },
      include: {
        jobAnalysis: {
          include: { companyProfile: true },
        },
      },
    });

    if (!scenarioPackage) {
      return NextResponse.json(
        { ok: false, error: "Scenario package not found" },
        { status: 404 }
      );
    }
    await assertScenarioPackageSnapshotBoundForCandidateExposure(
      scenarioPackage
    );
    const handoffToken = cookies().get(NEDWORK_HANDOFF_COOKIE)?.value;
    const verifiedHandoff = handoffToken
      ? verifyNedworkApplyToken(handoffToken)
      : null;
    const nedworkClaims =
      verifiedHandoff?.jobAnalysisId === scenarioPackage.jobAnalysisId
        ? verifiedHandoff
        : null;
    if (
      nedworkClaims &&
      normalizeEmail(nedworkClaims.email) !== normalizedEmail
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Nedwork hesabındaki e-posta ile başvuru e-postası aynı olmalıdır.",
        },
        { status: 409 }
      );
    }
    const handoffNedworkUserId = nedworkClaims
      ? String(nedworkClaims.uid)
      : null;
    const jobSectorSelection = resolvePersistedJobSectorSelection(
      scenarioPackage.jobAnalysis
    );
    const effectiveJobSector = jobSectorSelection?.label ?? "";

    const blockReason = getScenarioPackageVisibilityBlockReason({
      scenarioDataPackSource: scenarioPackage.scenarioDataPackSource,
      scenarioDataPackGenerationMetadata:
        parseScenarioDataPackGenerationMetadata(
          scenarioPackage.scenarioDataPackEvaluationJson
        ),
    });
    if (blockReason) {
      return NextResponse.json(
        { ok: false, error: "Değerlendirme paketi henüz hazır değil." },
        { status: 409 }
      );
    }

    const publicationStatus = normalizeJobPublicationStatus(
      scenarioPackage.jobAnalysis.publicationStatus
    );

    if (publicationStatus === "PAUSED") {
      return NextResponse.json(
        { ok: false, error: "Bu ilan şu anda yeni başvuru kabul etmiyor." },
        { status: 409 }
      );
    }

    if (scenarioPackage.status !== "PUBLISHED" || publicationStatus !== "PUBLISHED") {
      return NextResponse.json(
        { ok: false, error: "Bu ilan başvuruya açık değil." },
        { status: 409 }
      );
    }

    const repositoryUrl = input.githubProject.repositoryUrl;
    const projectNote = input.githubProject.projectNote?.trim();
    if (repositoryUrl && !isGithubRepositoryUrl(repositoryUrl)) {
      return NextResponse.json(
        { ok: false, error: FRIENDLY_GITHUB_ERROR },
        { status: 400 }
      );
    }

    const answerValidation = validateScenarioApplicationAnswers({
      scenarioDataPackJson: scenarioPackage.scenarioDataPackJson,
      answers: input.dynamicScenarioAnswers,
    });
    if (answerValidation.status === "contract_unavailable") {
      return NextResponse.json(
        {
          ok: false,
          code: "SCENARIO_PACKAGE_ANSWER_CONTRACT_UNAVAILABLE",
          error: "Değerlendirme cevap sözleşmesi kullanılamıyor.",
        },
        { status: 409 }
      );
    }
    if (answerValidation.status === "answers_invalid") {
      const { readiness } = answerValidation;
      return NextResponse.json(
        {
          ok: false,
          code: "SCENARIO_ANSWERS_INVALID",
          error: "Değerlendirme cevapları eksik veya geçersiz.",
          missingSectionIds: readiness.missingSectionIds,
          incompleteSectionIds: readiness.incompleteSectionIds,
          unknownSectionIds: readiness.unknownSectionIds,
          duplicateSectionIds: readiness.duplicateSectionIds,
        },
        { status: 400 }
      );
    }

    const canonicalScenarioAnswers = answerValidation.answers;

    const role = await requireDefaultRole();
    const templateMetadata = getScenarioEngineV2Metadata({
      scenarioMode: scenarioPackage.scenarioMode,
      rubricProfile: scenarioPackage.rubricProfile,
      roleFamily: scenarioPackage.jobAnalysis.roleFamily,
      seniority: scenarioPackage.jobAnalysis.seniority,
      sector: effectiveJobSector,
    });
    const mappedScenario = mapDynamicScenarioAnswers(canonicalScenarioAnswers);
    const mappedFollowUp = mapDynamicFollowUpAnswers(
      input.dynamicFollowUpAnswers,
      input.aiUsage
    );
    const packageTestedSkills = parseJsonArray(scenarioPackage.testedSkillsJson);
    const packageSupportingSkills = parseJsonArray(
      scenarioPackage.supportingSkillsJson
    );
    const legacySkillOptionIds = input.selectedCandidateSkillOptionIds ?? [];
    const candidateSkillProfile =
      input.selectedCoreSkillOptionIds.length ||
      input.selectedSupportingSkillOptionIds.length ||
      legacySkillOptionIds.length
      ? buildCandidateSkillProfileFromOptionIds({
          scenarioPackageId: scenarioPackage.id,
          roleFamily: scenarioPackage.jobAnalysis.roleFamily,
          seniority: scenarioPackage.jobAnalysis.seniority,
          sector: effectiveJobSector,
          productType: scenarioPackage.jobAnalysis.companyProfile.productType,
          jobTitle: scenarioPackage.jobAnalysis.jobTitle,
          scenarioTitle: scenarioPackage.title,
          scenarioType: scenarioPackage.scenarioType,
          testedSkills: packageTestedSkills ?? [],
          supportingSkills: packageSupportingSkills,
          selectedCoreSkillOptionIds: input.selectedCoreSkillOptionIds,
          selectedSupportingSkillOptionIds:
            input.selectedSupportingSkillOptionIds,
          selectedSkillOptionIds: legacySkillOptionIds,
        })
      : buildCandidateSkillProfile({
          testedSkills: packageTestedSkills,
          selectedTestedSkills: input.selectedTestedSkills,
          supportingSkills: input.supportingSkills,
        });

    const currentSession = await getSessionUser();
    const sessionCandidate =
      currentSession?.user.role === "CANDIDATE" ? currentSession.user : null;

    const accountResult = await prisma.$transaction(async (tx) => {
      const currentPackage = await tx.scenarioPackage.findUnique({
        where: { id: scenarioPackage.id },
        include: {
          jobAnalysis: {
            select: { publicationStatus: true },
          },
        },
      });
      if (
        !currentPackage ||
        currentPackage.status !== "PUBLISHED" ||
        normalizeJobPublicationStatus(
          currentPackage.jobAnalysis.publicationStatus
        ) !== "PUBLISHED"
      ) {
        throw new ScenarioPackageApplicationUnavailableError();
      }
      await assertScenarioPackageSnapshotBoundForCandidateExposure(
        currentPackage,
        tx
      );

      const existingUser = await tx.user.findUnique({
        where: { email: normalizedEmail },
        include: { candidateProfile: true },
      });
      if (
        existingUser &&
        existingUser.role !== "CANDIDATE" &&
        existingUser.id !== sessionCandidate?.id
      ) {
        throw new CandidateAccountConflictError();
      }
      const sessionAccount = sessionCandidate
        ? await resolveLoggedInCandidateAccount({
            tx,
            userId: sessionCandidate.id,
            fullName: input.profile.fullName,
            phone: input.profile.phone,
            normalizedPhone,
          })
        : null;
      const preDuplicate = await findDuplicateApplicationForJob({
        tx,
        jobAnalysisId: scenarioPackage.jobAnalysisId,
        normalizedEmail,
        normalizedPhone,
        userId:
          sessionAccount?.user.id ??
          (existingUser?.role === "CANDIDATE" ? existingUser.id : undefined),
        candidateProfileId:
          sessionAccount?.candidateProfile.id ??
          existingUser?.candidateProfile?.id,
      });
      if (preDuplicate) {
        if (handoffNedworkUserId) {
          await tx.candidateApplication.update({
            where: { id: preDuplicate.id },
            data: { nedworkUserId: handoffNedworkUserId },
          });
          if (preDuplicate.candidateProfileId) {
            const profile = await tx.candidateProfile.findUnique({
              where: { id: preDuplicate.candidateProfileId },
              select: { nedworkUserId: true },
            });
            if (
              profile?.nedworkUserId &&
              profile.nedworkUserId !== handoffNedworkUserId
            ) {
              throw new NedworkIdentityConflictError();
            }
            await tx.candidateProfile.update({
              where: { id: preDuplicate.candidateProfileId },
              data: { nedworkUserId: handoffNedworkUserId },
            });
          }
        }
        return {
          account: null,
          duplicate: preDuplicate,
          candidate: null,
          nedworkUserId: handoffNedworkUserId,
        };
      }

      const account =
        sessionAccount ??
        (await resolveCandidateAccountForSubmission({
          tx,
          fullName: input.profile.fullName,
          email: normalizedEmail,
          phone: input.profile.phone,
          normalizedPhone,
        }));
      if (
        account.candidateProfile.nedworkUserId &&
        handoffNedworkUserId &&
        account.candidateProfile.nedworkUserId !== handoffNedworkUserId
      ) {
        throw new NedworkIdentityConflictError();
      }
      const linkedNedworkUserId =
        handoffNedworkUserId ?? account.candidateProfile.nedworkUserId;
      if (
        handoffNedworkUserId &&
        account.candidateProfile.nedworkUserId !== handoffNedworkUserId
      ) {
        await tx.candidateProfile.update({
          where: { id: account.candidateProfile.id },
          data: { nedworkUserId: handoffNedworkUserId },
        });
        account.candidateProfile.nedworkUserId = handoffNedworkUserId;
      }
      const duplicate = await findDuplicateApplicationForJob({
        tx,
        jobAnalysisId: scenarioPackage.jobAnalysisId,
        normalizedEmail: account.normalizedEmail,
        normalizedPhone,
        userId: account.user.id,
        candidateProfileId: account.candidateProfile.id,
      });

      if (duplicate) {
        await tx.candidateApplication.update({
          where: { id: duplicate.id },
          data: {
            userId: duplicate.userId ?? account.user.id,
            candidateProfileId:
              duplicate.candidateProfileId ?? account.candidateProfile.id,
            nedworkUserId: linkedNedworkUserId ?? undefined,
            email: account.normalizedEmail,
            normalizedEmail: account.normalizedEmail,
            phone: input.profile.phone,
            normalizedPhone,
          },
        });
        return {
          account,
          duplicate,
          candidate: null,
          nedworkUserId: linkedNedworkUserId,
        };
      }

      const commitPackage = await tx.scenarioPackage.findUnique({
        where: { id: scenarioPackage.id },
        include: {
          jobAnalysis: {
            select: { publicationStatus: true },
          },
        },
      });
      if (
        !commitPackage ||
        commitPackage.status !== "PUBLISHED" ||
        normalizeJobPublicationStatus(
          commitPackage.jobAnalysis.publicationStatus
        ) !== "PUBLISHED"
      ) {
        throw new ScenarioPackageApplicationUnavailableError();
      }
      await assertScenarioPackageSnapshotBoundForCandidateExposure(
        commitPackage,
        tx
      );

      const candidate = await tx.candidateApplication.create({
        data: {
          roleId: role.id,
          userId: account.user.id,
          candidateProfileId: account.candidateProfile.id,
          scenarioPackageId: scenarioPackage.id,
          jobAnalysisId: scenarioPackage.jobAnalysisId,
          nedworkUserId: linkedNedworkUserId ?? undefined,
          companyProfileId: scenarioPackage.jobAnalysis.companyProfileId,
          applicationSource: "READY_SCENARIO_PACKAGE",
          scenarioPackageSnapshotJson: JSON.stringify({
          id: scenarioPackage.id,
          templateId: templateMetadata?.templateId,
          templateVersion: templateMetadata?.templateVersion,
          evaluationConfigVersion: templateMetadata?.evaluationConfigVersion,
          selectionTagsJson: templateMetadata?.selectionTags ?? [],
          scenarioMode: scenarioPackage.scenarioMode,
          title: scenarioPackage.title,
          variant: scenarioPackage.variant,
          scenarioType: scenarioPackage.scenarioType,
          difficulty: scenarioPackage.difficulty,
          estimatedDurationMinutes: scenarioPackage.estimatedDurationMinutes,
          companyContext: scenarioPackage.companyContext,
          problemContext: scenarioPackage.problemContext,
          reportedProblemJson: scenarioPackage.reportedProblemJson,
          candidateTask: scenarioPackage.candidateTask,
          answerFieldsJson: scenarioPackage.answerFieldsJson,
          measuredSkillAreasJson: scenarioPackage.measuredSkillAreasJson,
          testedSkillsJson: scenarioPackage.testedSkillsJson,
          supportingSkillsJson: packageSupportingSkills,
          expectedStrongSignalsJson: scenarioPackage.expectedStrongSignalsJson,
          weakSignalsJson: scenarioPackage.weakSignalsJson,
          followUpQuestionsJson: scenarioPackage.followUpQuestionsJson,
          rubricProfile: scenarioPackage.rubricProfile,
          companyExplanation: scenarioPackage.companyExplanation,
          seniorReviewCaseJson: scenarioPackage.seniorReviewCaseJson,
          scenarioDataPackJson: scenarioPackage.scenarioDataPackJson,
          scenarioDataPackVersion: scenarioPackage.scenarioDataPackVersion,
          scenarioDataPackHash: scenarioPackage.scenarioDataPackHash,
          candidateSkillProfile,
          englishRoleFit: {
            enabled: scenarioPackage.jobAnalysis.englishModuleEnabled,
            mode: scenarioPackage.jobAnalysis.englishAssessmentMode,
            useCases: parseJsonArray(
              scenarioPackage.jobAnalysis.englishModuleUseCases
            ),
            intensity: scenarioPackage.jobAnalysis.englishModuleIntensity,
            scoreImpact: scenarioPackage.jobAnalysis.englishScoreImpact,
            voiceInterviewLanguageMode:
              scenarioPackage.jobAnalysis.voiceInterviewLanguageMode,
          },
          jobAnalysis: {
            id: scenarioPackage.jobAnalysis.id,
            jobTitle: scenarioPackage.jobAnalysis.jobTitle,
            roleFamily: scenarioPackage.jobAnalysis.roleFamily,
            seniority: scenarioPackage.jobAnalysis.seniority,
            companyName: scenarioPackage.jobAnalysis.companyProfile.companyName,
            sector: effectiveJobSector,
            sectorSelection: jobSectorSelection,
            productType: scenarioPackage.jobAnalysis.companyProfile.productType,
            englishModuleEnabled:
              scenarioPackage.jobAnalysis.englishModuleEnabled,
            englishAssessmentMode:
              scenarioPackage.jobAnalysis.englishAssessmentMode,
            englishModuleUseCases: parseJsonArray(
              scenarioPackage.jobAnalysis.englishModuleUseCases
            ),
            englishModuleIntensity:
              scenarioPackage.jobAnalysis.englishModuleIntensity,
            englishScoreImpact: scenarioPackage.jobAnalysis.englishScoreImpact,
            voiceInterviewLanguageMode:
              scenarioPackage.jobAnalysis.voiceInterviewLanguageMode,
          },
          }),
          dynamicScenarioAnswersJson: JSON.stringify(
            canonicalScenarioAnswers
          ),
          dynamicFollowUpAnswersJson: JSON.stringify([
            ...input.dynamicFollowUpAnswers,
            ...(input.aiUsage
              ? [
                  {
                    question:
                      "Bu cevabı hazırlarken AI kullandın mı? Kullandıysan nasıl destek aldın?",
                    answer: input.aiUsage,
                  },
                ]
              : []),
          ]),
          englishQuestionSetJson: JSON.stringify(input.englishQuestionSet),
          englishAnswersJson: JSON.stringify(input.englishAnswers),
          fullName: input.profile.fullName,
          email: account.normalizedEmail,
          normalizedEmail: account.normalizedEmail,
          phone: input.profile.phone,
          normalizedPhone,
          linkedinUrl: input.profile.linkedinUrl,
          githubUrl: input.profile.githubUrl,
          experienceLevel: input.profile.experienceLevel,
          selectedSkills: JSON.stringify(packageTestedSkills),
          supportingSkills: JSON.stringify(
            candidateSkillProfile.selectedSupportingSkills ??
              candidateSkillProfile.supportingSkills
          ),
          scenarioProblemAnalysis: mappedScenario.problemAnalysis,
          scenarioDebuggingApproach: mappedScenario.debuggingApproach,
          scenarioProposedSolution: mappedScenario.proposedSolution,
          scenarioCodeSnippet: mappedScenario.codeSnippet || undefined,
          followUpCriticalDecision: mappedFollowUp.criticalDecision,
          followUpTradeoffChoice: mappedFollowUp.tradeoffChoice,
          followUpReproductionPlan: mappedFollowUp.reproductionPlan,
          followUpAiUsage: mappedFollowUp.aiUsage,
          githubProjectRepoUrl: repositoryUrl ?? "",
          githubProjectNote: projectNote || undefined,
          motivation: input.motivation,
          workStyleAnswers: JSON.stringify(input.workStyleAnswers),
          status: "submitted",
        },
        select: { id: true },
      });

      return {
        account,
        duplicate: null,
        candidate,
        nedworkUserId: linkedNedworkUserId,
      };
    });

    const applicationId =
      accountResult.candidate?.id ?? accountResult.duplicate?.id ?? "";
    let linkedNedworkUserId = accountResult.nedworkUserId;
    if (
      !linkedNedworkUserId &&
      accountResult.account?.createdUser &&
      applicationId
    ) {
      const candidateName = splitCandidateName(input.profile.fullName);
      const transfer = await transferCandidateToNedwork({
        Name: candidateName.name,
        Surname: candidateName.surname,
        Email: accountResult.account.normalizedEmail,
        Phone: input.profile.phone,
        Profession: scenarioPackage.jobAnalysis.jobTitle,
      });
      const transferredUserId = transfer.data?.UserID;
      if (transfer.ok && Number.isSafeInteger(transferredUserId)) {
        linkedNedworkUserId = String(transferredUserId);
        await prisma.$transaction([
          prisma.candidateProfile.update({
            where: { id: accountResult.account.candidateProfile.id },
            data: { nedworkUserId: linkedNedworkUserId },
          }),
          prisma.candidateApplication.update({
            where: { id: applicationId },
            data: { nedworkUserId: linkedNedworkUserId },
          }),
        ]);
      }
    }
    const hasCandidateSession = currentSession?.user.role === "CANDIDATE";
    const canStartCandidateSession =
      accountResult.account &&
      !currentSession;
    const session = canStartCandidateSession
      ? await createSession(accountResult.account.user.id)
      : null;
    const response = NextResponse.json(
      {
        ok: true,
        id: applicationId,
        duplicateApplication: Boolean(accountResult.duplicate),
        duplicateMessage: accountResult.duplicate
          ? duplicateApplicationMessage(accountResult.duplicate.matchReason)
          : undefined,
        candidateAccountCreated: accountResult.account?.createdUser ?? false,
        candidateLoginEmail: accountResult.account?.normalizedEmail,
        temporaryPassword: accountResult.account?.createdUser
          ? TEMP_CANDIDATE_PASSWORD
          : undefined,
        candidateSessionStarted: Boolean(session || hasCandidateSession),
      },
      { status: accountResult.duplicate ? 200 : 201 }
    );
    if (session) {
      setSessionCookie(response, session.token, session.expiresAt);
    }
    if (linkedNedworkUserId && applicationId) {
      await pushApplicationStatus({
        NedworkUserID: Number(linkedNedworkUserId),
        NedaJobAnalysisID: scenarioPackage.jobAnalysisId,
        NedaApplicationID: applicationId,
        JobTitle: scenarioPackage.jobAnalysis.jobTitle,
        CompanyName: scenarioPackage.jobAnalysis.companyProfile.companyName,
        Status: accountResult.duplicate?.status ?? "submitted",
        StatusLabel: accountResult.duplicate
          ? "Başvurun daha önce alındı"
          : "Başvurun alındı",
        ResultURL: buildNedaCandidateResultUrl(),
      });
    }
    if (nedworkClaims) {
      response.cookies.set(NEDWORK_HANDOFF_COOKIE, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        expires: new Date(0),
      });
    }
    return response;
  } catch (error) {
    if (isGenerationContractIdentityError(error)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Değerlendirme paketi doğrulanamadı.",
        },
        { status: 409 }
      );
    }
    if (error instanceof ScenarioPackageApplicationUnavailableError) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message,
        },
        { status: 409 }
      );
    }
    if (error instanceof InvalidPhoneError) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message,
        },
        { status: 400 }
      );
    }
    if (error instanceof CandidateAccountConflictError) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message,
        },
        { status: 409 }
      );
    }
    if (error instanceof NedworkIdentityConflictError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 409 }
      );
    }
    console.error("[Neda] Dynamic package application save failed", error);
    return NextResponse.json(
      {
        ok: false,
        error: FRIENDLY_SUBMIT_ERROR,
      },
      { status: 500 }
    );
  }
}

class NedworkIdentityConflictError extends Error {
  constructor() {
    super(
      "Bu NEDA adayı başka bir Nedwork hesabına bağlı. Hesap bağlantısı otomatik olarak değiştirilemez."
    );
    this.name = "NedworkIdentityConflictError";
  }
}

class ScenarioPackageApplicationUnavailableError extends Error {
  constructor() {
    super("Bu ilan artık başvuruya açık değil.");
    this.name = "ScenarioPackageApplicationUnavailableError";
  }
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

function isGithubRepositoryUrl(value: string) {
  return /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/?$/i.test(
    value.trim()
  );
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
    tested.some((testedSkill) => sameSkill(testedSkill, skill))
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
      (skill) => !tested.some((testedSkill) => sameSkill(testedSkill, skill))
    ),
    supportingSkills: dedupe(supportingSkills).filter(
      (skill) => !tested.some((testedSkill) => sameSkill(testedSkill, skill))
    ),
    supportingSkillsScored: false,
  };
}

function dedupe(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const clean = value.trim();
    const key = clean.toLocaleLowerCase("tr-TR");
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

function sameSkill(left: string, right: string) {
  return left.toLocaleLowerCase("tr-TR") === right.toLocaleLowerCase("tr-TR");
}

function normalizeUrlInput(value: unknown) {
  if (value === "" || value === null || value === undefined) return undefined;
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function parseScenarioDataPackGenerationMetadata(value: string | null) {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    const metadata = parsed.generationMetadata;
    return metadata && typeof metadata === "object"
      ? (metadata as {
          source?: string | null;
          fallbackReason?: string | null;
          generationStatus?: string | null;
          validationReport?: { ok?: boolean | null } | null;
        })
      : undefined;
  } catch {
    return undefined;
  }
}

function mapDynamicScenarioAnswers(
  answers: Array<{
    answerSectionId: string;
    label: string;
    value: string;
    parts?: Record<string, string>;
  }>
) {
  const byLabel = (patterns: RegExp[]) =>
    answers.find((answer) =>
      patterns.some((pattern) => pattern.test(answer.label))
    )?.value.trim() ?? "";

  return {
    problemAnalysis: byLabel([/problem/i, /analiz/i]) || firstAnswer(answers),
    debuggingApproach:
      byLabel([/debug/i, /inceleme/i, /kök neden/i, /kok neden/i]) ||
      firstAnswer(answers, 1),
    proposedSolution:
      byLabel([/çözüm/i, /cozum/i, /tasarım/i, /tasarim/i]) ||
      firstAnswer(answers, 2),
    codeSnippet: byLabel([/kod/i, /code/i, /pseudo/i]),
  };
}

function mapDynamicFollowUpAnswers(
  answers: Array<{ question: string; answer: string }>,
  aiUsage?: string
) {
  const byQuestion = (patterns: RegExp[]) =>
    answers.find((answer) =>
      patterns.some((pattern) => pattern.test(answer.question))
    )?.answer.trim() ?? "";

  return {
    criticalDecision:
      byQuestion([/kritik/i, /karar/i, /decision/i]) || firstFollowUp(answers),
    tradeoffChoice:
      byQuestion([/zayıf/i, /zayif/i, /production/i, /trade/i, /risk/i]) ||
      firstFollowUp(answers, 2),
    reproductionPlan:
      byQuestion([/test/i, /reproduce/i, /gerçek proje/i, /gercek proje/i]) ||
      firstFollowUp(answers, 1),
    aiUsage: aiUsage?.trim() || byQuestion([/ai/i, /yapay/i]),
  };
}

function firstAnswer(
  answers: Array<{ label: string; value: string }>,
  index = 0
) {
  return answers[index]?.value.trim() ?? "";
}

function firstFollowUp(
  answers: Array<{ question: string; answer: string }>,
  index = 0
) {
  return answers[index]?.answer.trim() ?? "";
}
