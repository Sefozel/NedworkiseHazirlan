import { redirect } from "next/navigation";
import { requireCompanyUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function CompanyDashboardPage() {
  await requireCompanyUser("/company");
  redirect("/company/jobs");
}
