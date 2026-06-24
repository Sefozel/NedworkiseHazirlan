import type * as React from "react";
import { Info, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type CalloutTone = "info" | "warning" | "success" | "danger" | "neutral";

const TONE: Record<
  CalloutTone,
  { wrap: string; icon: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  info: {
    wrap: "border-sky-200/70 dark:border-sky-900/50 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-300",
    icon: "text-sky-600 dark:text-sky-300",
    Icon: Info,
  },
  warning: {
    wrap: "border-amber-200/70 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300",
    icon: "text-amber-600 dark:text-amber-300",
    Icon: AlertTriangle,
  },
  success: {
    wrap: "border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300",
    icon: "text-emerald-600 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  danger: {
    wrap: "border-rose-200/70 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-300",
    icon: "text-rose-600 dark:text-rose-300",
    Icon: XCircle,
  },
  neutral: {
    wrap: "border-border bg-muted/40 text-foreground",
    icon: "text-muted-foreground",
    Icon: Info,
  },
};

/**
 * Hafif bilgilendirme bloğu. Uyarı, ipucu ve onay mesajları için.
 * Alarm hissi yerine sakin, bilgilendirici bir ton verir.
 */
export function InfoCallout({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: CalloutTone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const cfg = TONE[tone];
  const Icon = cfg.Icon;
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-lg border p-3 text-sm leading-relaxed",
        cfg.wrap,
        className
      )}
    >
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", cfg.icon)} />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5")}>{children}</div>}
      </div>
    </div>
  );
}
