import { NextResponse } from "next/server";
import { requireCompanyForRoute } from "@/lib/auth/guards";
import {
  getUnreadCompanyNotificationCount,
  listCompanyNotifications,
} from "@/lib/company-notifications";

export async function GET() {
  const auth = await requireCompanyForRoute();
  if (!auth.ok) return auth.response;
  if (!auth.companyProfileId) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const [notifications, unreadCount] = await Promise.all([
    listCompanyNotifications({ companyProfileId: auth.companyProfileId }),
    getUnreadCompanyNotificationCount(auth.companyProfileId),
  ]);

  return NextResponse.json({ ok: true, notifications, unreadCount });
}
