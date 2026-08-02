"use client";

import * as React from "react";
import { Check, Copy, Download, RefreshCw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type {
  AiDebugPayloadEvent,
  AiDebugPayloadStage,
} from "@/lib/ai-debug-payloads.types";
import {
  getAiDebugPayloadBlocksForTab as buildAiDebugPayloadBlocksForTab,
  type AiDebugJsonBlock,
  type AiDebugInspectorTab,
} from "@/lib/ai-debug-payload-view";
import type { WorkPackDiagnosticsSnapshot } from "@/lib/work-pack-diagnostics";

type InspectorTab = AiDebugInspectorTab;
type JsonBlock = AiDebugJsonBlock;

const STAGE_LABELS: Record<AiDebugPayloadStage, string> = {
  job_text_analysis: "İlan metni analizi",
  company_research: "Firma araştırması",
  company_reconciliation: "Firma bağlamı uzlaştırma",
  evaluation_plan: "Değerlendirme planı",
  scenario_suggestions: "Senaryo önerileri",
  scenario_selection: "Senaryo seçimi",
  scenario_suggestion_select_route_failed: "Senaryo seçim route hatası",
  scenario_package_db_persist_failed: "Senaryo paketi DB persist hatası",
  scenario_package_db_persist_succeeded: "Senaryo paketi DB persist başarısı",
  scenario_package_staging_created: "Senaryo paketi staging oluşturuldu",
  scenario_package_staging_reused: "Senaryo paketi staging yeniden kullanıldı",
  scenario_package_staging_invalidated: "Senaryo paketi staging geçersiz",
  scenario_package_generation_flight_claimed: "Üretim lease sahipliği alındı",
  scenario_package_generation_flight_joined: "Mevcut üretime katılındı",
  scenario_package_generation_flight_taken_over: "Süresi dolan üretim devralındı",
  scenario_package_generation_flight_staged: "Üretim staging'e devredildi",
  scenario_package_generation_flight_completed: "Üretim paketi tamamlandı",
  scenario_package_generation_flight_failed: "Üretim lease'i başarısız",
  scenario_package_generation_flight_wait_timed_out: "Üretim bekleme süresi doldu",
  scenario_package_generation_flight_ownership_lost: "Üretim sahipliği kaybedildi",
  scenario_package_transaction_failed: "Senaryo paketi transaction hatası",
  scenario_package_create_failed: "Senaryo paketi create hatası",
  scenario_package_job_analysis_update_failed: "İlan durumu update hatası",
  work_pack_generation: "Soru paketi üretimi",
  work_pack_compile: "Soru paketi compile/normalize",
  work_pack_validation: "Work-pack validation",
  final_candidate_package: "Adaya gidecek final paket",
  error: "Hata",
};

const MAIN_TABS: Array<{
  id: InspectorTab;
  label: string;
  description: string;
}> = [
  {
    id: "openai_requests",
    label: "OpenAI’ye Gönderilenler",
    description: "OpenAI’ye tam olarak ne sorduk?",
  },
  {
    id: "openai_responses",
    label: "OpenAI’den Gelenler",
    description: "OpenAI doğru, eksik veya hatalı ne döndü?",
  },
  {
    id: "system_outputs",
    label: "Sistemin Kullandığı Final Çıktılar",
    description: "Normalize edilen, validate edilen ve ekrana yansıyan JSON.",
  },
];

export function AiPayloadInspector({
  events,
  title = "AI Payload Inspector",
  description = "Bu bölüm sadece admin/debug amaçlıdır. OpenAI’ye gönderilen istekleri, dönen cevapları ve sistemin normalize ettiği JSON’ları gösterir.",
  refreshHref,
  fetchUrl,
  downloadId,
  loading = false,
  emptyReason,
}: {
  events: AiDebugPayloadEvent[];
  title?: string;
  description?: string;
  refreshHref?: string;
  fetchUrl?: string;
  downloadId?: string;
  loading?: boolean;
  emptyReason?: string;
}) {
  const [displayEvents, setDisplayEvents] =
    React.useState<AiDebugPayloadEvent[]>(events);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [refreshError, setRefreshError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<InspectorTab>("system_outputs");
  const [stage, setStage] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [errorsOnly, setErrorsOnly] = React.useState(false);
  const [expandedAll, setExpandedAll] = React.useState(true);
  const [copiedTab, setCopiedTab] = React.useState(false);

  React.useEffect(() => {
    setDisplayEvents(events);
  }, [events]);

  const tabEvents = React.useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("tr-TR");
    return displayEvents
      .map((event) => ({
        event,
        blocks: blocksForTab(event, activeTab),
      }))
      .filter(({ event, blocks }) => {
        if (blocks.length === 0) return false;
        if (stage && event.stage !== stage) return false;
        if (status && event.status !== status) return false;
        if (errorsOnly && event.status !== "failed" && event.stage !== "error") {
          return false;
        }
        if (!needle) return true;
        return JSON.stringify({ event, blocks })
          .toLocaleLowerCase("tr-TR")
          .includes(needle);
      });
  }, [activeTab, displayEvents, errorsOnly, query, stage, status]);

  const activeTabLabel =
    MAIN_TABS.find((tab) => tab.id === activeTab)?.label ?? "AI Payloads";
  const emptyStateMessage = getEmptyStateMessage({
    activeTab,
    events: displayEvents,
    tabEventCount: tabEvents.length,
    emptyReason: refreshError ?? emptyReason,
    loading: loading || isRefreshing,
  });

  async function copyCurrentTab() {
    const payload = {
      tab: activeTab,
      label: activeTabLabel,
      jobAnalysisId: downloadId,
      events: tabEvents.map(({ event, blocks }) => ({
        id: event.id,
        stage: event.stage,
        provider: event.provider,
        model: event.model,
        status: event.status,
        createdAt: event.createdAt,
        completedAt: event.completedAt,
        durationMs: event.durationMs,
        metadata: event.metadata,
        blocks: Object.fromEntries(blocks.map((block) => [block.key, block.value])),
      })),
    };
    await navigator.clipboard?.writeText(JSON.stringify(payload, null, 2));
    setCopiedTab(true);
    window.setTimeout(() => setCopiedTab(false), 1600);
  }

  async function refreshFromServer() {
    if (!fetchUrl) {
      if (refreshHref) window.location.href = refreshHref;
      return;
    }
    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const response = await fetch(fetchUrl, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload?.ok === false) {
        throw new Error(payload?.error || `Debug kayıtları alınamadı (${response.status})`);
      }
      setDisplayEvents(Array.isArray(payload?.events) ? payload.events : []);
    } catch (error) {
      setRefreshError(
        error instanceof Error
          ? error.message
          : "Debug kayıtları server’dan alınamadı."
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="border-b border-border p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {refreshHref || fetchUrl ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isRefreshing}
                onClick={refreshFromServer}
              >
                <RefreshCw className="h-4 w-4" />
                {isRefreshing ? "Yükleniyor..." : "Debug paneli yenile"}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                downloadJson(
                  `ai-debug-${downloadId || "payloads"}-${Date.now()}.json`,
                  {
                    metadata: {
                      downloadId: downloadId ?? null,
                      downloadedAt: new Date().toISOString(),
                      eventCount: displayEvents.length,
                      activeTab,
                      activeTabEventCount: tabEvents.length,
                      emptyReason: emptyStateMessage,
                    },
                    events: displayEvents,
                  }
                )
              }
            >
              <Download className="h-4 w-4" />
              Tüm payload’ları indir
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-2 lg:grid-cols-3">
          {MAIN_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={[
                "rounded-lg border p-3 text-left transition",
                activeTab === tab.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:bg-muted/60",
              ].join(" ")}
            >
              <div className="text-sm font-semibold">{tab.label}</div>
              <div
                className={[
                  "mt-1 text-xs",
                  activeTab === tab.id
                    ? "text-primary-foreground/80"
                    : "text-muted-foreground",
                ].join(" ")}
              >
                {tab.description}
              </div>
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-2 lg:grid-cols-[1fr_180px_160px_auto_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Bu sekmedeki JSON’larda ara"
              className="pl-8"
            />
          </div>
          <Select value={stage} onChange={(event) => setStage(event.target.value)}>
            <option value="">Tüm stage’ler</option>
            {Object.entries(STAGE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Tüm durumlar</option>
            <option value="pending">pending</option>
            <option value="success">success</option>
            <option value="failed">failed</option>
            <option value="skipped">skipped</option>
          </Select>
          <ToggleButton active={errorsOnly} onClick={() => setErrorsOnly((v) => !v)}>
            Sadece hatalar
          </ToggleButton>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExpandedAll((value) => !value)}
          >
            {expandedAll ? "Tümünü daralt" : "Tümünü genişlet"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={tabEvents.length === 0}
            onClick={copyCurrentTab}
          >
            {copiedTab ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedTab ? "JSON kopyalandı" : "Bu sekmeyi kopyala"}
          </Button>
        </div>
      </div>

      <div className="space-y-3 p-4">
        {loading || isRefreshing ? (
          <div className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">
            Debug kayıtları yükleniyor...
          </div>
        ) : tabEvents.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">
            {emptyStateMessage}
          </div>
        ) : (
          tabEvents.map(({ event, blocks }) => (
            <AiPayloadEventCard
              key={`${activeTab}-${event.id}`}
              event={event}
              blocks={blocks}
              expandedAll={expandedAll}
            />
          ))
        )}
      </div>
    </section>
  );
}

function AiPayloadEventCard({
  event,
  blocks,
  expandedAll,
}: {
  event: AiDebugPayloadEvent;
  blocks: JsonBlock[];
  expandedAll: boolean;
}) {
  const statusTone =
    event.status === "success"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50"
      : event.status === "failed"
        ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50"
        : event.status === "skipped"
          ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50"
          : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50";
  const workPackDiagnostics = readWorkPackDiagnostics(
    event.systemOutput?.phaseDiagnostics
  );

  return (
    <article className="rounded-lg border border-border bg-background">
      <div className="flex flex-col gap-3 border-b border-border p-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">
              {STAGE_LABELS[event.stage] ?? event.stage}
            </h3>
            <Badge variant="outline" className={statusTone}>
              {event.status}
            </Badge>
            <Badge variant="outline">{event.provider}</Badge>
            {event.error ? <Badge variant="danger">error</Badge> : null}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {event.model ? `Model: ${event.model} · ` : ""}
            {event.durationMs != null ? `Süre: ${event.durationMs}ms · ` : ""}
            {new Date(event.createdAt).toLocaleString("tr-TR")}
            {event.metadata?.retryAttempt
              ? ` · Retry: ${event.metadata.retryAttempt}`
              : ""}
            {event.metadata?.warningCount
              ? ` · Uyarı: ${event.metadata.warningCount}`
              : ""}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => navigator.clipboard?.writeText(JSON.stringify(event, null, 2))}
        >
          <Copy className="h-4 w-4" />
          Event JSON kopyala
        </Button>
      </div>

      <div className="space-y-3 p-3">
        {workPackDiagnostics ? (
          <AdminWorkPackDiagnosticsSummary diagnostics={workPackDiagnostics} />
        ) : null}
        {blocks.map((block) => (
          <JsonBlockViewer
            key={block.key}
            block={block}
            defaultExpanded={expandedAll}
          />
        ))}
      </div>
    </article>
  );
}

export function AdminWorkPackDiagnosticsSummary({
  diagnostics,
}: {
  diagnostics: WorkPackDiagnosticsSnapshot;
}) {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50/70 p-3 dark:border-amber-900/70 dark:bg-amber-950/20">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="warning">{diagnostics.outcome}</Badge>
        <span className="text-xs font-medium text-foreground">
          Remaining issues: {diagnostics.remainingIssueCount}
        </span>
        <span className="text-xs text-muted-foreground">
          Preview: {diagnostics.finalPreviewAvailable ? "available" : "unavailable"}
        </span>
        <span className="text-xs text-muted-foreground">
          Redactions: {diagnostics.previewRedactionCount ?? 0}
        </span>
      </div>
      {(diagnostics.presentationRepairAttempts ?? []).length > 0 ? (
        <div className="mt-3 space-y-2">
          {(diagnostics.presentationRepairAttempts ?? []).map((attempt, index) => (
            <div
              key={`${attempt.artifactId}-${attempt.field}-${index}`}
              className="rounded border border-amber-200 bg-background p-2 text-xs dark:border-amber-900/50"
            >
              <div className="flex flex-wrap gap-2 font-semibold">
                <span>{attempt.artifactId}</span>
                <span>{attempt.field}</span>
                <span>{attempt.validationResult}</span>
                <span>
                  Redaction: {attempt.redactedInCompanyPreview ? "yes" : "no"}
                </span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                before={attempt.actualOriginalTextHash ?? "unavailable"} · after={attempt.replacementTextHash ?? "unavailable"}
              </p>
              <div className="mt-2 grid gap-2 lg:grid-cols-2">
                <pre className="whitespace-pre-wrap rounded bg-muted/40 p-2 text-[11px]">
                  {attempt.initialText ?? "No initial text"}
                </pre>
                <pre className="whitespace-pre-wrap rounded bg-muted/40 p-2 text-[11px]">
                  {attempt.repairReplacement ?? "No replacement"}
                </pre>
              </div>
              {attempt.rejectionReason ? (
                <p className="mt-2 text-foreground">{attempt.rejectionReason}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      <div className="mt-3 space-y-2">
        {diagnostics.issues.map((issue, index) => (
          <div
            key={`${issue.code}-${issue.target}-${index}`}
            className="rounded border border-amber-200 bg-background p-2 text-xs dark:border-amber-900/50"
          >
            <div className="flex flex-wrap gap-2 font-semibold">
              <span>{issue.code}</span>
              <span className="text-muted-foreground">
                {issue.originStage} → {issue.detectedStage}
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {issue.target}
            </p>
            <p className="mt-1 text-foreground">{issue.message}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function readWorkPackDiagnostics(
  value: unknown
): WorkPackDiagnosticsSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.outcome !== "string" ||
    !Array.isArray(record.issues) ||
    !Array.isArray(record.timeline) ||
    typeof record.remainingIssueCount !== "number"
  ) {
    return null;
  }
  return value as WorkPackDiagnosticsSnapshot;
}

function JsonBlockViewer({
  block,
  defaultExpanded,
}: {
  block: JsonBlock;
  defaultExpanded: boolean;
}) {
  const [expanded, setExpanded] = React.useState(defaultExpanded);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setExpanded(defaultExpanded);
  }, [defaultExpanded]);

  const hasValue = block.value !== undefined;
  const json = JSON.stringify(block.value ?? null, null, 2);

  async function copyJson() {
    if (!hasValue) return;
    await navigator.clipboard?.writeText(json);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="rounded-lg border border-border">
      <div className="flex flex-col gap-2 border-b border-border bg-muted/20 p-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="text-left text-xs font-semibold text-foreground"
        >
          {expanded ? "▾" : "▸"} {block.label}
        </button>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!hasValue}
            onClick={copyJson}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "JSON kopyalandı" : "Kopyala"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!hasValue}
            onClick={() =>
              downloadJson(`ai-debug-${block.key}-${Date.now()}.json`, block.value)
            }
          >
            <Download className="h-4 w-4" />
            JSON indir
          </Button>
        </div>
      </div>
      {expanded ? (
        <pre className="max-h-[460px] overflow-auto rounded-b-lg bg-muted/40 p-3 text-xs leading-relaxed">
          {json}
        </pre>
      ) : null}
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={active ? "default" : "outline"}
      size="sm"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function blocksForTab(event: AiDebugPayloadEvent, tab: InspectorTab): JsonBlock[] {
  return buildAiDebugPayloadBlocksForTab(event, tab);
}

function downloadJson(fileName: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function getEmptyStateMessage({
  activeTab,
  events,
  tabEventCount,
  emptyReason,
  loading,
}: {
  activeTab: InspectorTab;
  events: AiDebugPayloadEvent[];
  tabEventCount: number;
  emptyReason?: string;
  loading: boolean;
}) {
  if (loading) return "Debug kayıtları yükleniyor...";
  if (emptyReason) return emptyReason;
  if (tabEventCount > 0) return "";
  if (events.length === 0) {
    return "Debug logging bu paketten sonra etkinleştirildiği için geçmiş kayıt yok veya bu analiz için henüz persist edilmiş debug kaydı bulunamadı.";
  }
  if (activeTab === "openai_requests") {
    return "Bu analiz için OpenAI request kaydı yok. Sistem içi compile/validation çıktıları diğer sekmede olabilir.";
  }
  if (activeTab === "openai_responses") {
    return "Bu analiz için OpenAI response kaydı yok. Sistem içi final çıktı veya package snapshot diğer sekmede olabilir.";
  }
  return "Bu sekme için final sistem çıktısı bulunamadı.";
}
