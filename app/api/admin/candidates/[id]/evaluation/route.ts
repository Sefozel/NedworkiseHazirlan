import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { evaluationSchema } from "@/lib/validation";
import {
  buildNedaCandidateResultUrl,
  pushApplicationStatus,
} from "@/lib/nedwork-bridge";

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = evaluationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, errors: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const candidate = await prisma.candidateApplication.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      roleId: true,
      nedworkUserId: true,
      jobAnalysisId: true,
    },
  });

  if (!candidate) {
    return NextResponse.json(
      { ok: false, error: "Candidate not found" },
      { status: 404 }
    );
  }

  const input = parsed.data;
  const evaluationData = {
    segment: input.segment,
    overallFit: input.overallFit,
    evidenceConfidence: input.evidenceConfidence,
    summary: input.summary,
    strengths: JSON.stringify(input.strengths),
    risks: JSON.stringify(input.risks),
    interviewQuestions: JSON.stringify(input.interviewQuestions),
    nedaCandidateCommentShort: input.nedaCandidateCommentShort,
    nedaCandidateCommentDetailed: input.nedaCandidateCommentDetailed,
    targetRoleLevel: input.targetRoleLevel,
    estimatedCandidateLevel: input.estimatedCandidateLevel,
    levelFit: input.levelFit,
    seniorityExplanation: input.seniorityExplanation,
    seniorityInterviewCheckpoints: JSON.stringify(
      input.seniorityInterviewCheckpoints
    ),
    technicalScenarioScore: input.scoreBreakdown.technicalScenarioScore,
    skillConsistencyScore: input.scoreBreakdown.skillConsistencyScore,
    githubEvidenceScore: input.scoreBreakdown.githubEvidenceScore,
    motivationScore: input.scoreBreakdown.motivationScore,
    workStyleScore: input.scoreBreakdown.workStyleScore,
    ownershipScore: input.scoreBreakdown.ownershipScore,
    ownershipConfidence: input.ownershipConfidence,
    aiUsageDeclared: input.aiUsageDeclared,
    aiUsageExplanation: input.aiUsageExplanation,
    ownershipSummary: input.ownershipSummary,
    showAiUsageToCompany: input.showAiUsageToCompany,
    miniVerificationRequired: input.miniVerificationRequired,
    miniVerificationPriority: input.miniVerificationPriority,
    miniVerificationReason: input.miniVerificationReason,
    miniVerificationQuestions: JSON.stringify(input.miniVerificationQuestions),
    miniVerificationStatus: input.miniVerificationStatus,
    miniVerificationResult: input.miniVerificationResult,
    miniVerificationNote: input.miniVerificationNote,
    evaluationSource: input.evaluationSource,
    evaluationConfigVersion: input.evaluationConfigVersion,
    assessmentPromptVersion: input.assessmentPromptVersion,
    reportPromptVersion: input.reportPromptVersion,
    modelName: input.modelName,
    rubricDebugJson: input.rubricDebugJson,
    englishEvaluationJson: input.englishEvaluation
      ? JSON.stringify(input.englishEvaluation)
      : undefined,
  };
  const skillAreas = await prisma.skillArea.findMany({
    where: { roleId: candidate.roleId },
  });
  const skillAreaIdsByKey = new Map(skillAreas.map((area) => [area.key, area.id]));

  await prisma.$transaction(async (tx) => {
    const evaluation = await tx.evaluation.upsert({
      where: { candidateId: candidate.id },
      create: {
        candidateId: candidate.id,
        ...evaluationData,
      },
      update: evaluationData,
    });

    await tx.skillAreaScore.deleteMany({
      where: { evaluationId: evaluation.id },
    });

    for (const [key, detail] of Object.entries(input.skillAreaScores) as Array<
      [
        string,
        { score: number; confidence: "HIGH" | "MEDIUM" | "LOW"; evidenceNote: string }
      ]
    >) {
      const skillAreaId = skillAreaIdsByKey.get(key);
      if (!skillAreaId) {
        throw new Error(`Unknown skill area: ${key}`);
      }
      await tx.skillAreaScore.create({
        data: {
          evaluationId: evaluation.id,
          skillAreaId,
          score: detail.score,
          confidence: detail.confidence,
          evidenceNote: detail.evidenceNote,
        },
      });
    }

    await tx.candidateApplication.update({
      where: { id: candidate.id },
      data: { status: "evaluated" },
    });
  });

  if (candidate.nedworkUserId && candidate.jobAnalysisId) {
    const job = await prisma.jobAnalysis.findUnique({
      where: { id: candidate.jobAnalysisId },
      select: {
        jobTitle: true,
        companyProfile: { select: { companyName: true } },
      },
    });
    await pushApplicationStatus({
      NedworkUserID: Number(candidate.nedworkUserId),
      NedaJobAnalysisID: candidate.jobAnalysisId,
      NedaApplicationID: candidate.id,
      JobTitle: job?.jobTitle ?? "",
      CompanyName: job?.companyProfile.companyName ?? "",
      Status: "evaluated",
      StatusLabel: "Değerlendirme tamamlandı",
      ResultURL: buildNedaCandidateResultUrl(),
      EvaluationSegment: input.segment,
      EvaluationScore: input.overallFit,
      EvaluationSummary:
        input.nedaCandidateCommentShort || input.nedaCandidateCommentDetailed,
    });
  }

  return NextResponse.json({ ok: true });
}
