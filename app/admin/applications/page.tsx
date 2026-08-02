import Link from "next/link";
import { ArrowRight, Archive, Building2, FilterX } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { ConfidenceBadge, SegmentBadge } from "@/components/admin/segment-badge";
import { MiniVerificationListBadge } from "@/components/mini-verification-list-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminApplicationCenterRows } from "@/lib/admin/applications";
import {
  averageOverallFit,
  formatInitials,
  formatShortDate,
  segmentDistribution,
} from "@/lib/report";
import type { CandidateApplication } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminApplicationsPage() {
  await requireAdmin("/admin/applications");
  const rows = await getAdminApplicationCenterRows();
  const applications = rows.map((row) => row.application);
  const evaluated = applications.filter((application) => application.status === "evaluated");
  const dist = segmentDistribution(applications);
  const avg = averageOverallFit(applications);

  return (
    <AdminShell breadcrumbs={[{ label: "Başvurular" }]}>
      <div className="mb-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Global başvuru merkezi
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Tüm firmalara ait ilan başvuruları, değerlendirme sonuçları ve durum
            bilgileri. Firma ve aday panellerindeki scope kuralları değişmeden
            yalnızca admin global görünümüdür.
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5">
          <Building2 className="h-3.5 w-3.5" />
          Tüm firmalar
        </Badge>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Toplam başvuru" value={applications.length.toString()} />
        <StatCard label="Değerlendirildi" value={evaluated.length.toString()} tone="info" />
        <StatCard label="A/B segment" value={(dist.A + dist.B).toString()} tone="success" />
        <StatCard label="Ortalama uyum" value={`${avg} / 100`} />
        <StatCard
          label="Arşiv / hariç"
          value={applications
            .filter(
              (application) =>
                application.archivedAt || application.excludedFromReevaluation
            )
            .length.toString()}
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <EmptyState
              icon={FilterX}
              title="Henüz başvuru yok"
              description="Sisteme başvuru geldikçe tüm firmalardan kayıtlar burada görünür."
              className="border-0 bg-transparent"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-b3">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-b4-medium uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Aday</th>
                    <th className="px-4 py-3 font-medium">Firma / ilan</th>
                    <th className="px-4 py-3 font-medium">Rol</th>
                    <th className="px-4 py-3 font-medium">Segment</th>
                    <th className="px-4 py-3 font-medium">Uyum</th>
                    <th className="px-4 py-3 font-medium">Güven</th>
                    <th className="px-4 py-3 font-medium">Mini doğrulama</th>
                    <th className="px-4 py-3 font-medium">Durum</th>
                    <th className="px-4 py-3 font-medium">Tarih</th>
                    <th className="px-4 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <AdminApplicationRow key={row.application.id} row={row} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminShell>
  );
}

function AdminApplicationRow({
  row,
}: {
  row: Awaited<ReturnType<typeof getAdminApplicationCenterRows>>[number];
}) {
  const c = row.application;
  return (
    <tr className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
      <td className="px-4 py-3">
        <div className="flex min-w-[220px] items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
            {formatInitials(c.fullName)}
          </div>
          <div className="min-w-0">
            <div className="truncate font-medium text-foreground">{c.fullName}</div>
            <div className="truncate text-xs text-muted-foreground">{c.email}</div>
            <div className="truncate text-xs text-muted-foreground">
              {displayPhone(c)}
            </div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="min-w-[240px]">
          <div className="font-medium text-foreground">{row.companyName}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">{row.jobTitle}</div>
        </div>
      </td>
      <td className="px-4 py-3 text-muted-foreground">
        <div className="min-w-[150px]">
          <div>{row.roleFamily}</div>
          <div className="text-xs">{row.seniority}</div>
        </div>
      </td>
      <td className="px-4 py-3">
        {c.status === "evaluated" ? (
          <SegmentBadge segment={c.evaluation.segment} compact size="sm" />
        ) : (
          <Badge variant="secondary">Bekliyor</Badge>
        )}
      </td>
      <td className="px-4 py-3 font-medium">
        {c.status === "evaluated" ? c.evaluation.overallFit : "—"}
      </td>
      <td className="px-4 py-3">
        {c.status === "evaluated" ? (
          <ConfidenceBadge confidence={c.evaluation.evidenceConfidence} size="sm" />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        {c.status === "evaluated" ? (
          <MiniVerificationListBadge candidate={c} />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        <ApplicationStatusBadge application={c} />
      </td>
      <td className="px-4 py-3 text-muted-foreground">
        {formatShortDate(c.appliedAt)}
      </td>
      <td className="px-4 py-3 text-right">
        <Link
          href={`/admin/applications/${c.id}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
        >
          Raporu aç <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </td>
    </tr>
  );
}

function ApplicationStatusBadge({ application }: { application: CandidateApplication }) {
  if (application.archivedAt || application.status === "ARCHIVED") {
    return (
      <Badge variant="warning" className="gap-1.5">
        <Archive className="h-3.5 w-3.5" />
        Arşivli
      </Badge>
    );
  }
  if (application.excludedFromReevaluation) {
    return <Badge variant="outline">Re-evaluation hariç</Badge>;
  }
  if (application.status === "evaluated") {
    return <Badge variant="success">Değerlendirildi</Badge>;
  }
  return <Badge variant="secondary">Değerlendirme bekliyor</Badge>;
}

function displayPhone(application: CandidateApplication) {
  return application.phone ?? application.normalizedPhone ?? "Telefon bilgisi yok";
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "info";
}) {
  const toneClass =
    tone === "success"
      ? "text-emerald-700 dark:text-emerald-300"
      : tone === "info"
        ? "text-sky-700 dark:text-sky-300"
        : "text-foreground";
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className={`mt-2 text-2xl font-semibold ${toneClass}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
