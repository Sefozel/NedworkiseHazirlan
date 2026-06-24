import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import { createApplicationReevaluationDryRun } from "@/lib/evaluation/application-reevaluation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const relatedRegressionRunId =
    typeof body?.relatedRegressionRunId === "string"
      ? body.relatedRegressionRunId
      : null;
  const limit =
    typeof body?.limit === "number" && Number.isFinite(body.limit)
      ? Math.max(1, Math.min(500, Math.round(body.limit)))
      : undefined;

  const run = await createApplicationReevaluationDryRun({
    relatedRegressionRunId,
    limit,
  });

  return NextResponse.json({ ok: true, run });
}
