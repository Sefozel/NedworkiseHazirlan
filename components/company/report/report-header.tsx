import { Github, Linkedin, Mail, Phone, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ReportActions } from "@/components/company/report/report-actions";
import {
  SegmentBadge,
  ConfidenceBadge,
} from "@/components/admin/segment-badge";
import { ScorePanelTile } from "@/components/company/report/score-panel";
import { ROLE } from "@/data/mock/role";
import {
  buildReportId,
  formatInitials,
  formatReportDate,
} from "@/lib/report";
import {
  CONFIDENCE_SHORT,
  SEGMENT_DESCRIPTION,
  SEGMENT_LABEL,
} from "@/lib/segments";
import type { CandidateApplication } from "@/types";

/**
 * Profesyonel aday raporu başlığı.
 *  - Sol: rapor id + aday avatar + iletişim + rozetler
 *  - Sağ: 3 hücreli skor paneli (Overall fit / Segment / Değerlendirme güveni)
 *  - Alt bar: segment açıklama + Paylaş/Yazdır aksiyonları
 */
export function ReportHeader({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const c = candidate;
  const e = c.evaluation;
  const reportId = buildReportId(c.id, c.appliedAt);
  const roleTitle = c.scenarioPackage?.jobAnalysis?.jobTitle ?? ROLE.title;
  const companyName = c.scenarioPackage?.jobAnalysis?.companyName;

  return (
    <Card className="print-card overflow-hidden border-border/70 shadow-elevated">
      <div className="border-b border-border bg-gradient-to-br from-sky-50/60 via-white to-white">
        <div className="flex flex-col gap-6 p-6 sm:p-7 lg:flex-row lg:items-start lg:justify-between">
          {/* Identity column */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3 w-3 text-accent" />
              01 · Karar özeti
              <span aria-hidden>·</span>
              <span className="tabular-nums">{reportId}</span>
            </div>
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-foreground text-base font-semibold text-white shadow-sm">
                {formatInitials(c.fullName)}
              </div>
              <div className="min-w-0 space-y-1">
                <h1 className="text-2xl font-semibold tracking-tight">
                  {c.fullName}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {c.experienceLevel} ·{" "}
                  <span className="text-foreground">{roleTitle}</span> başvurusu
                </p>
                {companyName && (
                  <p className="text-xs text-muted-foreground">
                    {companyName} · {c.scenarioPackage?.title}
                  </p>
                )}
                <ContactRow candidate={c} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <SegmentBadge segment={e.segment} />
              <ConfidenceBadge confidence={e.evidenceConfidence} />
              <Badge variant="outline" className="gap-1">
                Başvuru: {formatReportDate(c.appliedAt)}
              </Badge>
            </div>
          </div>

          {/* Score panel column */}
          <div className="grid w-full max-w-md grid-cols-3 gap-3 lg:w-auto">
            <ScorePanelTile
              label="Overall fit"
              value={`${e.overallFit}`}
              suffix="/100"
              tone="accent"
            />
            <ScorePanelTile
              label="Segment"
              value={e.segment}
              hint={SEGMENT_LABEL[e.segment]}
            />
            <ScorePanelTile
              label="Değerlendirme Güveni"
              value={CONFIDENCE_SHORT[e.evidenceConfidence]}
            />
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-border bg-white px-6 py-3 sm:flex-row sm:items-center sm:px-7">
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {SEGMENT_LABEL[e.segment]}.
            </span>{" "}
            {SEGMENT_DESCRIPTION[e.segment]}
          </p>
          <ReportActions
            shareTitle={`NEDA Aday Raporu - ${c.fullName}`}
            printTitle={`NEDA Aday Raporu - ${c.fullName} - ${roleTitle}`}
          />
        </div>
      </div>
    </Card>
  );
}

function ContactRow({ candidate: c }: { candidate: CandidateApplication }) {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
      <a
        href={`mailto:${c.email}`}
        className="inline-flex items-center gap-1 hover:text-foreground"
      >
        <Mail className="h-3.5 w-3.5" />
        {c.email}
      </a>
      <span className="inline-flex items-center gap-1">
        <Phone className="h-3.5 w-3.5" />
        {c.phone ?? c.normalizedPhone ?? "Telefon bilgisi yok"}
      </span>
      {c.linkedinUrl && (
        <a
          href={c.linkedinUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          <Linkedin className="h-3.5 w-3.5" />
          LinkedIn
        </a>
      )}
      {c.githubUrl && (
        <a
          href={c.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          <Github className="h-3.5 w-3.5" />
          GitHub
        </a>
      )}
    </div>
  );
}
