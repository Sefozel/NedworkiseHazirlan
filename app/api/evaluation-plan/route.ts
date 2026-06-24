import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireCompanyForRoute } from "@/lib/auth/guards";
import { isOpenAiCacheBypass } from "@/lib/ai-call-cache";
import { requestEvaluationPlanDraftWithCache } from "@/lib/evaluation-framework/cache";
import { getEvaluationPlanConfig } from "@/lib/evaluation-framework/env";
import {
  buildEvaluationPlanInput,
  type EvaluationPlanSourceInput,
} from "@/lib/evaluation-framework/input";
import { buildManualEvaluationPlanDraft } from "@/lib/evaluation-framework/plan";
import { aiEvaluationPlanDraftSchema } from "@/lib/evaluation-framework/schema";
import {
  EVALUATION_INTENTS,
  type AiEvaluationPlanDraft,
  type EvaluationIntent,
} from "@/lib/evaluation-framework/types";

export async function POST(request: Request) {
  try {
    const auth = await requireCompanyForRoute();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const bypassCache = isOpenAiCacheBypass(body);
    const evaluationIntent = normalizeIntent(body?.evaluationIntent);
    if (!evaluationIntent) {
      return NextResponse.json(
        { ok: false, error: "evaluationIntent is invalid" },
        { status: 400 }
      );
    }

    const config = getEvaluationPlanConfig();
    const source: EvaluationPlanSourceInput = {
      approvedJobAnalysisId:
        typeof body?.approvedJobAnalysisId === "string"
          ? body.approvedJobAnalysisId
          : "pending-job-analysis",
      jobTitle: stringValue(body?.jobTitle),
      roleFamily: stringValue(body?.roleFamily),
      specialization: optionalString(body?.specialization),
      seniority: stringValue(body?.seniority),
      sector: optionalString(body?.sector),
      productType: optionalString(body?.productType),
      targetUsers: body?.targetUsers,
      realJobProblem: optionalString(body?.realJobProblem),
      responsibilities: body?.responsibilities,
      coreSkills: stringArray(body?.coreSkills),
      supportingSkills: stringArray(body?.supportingSkills),
      preferredSkills: stringArray(body?.preferredSkills),
      evaluationIntent,
      model: config.model,
    };
    const input = buildEvaluationPlanInput(source);

    if (body?.manual === true) {
      const draft = buildManualEvaluationPlanDraft({
        input,
        model: config.model,
        planRunId: `manual-${randomUUID()}`,
      });
      return NextResponse.json({ ok: true, draft, source: "manual_catalog_builder" });
    }

    if (config.provider !== "openai") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Evaluation Plan Generator is disabled. Use manual catalog builder or enable EVALUATION_PLAN_PROVIDER=openai.",
        },
        { status: 503 }
      );
    }

    const result = await requestEvaluationPlanDraftWithCache({
      input,
      config,
      bypassCache,
    });
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: result.errorMessage,
        },
        { status: 502 }
      );
    }

    const candidate: AiEvaluationPlanDraft = {
      ...result.plan,
      planRunId: `resp-${randomUUID()}`,
      model: config.model,
      promptVersion: config.promptVersion,
      generatedAt: new Date().toISOString(),
    };
    const validated = aiEvaluationPlanDraftSchema.safeParse(candidate);
    if (!validated.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Evaluation plan output failed catalog validation.",
          details: validated.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      ok: true,
      draft: validated.data,
      source: "openai_evaluation_plan",
      tokenUsage: result.tokenUsage,
      cacheStatus: result.cacheStatus,
    });
  } catch (error) {
    console.error("[evaluation-plan] generation failed", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? `Evaluation plan generation failed: ${error.message}`
            : "Evaluation plan generation failed.",
      },
      { status: 500 }
    );
  }
}

function normalizeIntent(value: unknown): EvaluationIntent | null {
  return typeof value === "string" &&
    EVALUATION_INTENTS.includes(value as EvaluationIntent)
    ? (value as EvaluationIntent)
    : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
