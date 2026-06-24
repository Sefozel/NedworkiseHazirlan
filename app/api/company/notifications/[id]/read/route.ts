import { NextResponse } from "next/server";
import { requireCompanyForRoute } from "@/lib/auth/guards";
import { markCompanyNotificationRead } from "@/lib/company-notifications";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireCompanyForRoute();
  if (!auth.ok) return auth.response;
  if (!auth.companyProfileId) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const notification = await markCompanyNotificationRead({
    companyProfileId: auth.companyProfileId,
    notificationId: params.id,
  });
  if (!notification) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, notification });
}
