import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import { restoreApplications } from "@/lib/admin/application-cleanup";

export async function POST(request: Request) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const applicationIds = Array.isArray(body?.applicationIds)
    ? body.applicationIds.filter((id: unknown): id is string => typeof id === "string")
    : [];
  const confirmRestore = body?.confirmRestore === true;

  if (!confirmRestore) {
    return NextResponse.json(
      { ok: false, error: "Restore confirmation is required." },
      { status: 400 }
    );
  }
  if (!applicationIds.length) {
    return NextResponse.json(
      { ok: false, error: "At least one application id is required." },
      { status: 400 }
    );
  }

  const result = await restoreApplications({ applicationIds });
  return NextResponse.json({ ok: true, ...result });
}
