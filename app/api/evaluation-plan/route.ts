import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireCompanyForRoute } from "@/lib/auth/guards";
import { isOpenAiCacheBypass } from "@/lib/ai-call-cache";
import { getEvaluationPlanConfig } from "@/lib/evaluation-framework/env";
import {
  buildEvaluationPlanInput,
  type EvaluationPlanSourceInput,
} from "@/lib/evaluation-framework/input";
import { applyCanonicalEvaluationPlanIdentity } from "@/lib/evaluation-framework/identity";
import { buildManualEvaluationPlanDraft } from "@/lib/evaluation-framework/plan";
import { requestReliableEvaluationPlanDraft } from "@/lib/evaluation-framework/reliable-plan";
import {
  EVALUATION_INTENTS,
  type EvaluationIntent,
} from "@/lib/evaluation-framework/types";
import { resolveIncomingJobSectorSelection } from "@/lib/job-sector-selection";
import { prisma } from "@/lib/prisma";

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
    const companyProfile = auth.companyProfileId
      ? await prisma.companyProfile.findUnique({
          where: { id: auth.companyProfileId },
          select: { sector: true },
        })
      : null;
    const sectorResolution = resolveIncomingJobSectorSelection({
      sectorSelection:
        body?.sectorSelection && typeof body.sectorSelection === "object"
          ? body.sectorSelection
          : null,
      legacySector: body?.sector,
      companyProfileSector: companyProfile?.sector,
    });
    if (!sectorResolution.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "Geçerli bir sektör seçin.",
          details: sectorResolution.issues,
        },
        { status: 400 }
      );
    }
    const source: EvaluationPlanSourceInput = {
      approvedJobAnalysisId:
        typeof body?.approvedJobAnalysisId === "string"
          ? body.approvedJobAnalysisId
          : "pending-job-analysis",
      jobTitle: stringValue(body?.jobTitle),
      roleFamily: stringValue(body?.roleFamily),
      specialization: optionalString(body?.specialization),
      seniority: stringValue(body?.seniority),
      sector: sectorResolution.selection.label,
      sectorCatalogId: sectorResolution.selection.catalogId,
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
      const draft = applyCanonicalEvaluationPlanIdentity(
        buildManualEvaluationPlanDraft({
          input,
          model: config.model,
          planRunId: `manual-${randomUUID()}`,
        }),
        input,
        config.model
      );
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

    const result = await requestReliableEvaluationPlanDraft({
      input,
      config,
      bypassCache,
    });

    return NextResponse.json({
      ok: true,
      draft: result.draft,
      source: result.source,
      tokenUsage: result.tokenUsage,
      cacheStatus: result.cacheStatus,
      warnings: result.warnings,
    });
  } catch (error) {
    console.error("[evaluation-plan] generation failed", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          "Evaluation plan could not be prepared right now. Please retry or use the manual catalog builder.",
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
