import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SkillChip } from "@/components/ui/skill-chip";
import { SegmentBadge } from "@/components/admin/segment-badge";
import { MiniVerificationListBadge } from "@/components/mini-verification-list-badge";
import { NedaShortNoteDialog } from "@/components/company/dashboard/neda-short-note-dialog";
import { formatInitials, scoreToBarClass } from "@/lib/report";
import { cn } from "@/lib/utils";
import type { CandidateApplication, Skill } from "@/types";

/**
 * Şirket panelindeki uyum skoruna göre sıralı aday tablosu.
 *
 * Tasarım kuralları:
 *  - Satırlar kompakt kalır (yetenek çipleri en fazla 3, fazlası "+N").
 *  - Hücrelerde uzun metin yok; karar için gereken sinyaller görünür.
 *  - Sıralamayı sayfa yapar; bileşen yalnızca render eder.
 */
export function ShortlistTable({
  candidates,
  adminHref = "/admin",
  candidateHrefBase = "/company/candidate",
}: {
  candidates: CandidateApplication[];
  adminHref?: string;
  candidateHrefBase?: string;
}) {
  return (
    <Card className="border-border/70">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Kısa liste</CardTitle>
            <CardDescription>
              Uyum skoruna göre sıralanmış adaylar.
            </CardDescription>
          </div>
          <Link
            href={adminHref}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Admin görünümü →
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {/* Mobile: stacked cards */}
        <div className="divide-y divide-border/60 lg:hidden">
          {candidates.map((c, index) => (
            <ShortlistCompactRow
              key={c.id}
              candidate={c}
              href={`${candidateHrefBase}/${c.id}`}
              evaluatedRank={c.status === "evaluated" ? index + 1 : undefined}
            />
          ))}
        </div>

        {/* Desktop: table */}
        <div className="hidden lg:block">
          <table className="w-full table-fixed text-sm">
            <colgroup>
              <col className="w-[18%]" />
              <col className="w-[13%]" />
              <col className="w-[12%]" />
              <col className="w-[30%]" />
              <col className="w-[13%]" />
              <col className="w-[7%]" />
              <col className="w-[7%]" />
            </colgroup>
            <thead>
              <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5 font-semibold">Aday</th>
                <th className="px-3 py-2.5 font-semibold">Öneri</th>
                <th className="px-3 py-2.5 font-semibold">Uyum</th>
                <th className="px-3 py-2.5 font-semibold">Yetenekler</th>
                <th className="px-3 py-2.5 font-semibold">Doğrulama</th>
                <th className="px-2 py-2.5 text-center font-semibold">NEDA</th>
                <th className="px-2 py-2.5 text-center font-semibold">Rapor</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((c, index) => (
                <ShortlistRow
                  key={c.id}
                  candidate={c}
                  href={`${candidateHrefBase}/${c.id}`}
                  evaluatedRank={c.status === "evaluated" ? index + 1 : undefined}
                />
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function CandidateIdentity({ candidate: c }: { candidate: CandidateApplication }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground">
        {formatInitials(c.fullName)}
      </div>
      <div className="min-w-0">
        <div className="truncate font-medium text-foreground">{c.fullName}</div>
        <div className="text-xs text-muted-foreground">{c.experienceLevel}</div>
      </div>
    </div>
  );
}

function FitMeter({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-8 text-right font-semibold tabular-nums">{value}</span>
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted xl:w-20">
        <div
          className={cn("h-full", scoreToBarClass(value))}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

/** En fazla `max` çip gösterir, kalanı "+N" rozetiyle özetler. */
function CappedChips({
  skills,
  tone = "tested",
  max = 3,
}: {
  skills: Skill[];
  tone?: "tested" | "supporting";
  max?: number;
}) {
  if (skills.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  const shown = skills.slice(0, max);
  const rest = skills.length - shown.length;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {shown.map((s) => (
        <SkillChip key={s} tone={tone} title={s}>
          {s}
        </SkillChip>
      ))}
      {rest > 0 && (
        <span
          className="text-[11px] font-medium text-muted-foreground"
          title={skills.join(", ")}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}

function SkillCell({ candidate: c }: { candidate: CandidateApplication }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-1.5">
        <span className="mt-0.5 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Test
        </span>
        <CappedChips skills={c.selectedSkills} tone="tested" />
      </div>
      {c.supportingSkills.length > 0 && (
        <div
          className="flex items-start gap-1.5"
          title="Bu beceriler aday beyanıdır; bu modülde doğrudan test edilmedi."
        >
          <span className="mt-0.5 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-300/80">
            Ek
          </span>
          <CappedChips skills={c.supportingSkills} tone="supporting" max={2} />
        </div>
      )}
    </div>
  );
}

function ReportLink({ href, full = false }: { href: string; full?: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-xs transition-colors hover:border-accent/40 hover:bg-accent/5 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        full && "shrink-0"
      )}
    >
      Rapor <ArrowRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  );
}

function ShortlistCompactRow({
  candidate: c,
  href,
  evaluatedRank,
}: {
  candidate: CandidateApplication;
  href: string;
  evaluatedRank?: number;
}) {
  const isEvaluated = c.status === "evaluated";
  return (
    <div className="space-y-3 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <CandidateIdentity candidate={c} />
        <ReportLink href={href} full />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isEvaluated ? (
          <>
            <SegmentBadge segment={c.evaluation.segment} size="sm" />
            <FitMeter value={c.evaluation.overallFit} />
          </>
        ) : (
          <span className="text-xs font-medium text-muted-foreground">
            Değerlendirme bekliyor.
          </span>
        )}
      </div>

      <SkillCell candidate={c} />

      {isEvaluated && (
        <div className="flex flex-wrap items-center gap-2">
          <MiniVerificationListBadge candidate={c} rank={evaluatedRank} />
          <NedaShortNoteDialog candidate={c} />
        </div>
      )}
    </div>
  );
}

function ShortlistRow({
  candidate: c,
  href,
  evaluatedRank,
}: {
  candidate: CandidateApplication;
  href: string;
  evaluatedRank?: number;
}) {
  const isEvaluated = c.status === "evaluated";
  return (
    <tr className="border-b border-border/60 align-top last:border-0 hover:bg-muted/30">
      <td className="px-4 py-3">
        <CandidateIdentity candidate={c} />
      </td>
      <td className="px-3 py-3">
        {isEvaluated ? (
          <SegmentBadge segment={c.evaluation.segment} size="sm" />
        ) : (
          <span className="text-xs font-medium text-muted-foreground">
            Bekliyor
          </span>
        )}
      </td>
      <td className="px-3 py-3">
        {isEvaluated ? (
          <FitMeter value={c.evaluation.overallFit} />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-3 py-3">
        <SkillCell candidate={c} />
      </td>
      <td className="px-3 py-3">
        {isEvaluated ? (
          <MiniVerificationListBadge candidate={c} rank={evaluatedRank} />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-2 py-3 text-center">
        {isEvaluated ? (
          <NedaShortNoteDialog candidate={c} />
        ) : (
          <span className="block text-xs leading-5 text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-2 py-3 text-center">
        <ReportLink href={href} />
      </td>
    </tr>
  );
}
