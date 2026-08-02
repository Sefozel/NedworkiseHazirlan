import { FileSearch } from "lucide-react";
import { CompanyShell } from "@/components/company/company-shell";
import { JobAnalysisWizard } from "@/components/company/job-analysis/job-analysis-wizard";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { requireCompanyUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function CompanyJobAnalysisPage() {
  const { session } = await requireCompanyUser("/company/job-analysis");
  const companyProfile = session.user.companyMemberships[0]?.companyProfile;
  const companyName = companyProfile?.companyName;
  return (
    <CompanyShell
      breadcrumbs={[
        { label: "Pano", href: "/company" },
        { label: "İlan Analizi" },
      ]}
    >
      <PageHeader
        eyebrow={
          <Badge variant="outline" shape="pill" className="gap-1.5">
            <FileSearch className="h-3.5 w-3.5" />
            Adım 1 / 3 · İlan Analizi
          </Badge>
        }
        title="İlan Analizi"
        description="Firma ve rol bağlamını girin. NEDA, ölçülmesi gereken alanları önerir ve senaryo paketi için brief hazırlar."
      />

      <JobAnalysisWizard
        initialCompanyName={companyName}
        initialCompanySector={companyProfile?.sector}
      />
    </CompanyShell>
  );
}
