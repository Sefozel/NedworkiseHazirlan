import type * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type MetricTone = "default" | "success" | "info" | "warning" | "danger";

const ICON_TONE: Record<MetricTone, string> = {
  default: "bg-muted text-foreground",
  success: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 ring-1 ring-inset ring-emerald-100",
  info: "bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300 ring-1 ring-inset ring-sky-100",
  warning: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300 ring-1 ring-inset ring-amber-100",
  danger: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 ring-1 ring-inset ring-rose-100",
};

const DELTA_TONE: Record<MetricTone, string> = {
  default: "text-muted-foreground",
  success: "text-emerald-700 dark:text-emerald-300",
  info: "text-sky-700 dark:text-sky-300",
  warning: "text-amber-700 dark:text-amber-300",
  danger: "text-rose-700 dark:text-rose-300",
};

/**
 * KPI / metrik kartı: küçük etiket + büyük değer + opsiyonel ikon, delta, ipucu.
 * Dashboard üst bandı için.
 */
export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  delta,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: MetricTone;
  delta?: { value: string; tone?: MetricTone };
  className?: string;
}) {
  return (
    <Card className={cn("border-border/70", className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          {Icon && (
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg",
                ICON_TONE[tone]
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
          )}
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <p className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
            {value}
          </p>
          {delta && (
            <span
              className={cn(
                "text-xs font-medium tabular-nums",
                DELTA_TONE[delta.tone ?? "default"]
              )}
            >
              {delta.value}
            </span>
          )}
        </div>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

/**
 * Daha kompakt, etiketli mini metrik (özet satırlarında kullanılır).
 */
export function CompactMetric({
  label,
  value,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-border bg-card p-3", className)}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 line-clamp-2 text-sm font-semibold text-foreground">
        {value}
      </p>
    </div>
  );
}
