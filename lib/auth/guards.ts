import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { isSafeInternalPath } from "@/lib/auth/types";
import { prisma } from "@/lib/prisma";

type CompanyAuth = {
  session: SessionUser;
  companyProfileId: string;
};

function loginPath(returnTo?: string) {
  const path = returnTo && isSafeInternalPath(returnTo) ? returnTo : undefined;
  return path ? `/auth/login?returnTo=${encodeURIComponent(path)}` : "/auth/login";
}

export async function requireUser(returnTo?: string) {
  const session = await getSessionUser();
  if (!session) redirect(loginPath(returnTo));
  return session;
}

export async function requireAdmin(returnTo?: string) {
  const session = await requireUser(returnTo);
  if (session.user.role !== "ADMIN") notFound();
  return session;
}

export async function requireCompanyUser(returnTo?: string): Promise<CompanyAuth> {
  const session = await requireUser(returnTo);
  if (session.user.role === "ADMIN") {
    redirect("/admin");
  }
  if (session.user.role !== "COMPANY") notFound();

  const membership = session.user.companyMemberships[0];
  if (!membership) notFound();
  return { session, companyProfileId: membership.companyProfileId };
}

export async function requireCandidateUser(returnTo?: string) {
  const session = await requireUser(returnTo);
  if (session.user.role !== "CANDIDATE" && session.user.role !== "ADMIN") {
    notFound();
  }
  return session;
}

export function assertCompanyScope(
  companyProfileId: string | null | undefined,
  currentCompanyProfileId: string
) {
  if (!companyProfileId || companyProfileId !== currentCompanyProfileId) {
    notFound();
  }
}

export async function requireAdminForRoute() {
  const session = await getSessionUser();
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (session.user.role !== "ADMIN") {
    return {
      ok: false as const,
      response: NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true as const, session };
}

export async function requireCompanyForRoute() {
  const session = await getSessionUser();
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (session.user.role === "ADMIN") {
    return { ok: true as const, session, companyProfileId: null };
  }
  if (session.user.role !== "COMPANY") {
    return {
      ok: false as const,
      response: NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 }),
    };
  }
  const membership = session.user.companyMemberships[0];
  if (!membership) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { ok: false, error: "Company membership is required" },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, session, companyProfileId: membership.companyProfileId };
}

export async function ensureCompanyJobAccessForRoute(
  jobAnalysisId: string,
  companyProfileId: string | null
) {
  if (!companyProfileId) return null;
  const job = await prisma.jobAnalysis.findFirst({
    where: { id: jobAnalysisId, companyProfileId },
    select: { id: true },
  });
  if (job) return null;
  return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
}
