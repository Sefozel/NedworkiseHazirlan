import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import {
  archiveApplications,
  isValidArchiveReason,
} from "@/lib/admin/application-cleanup";

export async function POST(request: Request) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const applicationIds = Array.isArray(body?.applicationIds)
    ? body.applicationIds.filter((id: unknown): id is string => typeof id === "string")
    : [];
  const reason = body?.reason;
  const note = typeof body?.note === "string" ? body.note : "";
  const confirmArchive = body?.confirmArchive === true;

  if (!confirmArchive) {
    return NextResponse.json(
      { ok: false, error: "Archive confirmation is required." },
      { status: 400 }
    );
  }
  if (!applicationIds.length) {
    return NextResponse.json(
      { ok: false, error: "At least one application id is required." },
      { status: 400 }
    );
  }
  if (!isValidArchiveReason(reason)) {
    return NextResponse.json(
      { ok: false, error: "Valid archive reason is required." },
      { status: 400 }
    );
  }

  const result = await archiveApplications({ applicationIds, reason, note });
  return NextResponse.json({ ok: true, ...result });
}
