import { NextRequest, NextResponse } from "next/server";
import {
  NEDWORK_HANDOFF_COOKIE,
  mintApplyToken,
  verifyNedworkApplyToken,
} from "@/lib/nedwork-bridge";

export const dynamic = "force-dynamic";

const HANDOFF_TTL_MS = 2 * 60 * 60 * 1000;

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  const fallbackJobId = url.searchParams.get("jobAnalysisId") ?? "";
  const claims = verifyNedworkApplyToken(token);

  if (!claims) {
    const target = fallbackJobId ? `/jobs/${fallbackJobId}/apply` : "/jobs";
    return NextResponse.redirect(new URL(target, url.origin));
  }

  const now = Date.now();
  const handoffToken = mintApplyToken({
    ...claims,
    iat: now,
    exp: now + HANDOFF_TTL_MS,
  });
  const response = NextResponse.redirect(
    new URL(`/jobs/${claims.jobAnalysisId}/apply`, url.origin)
  );
  if (handoffToken) {
    response.cookies.set(NEDWORK_HANDOFF_COOKIE, handoffToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: HANDOFF_TTL_MS / 1000,
    });
  }
  return response;
}
