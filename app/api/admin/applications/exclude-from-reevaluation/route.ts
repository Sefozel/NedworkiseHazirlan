import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import { setApplicationsReevaluationExclusion } from "@/lib/admin/application-cleanup";

export async function POST(request: Request) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const applicationIds = Array.isArray(body?.applicationIds)
    ? body.applicationIds.filter((id: unknown): id is string => typeof id === "string")
    : [];
  const excluded = body?.excluded === true;

  if (!applicationIds.length) {
    return NextResponse.json(
      { ok: false, error: "At least one application id is required." },
      { status: 400 }
    );
  }

  const result = await setApplicationsReevaluationExclusion({
    applicationIds,
    excluded,
  });
  return NextResponse.json({ ok: true, ...result });
}
