import { NextResponse } from "next/server";
import { requireCompanyForRoute } from "@/lib/auth/guards";
import {
  aiDraftToImportAnalysis,
  buildAiJobAnalysisDraft,
  buildJobIntelligenceInputFromRawText,
  sourceHashForText,
} from "@/lib/ai-job-analysis/draft";
import { isOpenAiCacheBypass } from "@/lib/ai-call-cache";
import { recordAiDebugPayloadEvent } from "@/lib/ai-debug-payloads";
import { requestJobIntelligenceWithCache } from "@/lib/job-intelligence/cache";
import { getJobIntelligenceConfig } from "@/lib/job-intelligence/config";
import type { JobIntelligenceSnapshotOutput } from "@/lib/job-intelligence/schema";
import { canUseImportedCompanyContextOverride } from "@/lib/job-post-import/context-override";
import {
  ensureResearchCompatibility,
  reconcileJobAndCompanyContext,
  researchCompanyContext,
  resolveCurrentCompanyIdentity,
} from "@/lib/company-research";
import { prisma } from "@/lib/prisma";

const MIN_JOB_POST_LENGTH = 80;

export async function POST(request: Request) {
  try {
    const auth = await requireCompanyForRoute();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const rawJobPostText =
      typeof body?.rawJobPostText === "string" ? body.rawJobPostText.trim() : "";
    if (rawJobPostText.length < MIN_JOB_POST_LENGTH) {
      return NextResponse.json(
        {
          ok: false,
          error: "İlan metni analiz için çok kısa. Lütfen tam ilan metnini yapıştırın.",
        },
        { status: 400 }
      );
    }
    const bypassCache = isOpenAiCacheBypass(body);

    const companyProfile = auth.companyProfileId
      ? await prisma.companyProfile.findUnique({
          where: { id: auth.companyProfileId },
          select: {
            companyName: true,
            sector: true,
            productType: true,
            targetUsers: true,
            companyDescription: true,
          },
        })
      : null;
    const config = {
      ...getJobIntelligenceConfig(),
      mode: "shadow" as const,
    };
    const input = buildJobIntelligenceInputFromRawText({
      rawJobPostText,
      accountCompanyContext: {
        name: companyProfile?.companyName ?? null,
        sector: companyProfile?.sector ?? null,
        productType: companyProfile?.productType ?? null,
        targetUsers: splitTargetUsers(companyProfile?.targetUsers ?? ""),
        publicDescription: companyProfile?.companyDescription ?? null,
      },
    });
    const response = await requestJobIntelligenceWithCache({
      input,
      config,
      bypassCache,
    });
    if (!response.ok) {
      return NextResponse.json(
        {
          ok: false,
          status: response.status,
          error: aiFailureMessage(response.errorCode, response.errorMessage),
          retryable: response.status === "failed",
        },
        { status: 502 }
      );
    }

    const draft = buildAiJobAnalysisDraft({
      output: response.output as JobIntelligenceSnapshotOutput,
      analysisRunId: response.responseId ?? `local-${Date.now()}`,
      model: response.modelResolved ?? config.model,
      generatedAt: new Date().toISOString(),
      sourceHash: sourceHashForText(rawJobPostText),
    });
    const canUseContextOverride = canUseImportedCompanyContextOverride({
      companyProfileId: auth.companyProfileId,
      companyName: companyProfile?.companyName,
    });
    const analysis = aiDraftToImportAnalysis({
      draft,
      accountCompanyName: companyProfile?.companyName,
      canUseImportedContextOverride: canUseContextOverride,
      rawJobPostText,
    });
    const bodyCompanyName =
      typeof body?.currentCompanyName === "string"
        ? body.currentCompanyName
        : typeof body?.companyName === "string"
          ? body.companyName
          : undefined;
    const currentCompanyIdentity = resolveCurrentCompanyIdentity({
      formCompanyName: bodyCompanyName,
      companyProfileName: companyProfile?.companyName,
      jobText: rawJobPostText,
      analysisCompanyName: analysis.importContext.importedCompanyName,
      companyDescription: analysis.company.companyDescription.value,
      sourceLines: [
        analysis.company.name.sourceSnippet,
        analysis.company.companyDescription.sourceSnippet,
        analysis.company.productContext.sourceSnippet,
      ],
    });
    if (process.env.NODE_ENV !== "production") {
      console.info("[company-research] identity", {
        jobAnalysisId: draft.analysisRunId,
        companyName: currentCompanyIdentity?.displayName ?? null,
        normalizedCompanyName: currentCompanyIdentity?.normalizedName ?? null,
        source: currentCompanyIdentity?.source ?? null,
      });
    }
    const researchCompany = currentCompanyIdentity?.displayName ??
      researchCompanyName({
        importedCompanyName: analysis.importContext.importedCompanyName,
        accountCompanyName: companyProfile?.companyName,
        bodyCompanyName,
      });
    const companyResearch = await researchCompanyContext({
      companyName: researchCompany,
      jobAnalysisId: draft.analysisRunId,
      website:
        typeof body?.companyWebsite === "string" ? body.companyWebsite : undefined,
      linkedinUrl:
        typeof body?.companyLinkedinUrl === "string"
          ? body.companyLinkedinUrl
          : undefined,
      jobText: rawJobPostText,
    });
    const companyNameResolved = resolveVisibleCompanyName({
      accountCompanyName: companyProfile?.companyName,
      importedCompanyName: analysis.importContext.importedCompanyName,
      bodyCompanyName,
    });
    const scopedCompanyResearch = ensureResearchCompatibility(
      currentCompanyIdentity?.displayName ||
        companyNameResolved ||
        researchCompanyName({
          importedCompanyName: analysis.importContext.importedCompanyName,
          accountCompanyName: companyProfile?.companyName,
          bodyCompanyName,
        }),
      companyResearch
    );
    const analysisWithCompany = companyNameResolved
      ? applyCompanyNameToImportAnalysis(analysis, companyNameResolved)
      : analysis;
    const reconciledContext = reconcileJobAndCompanyContext({
      jobAnalysisId: draft.analysisRunId,
      jobText: rawJobPostText,
      companyResearch: scopedCompanyResearch,
      currentValues: {
        companyName: analysisWithCompany.prefill.companyName,
        sector: analysisWithCompany.prefill.sector,
        productType: analysisWithCompany.prefill.productType,
        targetUsers: analysisWithCompany.prefill.targetUsers,
        companyDescription: analysisWithCompany.prefill.companyDescription,
        realWorkProblem: analysisWithCompany.prefill.realBusinessProblems,
        roleSummary: analysisWithCompany.prefill.jobPostText,
      },
    });
    recordAiDebugPayloadEvent({
      stage: "company_reconciliation",
      provider: "internal",
      jobAnalysisId: draft.analysisRunId,
      draftAnalysisId: draft.analysisRunId,
      status: reconciledContext.status === "skipped" ? "skipped" : "success",
      requestPayload: {
        jobTextHash: sourceHashForText(rawJobPostText),
        companyResearch: scopedCompanyResearch,
        currentValues: {
          companyName: analysisWithCompany.prefill.companyName,
          sector: analysisWithCompany.prefill.sector,
          productType: analysisWithCompany.prefill.productType,
          targetUsers: analysisWithCompany.prefill.targetUsers,
          companyDescription: analysisWithCompany.prefill.companyDescription,
          realWorkProblem: analysisWithCompany.prefill.realBusinessProblems,
          roleSummary: analysisWithCompany.prefill.jobPostText,
        },
      },
      normalizedOutput: reconciledContext,
      metadata: {
        companyName: companyNameResolved ?? researchCompany,
        roleTitle: analysisWithCompany.prefill.jobTitle,
        roleFamily: analysisWithCompany.prefill.roleFamily,
        source: currentCompanyIdentity?.source,
      },
    });
    const enrichedAnalysis = {
      ...analysisWithCompany,
      companyResearch: scopedCompanyResearch.compatibilityStatus === "incompatible"
        ? {
            ...scopedCompanyResearch,
            status: "skipped" as const,
            recommendedFormFields: undefined,
            sources: [],
            uncertaintyNotes: [
              ...scopedCompanyResearch.uncertaintyNotes,
              "Önceki firma araştırması bu analizle eşleşmediği için yok sayıldı.",
            ],
          }
        : scopedCompanyResearch,
      reconciledContext,
    };

    return NextResponse.json({
      ok: true,
      source: "openai_job_intelligence",
      analysis: enrichedAnalysis,
      aiDraft: draft,
      openAi: {
        status: response.status,
        model: response.modelResolved ?? config.model,
        latencyMs: response.latencyMs,
      },
    });
  } catch (error) {
    console.error("[job-analysis-import] ai-first analysis failed", safeServerError(error));
    return NextResponse.json(
      {
        ok: false,
        error:
          "AI ilan analizi tamamlanamadı. Lütfen tekrar deneyin veya manuel forma geçin.",
      },
      { status: 500 }
    );
  }
}

