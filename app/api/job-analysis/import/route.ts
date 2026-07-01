import { NextResponse } from "next/server";
import { requireCompanyForRoute } from "@/lib/auth/guards";
import {
  aiDraftToImportAnalysis,
  buildAiJobAnalysisDraft,
  buildJobIntelligenceInputFromRawText,
  sourceHashForText,
} from "@/lib/ai-job-analysis/draft";
import { isOpenAiCacheBypass } from "@/lib/ai-call-cache";
import { requestJobIntelligenceWithCache } from "@/lib/job-intelligence/cache";
import { getJobIntelligenceConfig } from "@/lib/job-intelligence/config";
import type { JobIntelligenceSnapshotOutput } from "@/lib/job-intelligence/schema";
import { canUseImportedCompanyContextOverride } from "@/lib/job-post-import/context-override";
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

    return NextResponse.json({
      ok: true,
      source: "openai_job_intelligence",
      analysis,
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
