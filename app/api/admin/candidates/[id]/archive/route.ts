import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import { isValidArchiveReason } from "@/lib/admin/application-cleanup";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const reason = typeof body?.reason === "string" ? body.reason : "";
  const note = typeof body?.note === "string" ? body.note.trim() : "";

  if (!isValidArchiveReason(reason)) {
    return NextResponse.json(
      { ok: false, error: "Valid archive reason is required." },
      { status: 400 }
    );
  }

  const candidate = await prisma.candidateApplication.findUnique({
    where: { id: params.id },
    select: { id: true },
  });

  if (!candidate) {
    return NextResponse.json(
      { ok: false, error: "Candidate not found." },
      { status: 404 }
    );
  }

  await prisma.candidateApplication.update({
    where: { id: params.id },
    data: {
      status: "ARCHIVED",
      archivedAt: new Date(),
      archivedBy: "admin-local",
      archiveReason: reason,
      archiveReasonNote: note || null,
      excludedFromReevaluation: true,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const candidate = await prisma.candidateApplication.findUnique({
    where: { id: params.id },
    select: { id: true, evaluation: { select: { id: true } } },
  });

  if (!candidate) {
    return NextResponse.json(
      { ok: false, error: "Candidate not found." },
      { status: 404 }
    );
  }

  await prisma.candidateApplication.update({
    where: { id: params.id },
    data: {
      status: candidate.evaluation ? "evaluated" : "submitted",
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
      archiveReasonNote: null,
      excludedFromReevaluation: false,
    },
  });

  return NextResponse.json({ ok: true });
}
