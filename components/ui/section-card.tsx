import type * as React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type SectionTone = "default" | "success" | "warning" | "info" | "danger";

const ICON_TONE: Record<SectionTone, string> = {
  default: "bg-muted text-foreground",
  success: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 ring-1 ring-inset ring-emerald-100",
  warning: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300 ring-1 ring-inset ring-amber-100",
  info: "bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300 ring-1 ring-inset ring-sky-100",
  danger: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 ring-1 ring-inset ring-rose-100",
};

/**
 * Başlıklı içerik kartı. İkon, başlık, açıklama, opsiyonel sağ-üst aksiyon,
 * opsiyonel sol "step/num" etiketi. Rapor ve panel bölümlerinde ortak iskelet.
 */
export function SectionCard({
  icon: Icon,
  iconTone = "default",
  eyebrow,
  title,
  description,
  action,
  compact = false,
  className,
  bodyClassName,
  children,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  iconTone?: SectionTone;
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn("border-border/70", className)}>
      <CardHeader className={compact ? "pb-3" : "pb-4"}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                  ICON_TONE[iconTone]
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              {eyebrow && (
                <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {eyebrow}
                </div>
              )}
              <CardTitle className="text-base">{title}</CardTitle>
              {description && (
                <CardDescription className="mt-1">{description}</CardDescription>
              )}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      </CardHeader>
      <CardContent className={bodyClassName}>{children}</CardContent>
    </Card>
  );
}
