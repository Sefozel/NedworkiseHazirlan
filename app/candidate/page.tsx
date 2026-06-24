import Link from "next/link";
import { BriefcaseBusiness, FileText, LogOut, Sparkles, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireCandidateUser } from "@/lib/auth/guards";
import { getOrCreateCandidateEvidenceProfileForUser } from "@/lib/candidate-evidence-profile-db";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CandidateDashboardPage() {
  const session = await requireCandidateUser("/candidate");
  const candidateProfile =
    session.user.role === "CANDIDATE"
      ? await getOrCreateCandidateEvidenceProfileForUser({
          userId: session.user.id,
          name: session.user.name,
          email: session.user.email,
        })
      : null;
  const applications =
    session.user.role === "CANDIDATE"
      ? await prisma.candidateApplication.findMany({
          where: {
            OR: [
              { userId: session.user.id },
              session.user.candidateProfile
                ? { candidateProfileId: session.user.candidateProfile.id }
                : { id: "__never__" },
            ],
            archivedAt: null,
          },
          orderBy: { appliedAt: "desc" },
        })
      : [];
  const jobIds = applications
    .map((application) => application.jobAnalysisId)
    .filter((id): id is string => Boolean(id));
  const jobs = jobIds.length
    ? await prisma.jobAnalysis.findMany({
        where: { id: { in: jobIds } },
        include: { companyProfile: true },
      })
    : [];
  const jobsById = new Map(jobs.map((job) => [job.id, job]));

  return (
    <div className="app-canvas min-h-screen">
      <header className="border-b border-border bg-card/85">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-background">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>NEDWORK İşeHazır</span>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              Aday paneli
            </span>
          </Link>
          <Link href="/auth/logout">
            <Button variant="ghost" size="sm" className="gap-1.5">
              <LogOut className="h-4 w-4" />
              Çıkış
            </Button>
          </Link>
        </div>
      </header>
      <main className="container py-8">
        <PageHeader
          eyebrow={
            <Badge variant="outline" shape="pill">
              Başvurularım
            </Badge>
          }
          title="Aday paneli"
          description="NEDA başvurularınız bu alanda kendi hesabınıza bağlı olarak listelenir."
          actions={
            <Link href="/jobs">
              <Button size="sm" className="gap-1.5">
                <BriefcaseBusiness className="h-4 w-4" />
                Açık ilanları gör
              </Button>
            </Link>
          }
        />

        {candidateProfile && (
          <Card className="mb-6 border-border/70 bg-card">
            <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  <UserRound className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold text-foreground">
                    Aday Kanıt Profilin
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Profilini tamamlayarak firmaların seni daha doğru
                    değerlendirmesini sağlayabilirsin.
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Tamamlanan alan:{" "}
                    <span className="font-semibold text-foreground">
                      {candidateProfileCompletion(candidateProfile)}/8
                    </span>
                  </p>
                </div>
              </div>
              <Link href="/candidate/profile">
                <Button variant="outline" size="sm">
                  Profilimi düzenle
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {applications.length === 0 ? (
          <Card className="border-border/70">
            <EmptyState
              icon={FileText}
              title="Henüz başvurunuz yok"
              description="Başvuru akışı aday hesabınıza bağlandığında tamamladığınız başvurular burada görünecek."
              className="border-0 bg-transparent"
            />
          </Card>
        ) : (
          <Card className="border-border/70">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-2.5 font-semibold">Firma / ilan</th>
                      <th className="px-4 py-2.5 font-semibold">Durum</th>
                      <th className="px-4 py-2.5 font-semibold">Tarih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((application) => (
                      <CandidateApplicationRow
                        key={application.id}
                        application={application}
                        job={application.jobAnalysisId ? jobsById.get(application.jobAnalysisId) : undefined}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

function candidateProfileCompletion(
  profile: Awaited<ReturnType<typeof getOrCreateCandidateEvidenceProfileForUser>>
) {
  return [
    Boolean(profile.phone),
    Boolean(profile.location),
    Boolean(profile.preferredWorkModel),
    profile.salaryVisible &&
      (typeof profile.salaryExpectationMin === "number" ||
        typeof profile.salaryExpectationMax === "number"),
    Boolean(profile.availabilityType),
    Boolean(profile.githubUrl || profile.linkedinUrl || profile.portfolioUrl),
    Boolean(profile.projectNote),
    profile.references.length > 0,
  ].filter(Boolean).length;
}

function CandidateApplicationRow({
  application,
  job,
}: {
  application: {
    status: string;
    appliedAt: Date;
    phone: string | null;
    normalizedPhone: string | null;
  };
  job?: {
    jobTitle: string;
    roleFamily: string;
    seniority: string;
    companyProfile: { companyName: string };
  };
}) {
  return (
    <tr className="border-b border-border/60 last:border-0">
      <td className="px-4 py-3">
        <div className="font-medium text-foreground">
          {job?.jobTitle ?? "Başvuru"}
        </div>
        <div className="text-xs text-muted-foreground">
          {job
            ? `${job.companyProfile.companyName} · ${job.roleFamily} · ${job.seniority}`
            : "İlan bağlamı hazırlanıyor"}
        </div>
        <div className="mt-0.5 text-xs text-muted-foreground">
          Telefon: {application.phone ?? application.normalizedPhone ?? "Telefon bilgisi yok"}
        </div>
      </td>
      <td className="px-4 py-3">
        <Badge variant="outline" size="sm">
          {candidateStatusLabel(application.status)}
        </Badge>
      </td>
      <td className="px-4 py-3 text-xs text-muted-foreground">
        {application.appliedAt.toLocaleDateString("tr-TR")}
      </td>
    </tr>
  );
}

function candidateStatusLabel(status: string) {
  if (status === "evaluated") return "Değerlendirme hazırlanıyor";
  if (status === "ARCHIVED") return "Arşivlendi";
  return "Başvuru tamamlandı";
}
