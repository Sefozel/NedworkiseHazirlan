import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireCompanyForRoute } from "@/lib/auth/guards";
import {
  jobAnalysisInputSchema,
  type JobAnalysisInput,
} from "@/lib/job-analysis";
import { buildAiFirstJobAnalysisOutput } from "@/lib/ai-job-analysis/draft";
import { getEvaluationPlanConfig } from "@/lib/evaluation-framework/env";
import { buildEvaluationPlanInput } from "@/lib/evaluation-framework/input";
import { isEvaluationPlanStale } from "@/lib/evaluation-framework/plan";
import {
  EVALUATION_PLAN_STALE_ACTION,
  EVALUATION_PLAN_STALE_CODE,
  EVALUATION_PLAN_STALE_MESSAGE,
} from "@/lib/evaluation-framework/stale-error";
import { buildJobAnalysisCreateData } from "@/lib/job-analysis-create-data";
import {
  isSameJobSectorIdentity,
  resolveIncomingJobSectorSelection,
  resolvePersistedJobSectorSelection,
  type JobSectorSelection,
} from "@/lib/job-sector-selection";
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

    if (!auth.companyProfileId) {
      return NextResponse.json(
        { ok: false, error: "Şirket profili bulunamadı." },
        { status: 409 }
      );
    }
    const companyProfile = await prisma.companyProfile.findUnique({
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
    });
    if (!companyProfile) {
      return NextResponse.json(
        { ok: false, error: "Şirket profili bulunamadı." },
        { status: 409 }
      );
    }
    const sectorResolution = resolveIncomingJobSectorSelection({
      sectorSelection: parsed.data.sectorSelection,
      legacySector: parsed.data.sector,
      companyProfileSector: companyProfile.sector,
    });
    if (!sectorResolution.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "Job analysis validation failed",
          details: sectorResolution.issues,
        },
        { status: 400 }
      );
    }
    const jobSectorSelection = sectorResolution.selection;
    const input: JobAnalysisInput = {
      ...parsed.data,
      sector: jobSectorSelection.label,
      sectorSelection: jobSectorSelection,
    };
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
    const evaluationPlanConfig = getEvaluationPlanConfig();
    const evaluationInput = buildEvaluationPlanInput({
      approvedJobAnalysisId: draftId || "pending-job-analysis",
      jobTitle: input.jobTitle,
      roleFamily: input.roleFamily,
      specialization: aiDraftSpecialization(input.aiJobAnalysisDraft),
      seniority: input.seniority,
      sector: input.sector,
      sectorCatalogId: jobSectorSelection.catalogId,
      productType: input.productType,
      targetUsers: input.targetUsers,
      realJobProblem: input.realBusinessProblems,
      responsibilities: input.firstMonthResponsibilities,
      coreSkills: input.mustHaveSkills,
      supportingSkills: input.techStack.filter(
        (skill) => !input.mustHaveSkills.includes(skill)
      ),
      preferredSkills: input.niceToHaveSkills,
      evaluationIntent: input.evaluationIntent ?? "balanced_evidence",
      model: evaluationPlanConfig.model,
    });
    if (
      isEvaluationPlanStale({
        plan: input.approvedEvaluationPlan,
        input: evaluationInput,
        model: evaluationPlanConfig.model,
      })
    ) {
      return NextResponse.json(
        {
          ok: false,
          code: EVALUATION_PLAN_STALE_CODE,
          error: EVALUATION_PLAN_STALE_MESSAGE,
          message: EVALUATION_PLAN_STALE_MESSAGE,
          retryable: true,
          requiredAction: EVALUATION_PLAN_STALE_ACTION,
        },
        { status: 409 }
      );
    }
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
          sectorSelection: jobSectorSelection,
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
    if (error instanceof JobAnalysisConflictError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.status }
      );
    }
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
  sectorSelection,
}: {
  draftId: string;
  companyProfileId: string;
  data: Prisma.JobAnalysisUncheckedCreateInput;
  sectorSelection: JobSectorSelection;
}) {
  const existing = await prisma.jobAnalysis.findFirst({
    where: { id: draftId, companyProfileId },
    select: {
      id: true,
      publicationStatus: true,
      createdAt: true,
      sectorCatalogId: true,
      sectorLabel: true,
      sectorSource: true,
      sectorNormalized: true,
      draftInputJson: true,
      scenarioBriefJson: true,
      companyProfile: { select: { sector: true } },
      scenarioPackage: { select: { id: true } },
      _count: {
        select: {
          scenarioSuggestions: true,
          scenarioGenerationJobs: true,
        },
      },
    },
  });
  if (!existing) {
    throw new JobAnalysisConflictError("Draft job analysis not found", 404);
  }
  if (existing.publicationStatus === "PUBLISHED") {
    throw new JobAnalysisConflictError(
      "Published job analysis cannot be updated as draft",
      409
    );
  }
  const existingSector = resolvePersistedJobSectorSelection(existing);
  const sectorChanged = !isSameJobSectorIdentity(
    existingSector,
    sectorSelection
  );
  if (
    sectorChanged &&
    (existing.scenarioPackage ||
      existing._count.scenarioSuggestions > 0 ||
      existing._count.scenarioGenerationJobs > 0)
  ) {
    throw new JobAnalysisConflictError(
      "Sektör değiştiği için mevcut senaryo veya work-pack bu draft üzerinde yeniden kullanılamaz. Yeni bir ilan analizi oluşturun.",
      409
    );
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

class JobAnalysisConflictError extends Error {
  constructor(
    message: string,
    readonly status: 404 | 409
  ) {
    super(message);
    this.name = "JobAnalysisConflictError";
  }
}

function aiDraftSpecialization(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const role = (value as Record<string, unknown>).role;
  if (!role || typeof role !== "object") return null;
  const specialization = (role as Record<string, unknown>).specialization;
  if (!specialization || typeof specialization !== "object") return null;
  const label = (specialization as Record<string, unknown>).value;
  return typeof label === "string" && label.trim() ? label.trim() : null;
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
