import { NextResponse } from "next/server";
import { requireAdminForRoute } from "@/lib/auth/guards";
import { buildApplicationCleanupReview } from "@/lib/admin/application-cleanup";

export async function GET() {
  const auth = await requireAdminForRoute();
  if (!auth.ok) return auth.response;

  const review = await buildApplicationCleanupReview();
  return NextResponse.json({ ok: true, ...review });
}