function resolveVisibleCompanyName({
  accountCompanyName,
  importedCompanyName,
  bodyCompanyName,
}: {
  accountCompanyName?: string | null;
  importedCompanyName?: string | null;
  bodyCompanyName?: string | null;
}) {
  return (
    bodyCompanyName?.trim() ||
    accountCompanyName?.trim() ||
    importedCompanyName?.trim() ||
    ""
  );
}

function applyCompanyNameToImportAnalysis<
  T extends ReturnType<typeof aiDraftToImportAnalysis>,
>(analysis: T, companyName: string): T {
  if (!companyName.trim()) return analysis;
  const current = analysis.company.name.value?.trim();
  if (current) return analysis;
  return {
    ...analysis,
    company: {
      ...analysis.company,
      name: {
        value: companyName,
        confidence: "HIGH",
        sourceSnippet: "Hesap/profil veya şirket araştırması",
        reason: "Firma adı hesap/profil, ilan veya şirket araştırması ile çözümlendi.",
        needsHumanReview: false,
      },
    },
    importContext: {
      ...analysis.importContext,
      importedCompanyName:
        analysis.importContext.importedCompanyName ?? companyName,
    },
    prefill: {
      ...analysis.prefill,
      companyName,
    },
  };
}

function researchCompanyName({
  importedCompanyName,
  accountCompanyName,
  bodyCompanyName,
}: {
  importedCompanyName?: string | null;
  accountCompanyName?: string | null;
  bodyCompanyName?: string | null;
}) {
  return (
    bodyCompanyName?.trim() ||
    accountCompanyName?.trim() ||
    importedCompanyName?.trim() ||
    ""
  );
}

function splitTargetUsers(value: string) {
  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function aiFailureMessage(code: string, message: string) {
  if (code === "MISSING_API_KEY") {
    return "OpenAI API key tanımlı değil. AI ilan analizi çalıştırılamadı.";
  }
  if (/model|unsupported|not found|does not exist/i.test(message)) {
    return `OpenAI modeli desteklenmiyor veya erişilemiyor: ${message}`;
  }
  return `AI ilan analizi tamamlanamadı: ${message}`;
}

function safeServerError(error: unknown) {
  if (error instanceof Error) {
    return { message: error.message, stack: error.stack };
  }
  return error;
}
