import Link from "next/link";
import type { ReactNode } from "react";
import { BriefcaseBusiness, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type PublicationStatus = "PUBLISHED" | "PAUSED" | "DRAFT" | "READY_TO_PUBLISH";

export function JobWorkspaceHeader({
  job,
  activeTab,
}: {
  job: {
    id: string;
    jobTitle: string;
    roleFamily: string;
    seniority: string;
    companyName: string;
    publicationStatus: PublicationStatus;
    statusLabel: string;
    stats: { activeApplications: number };
  };
  activeTab: "detail" | "applications";
}) {
  const detailHref = `/company/jobs/${job.id}`;
  const applicationsHref = `/company/jobs/${job.id}/applications`;

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="outline" shape="pill" className="gap-1.5">
              <BriefcaseBusiness className="h-3.5 w-3.5" />
              {job.companyName}
            </Badge>
            <PublicationBadge
              status={job.publicationStatus}
              label={job.statusLabel}
            />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {job.jobTitle}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {job.roleFamily} · {job.seniority}
          </p>
        </div>
      </div>

      <nav
        aria-label="İlan çalışma alanı"
        className="flex flex-wrap gap-2 border-b border-border"
      >
        <WorkspaceTab
          href={detailHref}
          active={activeTab === "detail"}
          label="İlan Detayı"
        />
        <WorkspaceTab
          href={applicationsHref}
          active={activeTab === "applications"}
          label={`Başvurular (${job.stats.activeApplications})`}
          icon={<Users className="h-3.5 w-3.5" />}
        />
      </nav>
    </div>
  );
}

function WorkspaceTab({
  href,
  active,
  label,
  icon,
}: {
  href: string;
  active: boolean;
  label: string;
  icon?: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible rounded-t-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        active
          ? "border-accent text-foreground"
          : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
      )}
    >
      {icon}
      {label}
    </Link>
  );
}

function PublicationBadge({
  status,
  label,
}: {
  status: PublicationStatus;
  label: string;
}) {
  if (status === "PUBLISHED") {
    return (
      <Badge variant="success" shape="pill">
        Yayında
      </Badge>
    );
  }
  if (status === "PAUSED") {
    return (
      <Badge variant="muted" shape="pill">
        Yayından kaldırıldı
      </Badge>
    );
  }
  return (
    <Badge variant="muted" shape="pill">
      {label}
    </Badge>
  );
}
