"use server";

import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  createSession,
  destroyCurrentSession,
  resolveReturnPath,
  setSessionCookieInStore,
  clearSessionCookieInStore,
} from "@/lib/auth/session";
import { isSafeInternalPath, normalizeEmail, roleHomePath } from "@/lib/auth/types";
import { prisma } from "@/lib/prisma";
import {
  splitCandidateName,
  transferCandidateToNedwork,
} from "@/lib/nedwork-bridge";

function errorRedirect(
  path: string,
  message: string,
  returnTo?: string | null
): never {
  const params = new URLSearchParams({ error: message });
  if (returnTo && isSafeInternalPath(returnTo)) params.set("returnTo", returnTo);
  redirect(`${path}?${params.toString()}`);
}

export async function loginAction(formData: FormData) {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const returnTo = String(formData.get("returnTo") ?? "");

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    errorRedirect("/auth/login", "Email veya şifre hatalı.", returnTo);
  }

  const session = await createSession(user.id);
  setSessionCookieInStore(session.token, session.expiresAt);
  redirect(resolveReturnPath(returnTo, user.role ?? ""));
}

export async function registerCompanyAction(formData: FormData) {
  const companyName = String(formData.get("companyName") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const sector = String(formData.get("sector") ?? "").trim();

  if (!companyName || !name || !email || !sector) {
    errorRedirect("/auth/register/company", "Tüm zorunlu alanları doldurun.");
  }

  try {
    const passwordHash = await hashPassword(password);
    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: { name, email, passwordHash, role: "COMPANY" },
      });
      const companyProfile = await tx.companyProfile.create({
        data: {
          companyName,
          sector,
          productType: "",
          targetUsers: "",
          companyDescription: "",
          realBusinessProblems: "",
        },
      });
      await tx.companyMembership.create({
        data: {
          userId: createdUser.id,
          companyProfileId: companyProfile.id,
          role: "OWNER",
        },
      });
      return createdUser;
    });
    const session = await createSession(user.id);
    setSessionCookieInStore(session.token, session.expiresAt);
    redirect(roleHomePath("COMPANY"));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      errorRedirect(
        "/auth/register/company",
        "Bu email veya firma adı zaten kayıtlı."
      );
    }
    if (error instanceof Error && error.message.includes("Şifre")) {
      errorRedirect("/auth/register/company", error.message);
    }
    throw error;
  }
}

export async function registerCandidateAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const returnTo = String(formData.get("returnTo") ?? "");

  if (!name || !email) {
    errorRedirect("/auth/register/candidate", "Ad soyad ve email zorunludur.", returnTo);
  }

  try {
    const passwordHash = await hashPassword(password);
    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: { name, email, passwordHash, role: "CANDIDATE" },
      });
      const candidateProfile = await tx.candidateProfile.create({
        data: { userId: createdUser.id, name, email },
      });
      return { createdUser, candidateProfile };
    });
    const candidateName = splitCandidateName(name);
    const transfer = await transferCandidateToNedwork({
      Name: candidateName.name,
      Surname: candidateName.surname,
      Email: email,
    });
    if (transfer.ok && Number.isSafeInteger(transfer.data?.UserID)) {
      await prisma.candidateProfile.update({
        where: { id: user.candidateProfile.id },
        data: { nedworkUserId: String(transfer.data?.UserID) },
      });
    }
    const session = await createSession(user.createdUser.id);
    setSessionCookieInStore(session.token, session.expiresAt);
    redirect(resolveReturnPath(returnTo, user.createdUser.role ?? ""));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      errorRedirect("/auth/register/candidate", "Bu email zaten kayıtlı.", returnTo);
    }
    if (error instanceof Error && error.message.includes("Şifre")) {
      errorRedirect("/auth/register/candidate", error.message, returnTo);
    }
    throw error;
  }
}

export async function logoutAction() {
  await destroyCurrentSession();
  clearSessionCookieInStore();
  redirect("/auth/login");
}
