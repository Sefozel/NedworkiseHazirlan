import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireCompanyForRoute } from "@/lib/auth/guards";
import {
  jobAnalysisInputSchema,
  type JobAnalysisInput,
} from "@/lib/job-analysis";
import { buildAiFirstJobAnalysisOutput } from "@/lib/ai-job-analysis/draft";
import { buildJobAnalysisCreateData } from "@/lib/job-analysis-create-data";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const auth = await requireCompanyForRoute();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = jobAnalysisInputSchema.safeParse(body);
    const draftId = typeof body?.draftId === "string" ? body.draftId : "";

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Job analysis validation failed",
          details: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (!input.approvedEvaluationPlan) {
      return NextResponse.json(
        {
          ok: false,
          error: "Değerlendirme planını onaylayın.",
          details: [
            {
              path: "approvedEvaluationPlan",
              message:
                "Scenario generation uses ApprovedJobAnalysis + ApprovedEvaluationPlan only.",
            },
          ],
        },
        { status: 400 }
      );
    }
    const companyProfile = auth.companyProfileId
      ? await prisma.companyProfile.findUniqueOrThrow({
          where: { id: auth.companyProfileId },
          select: {
            id: true,
            companyName: true,
            sector: true,
            productType: true,
            targetUsers: true,
            companyDescription: true,
            realBusinessProblems: true,
          },
        })
      : await prisma.companyProfile.upsert({
          where: { companyName: input.companyName },
          create: {
            companyName: input.companyName,
            sector: input.sector,
            productType: input.productType,
            targetUsers: input.targetUsers,
            companyDescription: input.companyDescription,
            realBusinessProblems: input.realBusinessProblems,
          },
          update: {
            sector: input.sector,
            productType: input.productType,
            targetUsers: input.targetUsers,
            companyDescription: input.companyDescription,
            realBusinessProblems: input.realBusinessProblems,
          },
          select: {
            id: true,
            companyName: true,
            sector: true,
            productType: true,
            targetUsers: true,
            companyDescription: true,
            realBusinessProblems: true,
          },
        });
    const normalizedInput = normalizeEvaluationPlanJobId(
      input,
      draftId || "pending-job-analysis"
    );
    const { analysisOutput, scenarioBrief } =
      buildAiFirstJobAnalysisOutput(normalizedInput);

    const createData = buildJobAnalysisCreateData({
      companyProfileId: companyProfile.id,
      input: normalizedInput,
      analysisOutput,
      scenarioBrief,
      supportsPracticalHiringInfoJson: supportsJobAnalysisField(
        "practicalHiringInfoJson"
      ),
    });

    const record = draftId
      ? await updateExistingDraft({
          draftId,
          companyProfileId: companyProfile.id,
          data: createData,
        })
      : await prisma.jobAnalysis.create({
          data: createData,
          select: { id: true, createdAt: true },
        });

    const finalPayload =
      record.id === normalizedInput.approvedEvaluationPlan?.approvedJobAnalysisId
        ? { analysisOutput, scenarioBrief }
        : await finalizeEvaluationPlanForRecord({
            recordId: record.id,
            input: normalizedInput,
          });

    return NextResponse.json(
      {
        ok: true,
        analysisId: record.id,
        createdAt: record.createdAt.toISOString(),
        analysis: finalPayload.analysisOutput,
        scenarioBrief: finalPayload.scenarioBrief,
        scenarioSuggestions: null,
        generationUsage: null,
        generationJob: null,
        generationProvider: "openai_job_analysis_draft",
        fallbackUsed: false,
        warnings: [],
      }
    );
  } catch (error) {
    const serverError = safeServerError(error);
    console.error("[job-analysis] create failed", serverError);
    const isProduction = process.env.NODE_ENV === "production";
    return NextResponse.json(
      {
        ok: false,
        error: isProduction
          ? "Analiz oluşturulamadı."
          : `Analiz oluşturulamadı: ${serverError.message}`,
        debug: isProduction ? undefined : serverError,
      },
      { status: 500 }
    );
  }
}

function normalizeEvaluationPlanJobId(
  input: JobAnalysisInput,
  jobAnalysisId: string
): JobAnalysisInput {
  if (!input.approvedEvaluationPlan) return input;
  return {
    ...input,
    approvedEvaluationPlan: {
      ...input.approvedEvaluationPlan,
      approvedJobAnalysisId: jobAnalysisId,
    },
  };
}

async function finalizeEvaluationPlanForRecord({
  recordId,
  input,
}: {
  recordId: string;
  input: JobAnalysisInput;
}) {
  const finalInput = normalizeEvaluationPlanJobId(input, recordId);
  const { analysisOutput, scenarioBrief } = buildAiFirstJobAnalysisOutput(finalInput);
  if (
    supportsJobAnalysisField("approvedEvaluationPlanJson") &&
    finalInput.approvedEvaluationPlan
  ) {
    await prisma.jobAnalysis.update({
      where: { id: recordId },
      data: {
        analysisOutputJson: JSON.stringify(analysisOutput),
        scenarioBriefJson: JSON.stringify(scenarioBrief),
        approvedEvaluationPlanJson: JSON.stringify(
          finalInput.approvedEvaluationPlan
        ),
        evaluationPlanInputHash: finalInput.approvedEvaluationPlan.planInputHash,
        evaluationPlanApprovedAt: new Date(
          finalInput.approvedEvaluationPlan.approvedAt
        ),
        draftInputJson: JSON.stringify(finalInput),
      },
    });
  }
  return { analysisOutput, scenarioBrief };
}

async function updateExistingDraft({
  draftId,
  companyProfileId,
  data,
}: {
  draftId: string;
  companyProfileId: string;
  data: Prisma.JobAnalysisUncheckedCreateInput;
}) {
  const existing = await prisma.jobAnalysis.findFirst({
    where: { id: draftId, companyProfileId },
    select: { id: true, publicationStatus: true, createdAt: true },
  });
  if (!existing) {
    throw new Error("Draft job analysis not found");
  }
  if (existing.publicationStatus === "PUBLISHED") {
    throw new Error("Published job analysis cannot be updated as draft");
  }

  const { companyProfileId: _companyProfileId, ...updateData } = data;
  await prisma.jobAnalysis.update({
    where: { id: draftId },
    data: {
      ...updateData,
      publicationStatus: existing.publicationStatus,
    },
  });
  return { id: existing.id, createdAt: existing.createdAt };
}

function safeServerError(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: sanitizeServerError(error.message),
    };
  }

  return {
    name: "UnknownError",
    message: "Unknown job analysis error.",
  };
}

function sanitizeServerError(message: string) {
  const unknownArgument = message.match(/Unknown argument `([^`]+)`/);
  if (unknownArgument?.[1]) {
    return `Unknown argument ${unknownArgument[1]}`;
  }

  const invalidValue = message.match(/Invalid value for argument `([^`]+)`/);
  if (invalidValue?.[1]) {
    return `Invalid value for argument ${invalidValue[1]}`;
  }

  const missingRequired = message.match(/Argument `([^`]+)` is missing/);
  if (missingRequired?.[1]) {
    return `Missing required field ${missingRequired[1]}`;
  }

  return message
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]")
    .replace(/sk-[A-Za-z0-9_-]+/g, "sk-[redacted]")
    .replace(/\s+/g, " ")
    .slice(0, 280);
}

function supportsJobAnalysisField(fieldName: string) {
  return Boolean(
    Prisma.dmmf.datamodel.models
      .find((model) => model.name === "JobAnalysis")
      ?.fields.some((field) => field.name === fieldName)
  );
}
