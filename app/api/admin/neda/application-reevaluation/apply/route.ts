import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import { applyApplicationReevaluation } from "@/lib/evaluation/application-reevaluation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const dryRunId = typeof body?.dryRunId === "string" ? body.dryRunId : "";
  const applicationIds = Array.isArray(body?.applicationIds)
    ? body.applicationIds.filter((id: unknown): id is string => typeof id === "string")
    : [];
  const confirmHighRisk = body?.confirmHighRisk === true;

  if (!dryRunId || applicationIds.length === 0) {
    return NextResponse.json(
      { ok: false, error: "dryRunId and applicationIds are required." },
      { status: 400 }
    );
  }

  const result = await applyApplicationReevaluation({
    dryRunId,
    applicationIds,
    confirmHighRisk,
  });
  return NextResponse.json(result);
}
