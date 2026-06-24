import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";
import { destroyCurrentSession } from "@/lib/auth/session";

export async function GET(request: Request) {
  return logout(request);
}

export async function POST(request: Request) {
  return logout(request);
}

async function logout(request: Request) {
  await destroyCurrentSession();
  const response = NextResponse.redirect(new URL("/auth/login", request.url));
  clearSessionCookie(response);
  return response;
}
