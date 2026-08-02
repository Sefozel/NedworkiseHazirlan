"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock3,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  getAiProcessingSteps,
  getAiProcessingSubtitle,
  getAiProcessingTitle,
  type AiProcessingContext,
  type AiProcessingScope,
  type AiProcessingStep,
  type AiProcessingStepStatus,
} from "@/components/ai/ai-processing-steps";

export type AiProcessingPanelProps = {
  title?: string;
  subtitle?: string;
  scope: AiProcessingScope;
  steps?: AiProcessingStep[];
  context?: AiProcessingContext;
  isActive: boolean;
  startedAt?: number;
  compact?: boolean;
  showContextNote?: boolean;
  showAdminMetadata?: boolean;
  className?: string;
};

const STATUS_LABELS: Record<AiProcessingStepStatus, string> = {
  queued: "Sırada",
  running: "İşleniyor",
  done: "Tamamlandı",
  warning: "Kontrol ediliyor",
  error: "Hata",
};

export function AiProcessingPanel({
  title,
  subtitle,
  scope,
  steps,
  context,
  isActive,
  startedAt,
  compact = false,
  showContextNote = true,
  showAdminMetadata = false,
  className,
}: AiProcessingPanelProps) {
  const [now, setNow] = React.useState(() => Date.now());
  const activeStartedAt = React.useMemo(() => startedAt ?? Date.now(), [startedAt]);

  React.useEffect(() => {
    if (!isActive) return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isActive]);

  const elapsedSeconds = Math.max(0, Math.floor((now - activeStartedAt) / 1000));
  const defaultSteps = React.useMemo(
    () => getAiProcessingSteps(scope, context),
    [context, scope]
  );
  const resolvedSteps = React.useMemo(
    () => resolveStepStatuses(steps?.length ? steps : defaultSteps, elapsedSeconds),
    [defaultSteps, elapsedSeconds, steps]
  );

  if (!isActive) return null;

  const runningStep =
    resolvedSteps.find((step) => step.status === "running") ??
    resolvedSteps.find((step) => step.status === "warning") ??
    resolvedSteps[resolvedSteps.length - 1];

  return (
    <section
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className={cn(
        "relative overflow-hidden rounded-2xl border border-sky-200/70 bg-card shadow-sm",
        "bg-[radial-gradient(circle_at_15%_10%,rgba(14,165,233,0.16),transparent_34%),linear-gradient(135deg,rgba(255,255,255,0.92),rgba(240,249,255,0.78))]",
        "dark:border-sky-900/60 dark:bg-[radial-gradient(circle_at_15%_10%,rgba(56,189,248,0.13),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.94),rgba(8,47,73,0.42))]",
        compact ? "p-4" : "p-5 sm:p-6",
        className
      )}
      data-ai-processing-scope={scope}
    >
      <div className="pointer-events-none absolute inset-0 opacity-60" aria-hidden="true">
        <div className="ai-processing-scan-line absolute inset-x-0 top-0 h-16" />
        <div className="absolute -right-24 -top-24 h-56 w-56 rounded-full bg-sky-300/20 blur-3xl dark:bg-sky-500/10" />
        <div className="absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-sky-300/70 to-transparent" />
      </div>

      <div className={cn("relative grid gap-5", compact ? "lg:grid-cols-[130px_1fr]" : "lg:grid-cols-[210px_1fr]")}>
        <div className="flex items-center justify-center lg:items-start">
          <AiProcessingOrb compact={compact} />
        </div>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="info" className="gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Canlı işlem takibi
                </Badge>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5" />
                  {formatElapsed(elapsedSeconds)}
                </span>
              </div>
              <h2 className={cn("font-semibold tracking-tight text-foreground", compact ? "text-base" : "text-xl")}>
                {title ?? getAiProcessingTitle(scope)}
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {subtitle ?? getAiProcessingSubtitle(scope)}
              </p>
              {runningStep ? (
                <p className="mt-2 text-sm font-medium text-sky-800 dark:text-sky-200">
                  Şu an: {runningStep.label}
                  {runningStep.value ? ` · ${runningStep.value}` : ""}
                </p>
              ) : null}
            </div>
            {showAdminMetadata && context?.model ? (
              <Badge variant="outline">Model: {context.model}</Badge>
            ) : null}
          </div>

          <div className={cn("grid gap-2", compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-4")}>
            {["Bağlam", "Modelleme", "Kontrol", "Üretim"].map((label, index) => (
              <div
                key={label}
                className="rounded-lg border border-white/60 bg-white/55 px-3 py-2 text-xs shadow-xs dark:border-white/10 dark:bg-slate-950/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{label}</span>
                  <span className={cn("h-2 w-2 rounded-full", index <= elapsedSeconds % 4 ? "bg-sky-500" : "bg-muted-foreground/30")} />
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="ai-processing-data-stream h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400"
                    style={{ animationDelay: `${index * 140}ms` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <ol className="space-y-2">
            {resolvedSteps.map((step) => (
              <li
                key={step.id}
                className={cn(
                  "grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-xl border px-3 py-2.5 text-sm",
                  step.status === "running" &&
                    "border-sky-200 bg-sky-50/80 text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-100",
                  step.status === "done" &&
                    "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30",
                  step.status === "queued" &&
                    "border-white/60 bg-white/45 text-muted-foreground dark:border-white/10 dark:bg-overlay/25",
                  step.status === "warning" &&
                    "border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30",
                  step.status === "error" &&
                    "border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30"
                )}
              >
                <StepIcon status={step.status} />
                <div className="min-w-0">
                  <div className="font-medium text-foreground">
                    {step.label}
                    {step.value ? (
                      <span className="font-semibold text-sky-800 dark:text-sky-200">
                        {" "}
                        · {step.value}
                      </span>
                    ) : null}
                  </div>
                  {step.detail ? (
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {step.detail}
                    </p>
                  ) : null}
                </div>
                {/* currentColor alpha kanalı taşımaz; border-current + opaklık
                    için Tailwind CSS üretmez. Tema-duyarlı token karşılığı. */}
                <span className="rounded-full border border-foreground/15 px-2 py-0.5 text-[11px] font-semibold">
                  {STATUS_LABELS[step.status]}
                </span>
              </li>
            ))}
          </ol>

          <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
            {elapsedSeconds >= 25 ? (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                İşlem beklenenden uzun sürüyor; sonuç geldiğinde bu alan otomatik güncellenecek.
              </p>
            ) : null}
            {showContextNote ? (
              <p>İşlem tamamlandığında sonuçlar otomatik olarak gösterilecektir.</p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function resolveStepStatuses(steps: AiProcessingStep[], elapsedSeconds: number) {
  const explicitRunningIndex = steps.findIndex((step) => step.status === "running");
  const firstUnresolvedIndex = steps.findIndex((step) => !step.status);
  const stageIndex =
    explicitRunningIndex >= 0
      ? explicitRunningIndex
      : firstUnresolvedIndex >= 0
        ? Math.min(firstUnresolvedIndex + Math.floor(elapsedSeconds / 4), steps.length - 1)
        : Math.min(Math.floor(elapsedSeconds / 4), steps.length - 1);

  return steps.map((step, index) => {
    if (step.status) return { ...step, status: step.status };
    const status: AiProcessingStepStatus =
      index < stageIndex ? "done" : index === stageIndex ? "running" : "queued";
    return { ...step, status };
  });
}

function AiProcessingOrb({ compact }: { compact: boolean }) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center",
        compact ? "h-28 w-28" : "h-44 w-44"
      )}
      aria-hidden="true"
    >
      <div className="ai-processing-ring-spin-slow absolute inset-0 rounded-full border border-sky-400/30 border-t-sky-500/90" />
      <div className="ai-processing-ring-spin-reverse absolute inset-4 rounded-full border border-cyan-300/30 border-b-cyan-400/90" />
      <div className="ai-processing-glow-breathe absolute inset-8 rounded-full bg-sky-400/15 blur-xl" />
      <div className="ai-processing-orb-pulse relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 via-cyan-400 to-emerald-400 text-white shadow-lg shadow-sky-500/20">
        <span className="text-xl font-bold tracking-tight">N</span>
      </div>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="ai-processing-dot-pulse absolute h-2 w-2 rounded-full bg-sky-500"
          style={{
            left: `${28 + index * 22}%`,
            bottom: `${18 + (index % 2) * 10}%`,
            animationDelay: `${index * 220}ms`,
          }}
        />
      ))}
    </div>
  );
}

function StepIcon({ status }: { status: AiProcessingStepStatus }) {
  if (status === "done") {
    return <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />;
  }
  if (status === "running") {
    return <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-sky-600 dark:text-sky-300" aria-hidden="true" />;
  }
  if (status === "warning" || status === "error") {
    return <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-600 dark:text-amber-300" aria-hidden="true" />;
  }
  return <Circle className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />;
}

function formatElapsed(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes > 0
    ? `${minutes}:${String(rest).padStart(2, "0")}`
    : `${rest} sn`;
}
