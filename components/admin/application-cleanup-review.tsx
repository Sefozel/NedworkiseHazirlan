"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  Clipboard,
  Copy,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  ApplicationCleanupReview as CleanupReview,
  ApplicationCleanupRow,
} from "@/lib/admin/application-cleanup";
import {
  archiveReasonLabels,
  type ArchiveReason,
} from "@/lib/admin/application-cleanup-constants";
import { cn } from "@/lib/utils";

type FilterMode =
  | "all"
  | "suggested"
  | "test"
  | "legacy"
  | "unarchived"
  | "archived";

export function ApplicationCleanupReview({
  initialReview,
}: {
  initialReview: CleanupReview;
}) {
  const [review, setReview] = React.useState(initialReview);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [filterMode, setFilterMode] = React.useState<FilterMode>("unarchived");
  const [search, setSearch] = React.useState("");
  const [company, setCompany] = React.useState("ALL");
  const [job, setJob] = React.useState("ALL");
  const [segment, setSegment] = React.useState("ALL");
  const [config, setConfig] = React.useState("ALL");
  const [copied, setCopied] = React.useState(false);
  const [actionState, setActionState] = React.useState<
    "idle" | "loading" | "error" | "success"
  >("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [archiveDialogIds, setArchiveDialogIds] = React.useState<string[] | null>(
    null
  );
  const [archiveReason, setArchiveReason] =
    React.useState<ArchiveReason>("TEST_DATA");
  const [archiveNote, setArchiveNote] = React.useState("");
  const [archiveConfirmed, setArchiveConfirmed] = React.useState(false);

  const rows = review.rows;
  const companies = uniqueOptions(rows.map((row) => row.companyName));
  const jobs = uniqueOptions(rows.map((row) => row.jobTitle));
  const segments = uniqueOptions(rows.map((row) => row.segment));
  const configs = uniqueOptions(rows.map((row) => row.evaluationConfigVersion));

  const filteredRows = rows.filter((row) => {
    if (filterMode === "suggested" && !row.suggestedForArchive) return false;
    if (filterMode === "test" && !row.hasTestDummySuspicion) return false;
    if (filterMode === "legacy" && !row.hasLegacyCompatibilityWarning) return false;
    if (filterMode === "unarchived" && row.archivedAt) return false;
    if (filterMode === "archived" && !row.archivedAt) return false;
    if (company !== "ALL" && row.companyName !== company) return false;
    if (job !== "ALL" && row.jobTitle !== job) return false;
    if (segment !== "ALL" && row.segment !== segment) return false;
    if (config !== "ALL" && row.evaluationConfigVersion !== config) return false;
    const haystack = [
      row.candidateName,
      row.candidateEmail,
      row.companyName,
      row.jobTitle,
      row.evaluationConfigVersion,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return !search.trim() || haystack.includes(search.trim().toLowerCase());
  });

  const selectedRows = rows.filter((row) => selectedIds.includes(row.applicationId));
  const refreshReview = async () => {
    const response = await fetch("/api/admin/applications/archive-review");
    const result = await response.json().catch(() => null);
    if (response.ok && result?.ok) {
      setReview({
        generatedAt: result.generatedAt,
        summary: result.summary,
        rows: result.rows,
        chatGptCopySummary: result.chatGptCopySummary,
      });
    }
  };

  const toggleId = (id: string) => {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const selectRows = (predicate: (row: ApplicationCleanupRow) => boolean) => {
    setSelectedIds(rows.filter(predicate).map((row) => row.applicationId));
  };

  const openArchiveDialog = (ids: string[]) => {
    if (!ids.length) return;
    setArchiveDialogIds(ids);
    setArchiveReason("TEST_DATA");
    setArchiveNote("");
    setArchiveConfirmed(false);
    setError(null);
  };

  const archiveSelected = async () => {
    if (!archiveDialogIds?.length || !archiveConfirmed) return;
    setActionState("loading");
    setError(null);
    const response = await fetch("/api/admin/applications/archive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationIds: archiveDialogIds,
        reason: archiveReason,
        note: archiveNote,
        confirmArchive: true,
      }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      setActionState("error");
      setError(result?.error ?? "Başvurular arşivlenemedi.");
      return;
    }
    setActionState("success");
    setArchiveDialogIds(null);
    setSelectedIds((previous) =>
      previous.filter((id) => !archiveDialogIds.includes(id))
    );
    await refreshReview();
  };

  const restoreApplications = async (ids: string[]) => {
    if (!ids.length) return;
    const confirmed = window.confirm(
      "Seçili başvurular arşivden çıkarılacak ve re-evaluation kapsamına geri alınacak. Devam etmek istiyor musunuz?"
    );
    if (!confirmed) return;
    setActionState("loading");
    setError(null);
    const response = await fetch("/api/admin/applications/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationIds: ids, confirmRestore: true }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      setActionState("error");
      setError(result?.error ?? "Başvurular arşivden çıkarılamadı.");
      return;
    }
    setActionState("success");
    setSelectedIds((previous) => previous.filter((id) => !ids.includes(id)));
    await refreshReview();
  };

  const setExcluded = async (ids: string[], excluded: boolean) => {
    if (!ids.length) return;
    setActionState("loading");
    setError(null);
    const response = await fetch("/api/admin/applications/exclude-from-reevaluation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationIds: ids, excluded }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      setActionState("error");
      setError(result?.error ?? "Re-evaluation kapsamı güncellenemedi.");
      return;
    }
    setActionState("success");
    await refreshReview();
  };

  const copyCleanupSummary = async () => {
    await navigator.clipboard.writeText(
      `${review.chatGptCopySummary.markdownSummary}\n\n${JSON.stringify(
        review.chatGptCopySummary.compactJson,
        null,
        2
      )}`
    );
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Aday Başvurusu Temizliği
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Bu ekran eski, test veya güncel evaluator ile uyumsuz aday
            başvurularını güvenli şekilde arşivlemek için kullanılır.
            Arşivlenen başvurular aday listelerinden ve re-evaluation
            analizlerinden kaldırılır; kayıtlar audit amacıyla korunur.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={copyCleanupSummary}>
          {copied ? <Clipboard className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Kopyalandı" : "GPT için temizlik özetini kopyala"}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MiniStat label="Toplam" value={review.summary.totalApplications} />
        <MiniStat
          label="Arşiv önerisi"
          value={review.summary.suggestedForArchive}
          tone="warning"
        />
        <MiniStat
          label="HIGH öneri"
          value={review.summary.highConfidenceSuggestions}
          tone="danger"
        />
        <MiniStat
          label="Arşivli"
          value={review.summary.alreadyArchived}
          tone="muted"
        />
        <MiniStat
          label="Re-eval dışı"
          value={review.summary.excludedFromReevaluation}
          tone="muted"
        />
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      ) : null}
      {actionState === "success" ? (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-800 dark:text-emerald-300">
          İşlem tamamlandı. Liste güncellendi.
        </div>
      ) : null}

      <Card>
        <CardHeader className="border-b border-border bg-muted/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <SlidersHorizontal className="h-4 w-4 text-accent" />
                Review filtresi
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Öneriler karar desteğidir; hiçbir kayıt confirmation olmadan
                arşivlenmez.
              </p>
            </div>
            <Badge variant="outline">{filteredRows.length} satır</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 lg:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))]">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Aday, email, firma, ilan veya config ara"
              />
            </label>
            <Select
              value={filterMode}
              onChange={(event) => setFilterMode(event.target.value as FilterMode)}
            >
              <option value="all">Tüm başvurular</option>
              <option value="suggested">Sadece arşiv önerilenler</option>
              <option value="test">Test/dummy şüphesi</option>
              <option value="legacy">Legacy warning</option>
              <option value="unarchived">Archived olmayanlar</option>
              <option value="archived">Archived olanlar</option>
            </Select>
            <Select value={company} onChange={(event) => setCompany(event.target.value)}>
              <option value="ALL">Tüm firmalar</option>
              {companies.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
            <Select value={segment} onChange={(event) => setSegment(event.target.value)}>
              <option value="ALL">Tüm segmentler</option>
              {segments.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
            <Select value={config} onChange={(event) => setConfig(event.target.value)}>
              <option value="ALL">Tüm configler</option>
              {configs.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
            <Select value={job} onChange={(event) => setJob(event.target.value)}>
              <option value="ALL">Tüm ilan / roller</option>
              {jobs.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  selectRows(
                    (row) =>
                      row.hasTestDummySuspicion && !row.archivedAt
                  )
                }
              >
                Test/dummy önerilenleri seç
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  selectRows(
                    (row) =>
                      row.suggestedArchiveConfidence === "HIGH" &&
                      !row.archivedAt
                  )
                }
              >
                HIGH confidence önerileri seç
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  selectRows(
                    (row) =>
                      row.hasLegacyCompatibilityWarning && !row.archivedAt
                  )
                }
              >
                Legacy warning taşıyanları seç
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds([])}
              >
                Seçimi temizle
              </Button>
            </div>
          </div>
          <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-300">
            Legacy warning bulunan başvurular gerçek aday olabilir. Arşivlemeden
            önce listeyi gözden geçirin.
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
        <p className="text-sm text-muted-foreground">
          {selectedIds.length} başvuru seçili.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!selectedIds.length || actionState === "loading"}
            onClick={() => setExcluded(selectedIds, true)}
          >
            Seçili başvuruları re-evaluation’dan hariç tut
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!selectedRows.some((row) => row.archivedAt)}
            onClick={() =>
              restoreApplications(
                selectedRows
                  .filter((row) => row.archivedAt)
                  .map((row) => row.applicationId)
              )
            }
          >
            Arşivden çıkar
          </Button>
          <Button
            type="button"
            disabled={!selectedIds.length || actionState === "loading"}
            onClick={() => openArchiveDialog(selectedIds)}
          >
            <Archive className="h-4 w-4" />
            Seçili başvuruları arşivle
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Seç</th>
                  <th className="px-3 py-2 font-medium">Firma</th>
                  <th className="px-3 py-2 font-medium">İlan / Rol</th>
                  <th className="px-3 py-2 font-medium">Aday</th>
                  <th className="px-3 py-2 font-medium">Skor</th>
                  <th className="px-3 py-2 font-medium">Evaluation</th>
                  <th className="px-3 py-2 font-medium">Warning</th>
                  <th className="px-3 py-2 font-medium">Öneri</th>
                  <th className="px-3 py-2 font-medium">Durum</th>
                  <th className="px-3 py-2 font-medium">Aksiyon</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr
                    key={row.applicationId}
                    className={cn(
                      "border-b border-border/60 last:border-0 hover:bg-muted/20",
                      row.archivedAt && "bg-muted/30 text-muted-foreground"
                    )}
                  >
                    <td className="px-3 py-3 align-top">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-border"
                        checked={selectedIds.includes(row.applicationId)}
                        onChange={() => toggleId(row.applicationId)}
                        aria-label={`${row.candidateName} seç`}
                      />
                    </td>
                    <td className="min-w-[160px] px-3 py-3 align-top">
                      <p className="font-medium text-foreground">
                        {row.companyName ?? "—"}
                      </p>
                    </td>
                    <td className="min-w-[220px] px-3 py-3 align-top">
                      <p className="font-medium text-foreground">
                        {row.jobTitle ?? "—"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[row.roleFamily, row.seniority].filter(Boolean).join(" · ") ||
                          "Rol bilgisi yok"}
                      </p>
                    </td>
                    <td className="min-w-[220px] px-3 py-3 align-top">
                      <p className="font-medium text-foreground">
                        {row.candidateName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.candidateEmail ?? "—"}
                      </p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="font-semibold">{row.overallFit ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.segment ?? "—"} · {row.evidenceConfidence ?? "—"}
                      </p>
                    </td>
                    <td className="min-w-[220px] px-3 py-3 align-top text-xs text-muted-foreground">
                      <p>{row.evaluationSource ?? "—"}</p>
                      <p className="mt-1 line-clamp-2" title={row.evaluationConfigVersion ?? ""}>
                        {row.evaluationConfigVersion ?? "config yok"}
                      </p>
                      <p className="mt-1">{formatDate(row.evaluationUpdatedAt)}</p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <WarningBadge row={row} />
                    </td>
                    <td className="min-w-[220px] px-3 py-3 align-top">
                      <SuggestionBadge row={row} />
                      {row.suggestedArchiveReasons.length ? (
                        <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                          {row.suggestedArchiveReasons.slice(0, 3).map((reason) => (
                            <p key={reason}>{reason}</p>
                          ))}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 align-top">
                      {row.archivedAt ? (
                        <Badge variant="muted">Arşivli</Badge>
                      ) : row.excludedFromReevaluation ? (
                        <Badge variant="warning">Re-eval dışı</Badge>
                      ) : (
                        <Badge variant="success">Aktif</Badge>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <div className="flex min-w-[170px] flex-col gap-2">
                        <Link
                          href={`/admin/${row.applicationId}`}
                          className="text-xs font-medium text-accent hover:underline"
                        >
                          Detay / aday raporu
                        </Link>
                        {row.archivedAt ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => restoreApplications([row.applicationId])}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Arşivden çıkar
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openArchiveDialog([row.applicationId])}
                          >
                            <Archive className="h-3.5 w-3.5" />
                            Başvuruyu arşivle
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setExcluded([row.applicationId], !row.excludedFromReevaluation)
                          }
                        >
                          {row.excludedFromReevaluation
                            ? "Re-eval’a dahil et"
                            : "Re-eval’dan hariç tut"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-5 py-10 text-center text-sm text-muted-foreground">
                      Bu filtrelerle eşleşen başvuru yok.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {archiveDialogIds ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-xl rounded-xl border border-border bg-card p-5 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Başvuruları arşivle</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Seçili başvurular aday listelerinden ve re-evaluation
                  analizlerinden kaldırılacak. Kayıtlar audit amacıyla
                  korunacak. Bu işlem kalıcı silme değildir.
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-300">
              Gerçek aday başvurularını yanlışlıkla arşivlememek için listeyi
              kontrol ettiğinizden emin olun. Seçili kayıt:{" "}
              <strong>{archiveDialogIds.length}</strong>
            </div>

            <div className="mt-4 space-y-3">
              <label className="block text-sm font-medium">
                Arşivleme nedeni
                <Select
                  className="mt-1"
                  value={archiveReason}
                  onChange={(event) =>
                    setArchiveReason(event.target.value as ArchiveReason)
                  }
                >
                  {Object.entries(archiveReasonLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="block text-sm font-medium">
                Not
                <Textarea
                  className="mt-1 min-h-[84px]"
                  value={archiveNote}
                  onChange={(event) => setArchiveNote(event.target.value)}
                  placeholder="Örn. Eski ekranlardan gelen demo/test adayları temizlendi."
                />
              </label>
              <label className="flex items-start gap-2 rounded-lg border border-border bg-muted/20 p-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-border"
                  checked={archiveConfirmed}
                  onChange={(event) => setArchiveConfirmed(event.target.checked)}
                />
                <span>
                  Bu işlemin başvuruları arşivleyeceğini ve re-evaluation
                  kapsamından çıkaracağını anlıyorum.
                </span>
              </label>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setArchiveDialogIds(null)}
              >
                Vazgeç
              </Button>
              <Button
                type="button"
                disabled={!archiveConfirmed || actionState === "loading"}
                onClick={archiveSelected}
              >
                {actionState === "loading"
                  ? "Arşivleniyor..."
                  : "Seçili başvuruları arşivle"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "default" | "warning" | "danger" | "muted";
}) {
  const toneClass =
    tone === "danger"
      ? "text-red-700 dark:text-red-300"
      : tone === "warning"
        ? "text-amber-700 dark:text-amber-300"
        : tone === "muted"
          ? "text-muted-foreground"
          : "text-foreground";
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className={cn("mt-2 text-2xl font-semibold", toneClass)}>{value}</p>
      </CardContent>
    </Card>
  );
}

function WarningBadge({ row }: { row: ApplicationCleanupRow }) {
  if (!row.compatibilityWarnings.length) {
    return <Badge variant="outline">Yok</Badge>;
  }
  const hasHigh = row.compatibilityWarnings.some(
    (warning) => warning.severity === "HIGH"
  );
  const hasMedium = row.compatibilityWarnings.some(
    (warning) => warning.severity === "MEDIUM"
  );
  return (
    <div className="space-y-1">
      <Badge variant={hasHigh ? "danger" : hasMedium ? "warning" : "muted"}>
        {row.hasLegacyCompatibilityWarning ? "Legacy warning" : "Warning"}
      </Badge>
      <p className="text-xs text-muted-foreground">
        {row.compatibilityWarnings
          .slice(0, 2)
          .map((warning) => shortWarningCode(warning.code))
          .join(", ")}
      </p>
    </div>
  );
}

function SuggestionBadge({ row }: { row: ApplicationCleanupRow }) {
  if (!row.suggestedForArchive) {
    return <Badge variant="outline">Öneri yok</Badge>;
  }
  const variant =
    row.suggestedArchiveConfidence === "HIGH"
      ? "danger"
      : row.suggestedArchiveConfidence === "MEDIUM"
        ? "warning"
        : "muted";
  return (
    <Badge variant={variant}>
      {row.suggestedArchiveConfidence ?? "LOW"} arşiv önerisi
    </Badge>
  );
}

function uniqueOptions(values: Array<string | null>) {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))))
    .sort((a, b) => a.localeCompare(b, "tr"));
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function shortWarningCode(code: string) {
  if (/LEGACY|ANSWER_QUALITY/.test(code)) return "Legacy/gate";
  if (/MODULE/.test(code)) return "Modül farkı";
  if (/COMPONENT/.test(code)) return "Component eksik";
  if (/RUBRIC/.test(code)) return "Rubric farkı";
  if (/SCENARIO/.test(code)) return "Senaryo farkı";
  return code;
}
