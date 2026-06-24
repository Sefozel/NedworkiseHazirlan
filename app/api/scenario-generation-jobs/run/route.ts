import { NextResponse } from "next/server";
import { processDueJobIntelligenceRuns } from "@/lib/job-intelligence/runs";
import { processDueScenarioGenerationJobs } from "@/lib/scenario-generation-jobs";

export async function POST(request: Request) {
  const configuredSecret = process.env.SCENARIO_GENERATION_WORKER_SECRET;
  const provided =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    request.headers.get("x-worker-secret") ||
    "";

  if (configuredSecret) {
    if (provided !== configuredSecret) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { ok: false, error: "Worker secret is not configured" },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const limit =
    typeof body?.limit === "number" && Number.isFinite(body.limit)
      ? Math.max(1, Math.min(10, Math.floor(body.limit)))
      : 2;
  const [result, jobIntelligence] = await Promise.all([
    processDueScenarioGenerationJobs({ limit }),
    processDueJobIntelligenceRuns({ limit: Math.min(2, limit) }),
  ]);
  return NextResponse.json({
    ...result,
    jobIntelligence,
  });
}
