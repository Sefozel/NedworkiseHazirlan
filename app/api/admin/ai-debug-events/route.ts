import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import {
  buildScenarioPackageDebugSnapshotEvent,
  listAiDebugPayloadEvents,
  listAiDebugPayloadEventsByAttempt,
} from "@/lib/ai-debug-payloads";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const jobAnalysisId = readSearchParam(url, "jobAnalysisId");
  const draftAnalysisId = readSearchParam(url, "draftAnalysisId");
  const scenarioSuggestionId = readSearchParam(url, "scenarioSuggestionId");
  const scenarioPackageId = readSearchParam(url, "scenarioPackageId");
  const generationKey = readSearchParam(url, "generationKey");
  const workPackAttemptId = readSearchParam(url, "workPackAttemptId");
  const limit = Number(url.searchParams.get("limit") ?? 150);

  const safeLimit = Number.isFinite(limit) ? limit : 150;
  const events = workPackAttemptId
    ? await listAiDebugPayloadEventsByAttempt({
        workPackAttemptId,
        jobAnalysisId,
        draftAnalysisId,
        scenarioSuggestionId,
        scenarioPackageId,
        generationKey,
        limit: safeLimit,
      })
    : await listAiDebugPayloadEvents({
        jobAnalysisId,
        draftAnalysisId,
        scenarioSuggestionId,
        scenarioPackageId,
        generationKey,
        limit: safeLimit,
      });
  const snapshot = scenarioPackageId && !workPackAttemptId
    ? await buildScenarioPackageSnapshotFromDb({
        scenarioPackageId,
        jobAnalysisId,
      })
    : null;

  return NextResponse.json({
    ok: true,
    events: snapshot ? [...events, snapshot] : events,
    filters: {
      jobAnalysisId,
      draftAnalysisId,
      scenarioSuggestionId,
      scenarioPackageId,
      generationKey,
      workPackAttemptId,
    },
  });
}

function readSearchParam(url: URL, key: string) {
  const value = url.searchParams.get(key)?.trim();
  return value || undefined;
}

async function buildScenarioPackageSnapshotFromDb({
  scenarioPackageId,
  jobAnalysisId,
}: {
  scenarioPackageId: string;
  jobAnalysisId?: string;
}) {
  const pack = await prisma.scenarioPackage.findUnique({
    where: { id: scenarioPackageId },
    include: { jobAnalysis: true },
  });
  if (!pack) return null;
  if (jobAnalysisId && pack.jobAnalysisId !== jobAnalysisId) return null;
  return buildScenarioPackageDebugSnapshotEvent({
    jobAnalysisId: pack.jobAnalysisId,
    scenarioSuggestionId: pack.sourceScenarioSuggestionId,
    scenarioPackageId: pack.id,
    candidatePreview: parseJsonSafe(pack.candidatePreviewJson),
    scenarioDataPack: parseJsonSafe(pack.scenarioDataPackJson),
    scenarioDataPackEvaluation: parseJsonSafe(pack.scenarioDataPackEvaluationJson),
    source: pack.scenarioDataPackSource,
    model: pack.jobAnalysis.aiScenarioLastModel,
  });
}

function parseJsonSafe(value?: string | null) {
  if (!value) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}
