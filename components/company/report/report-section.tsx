import type * as React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type ReportSectionTone = "default" | "success" | "warning" | "info";

const TONE_CLASS: Record<ReportSectionTone, string> = {
  default: "bg-muted text-foreground",
  success: "bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 dark:bg-emerald-950/40",
  warning: "bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-100 dark:bg-amber-950/40",
  info: "bg-sky-50 text-sky-600 ring-1 ring-inset ring-sky-100 dark:bg-sky-950/40",
};

/**
 * Numbered "01 / Bölüm" stilinde rapor bölümü gövdesi.
 * Sayı, ikon, başlık ve açıklama bir Card içinde tutarlı düzende durur.
 */
export function ReportSection({
  num,
  icon: Icon,
  iconTone = "default",
  title,
  description,
  compact = false,
  children,
}: {
  num: string;
  icon: React.ComponentType<{ className?: string }>;
  iconTone?: ReportSectionTone;
  title: string;
  description?: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className="print-card border-border/70">
      <CardHeader className={compact ? "pb-3" : "pb-4"}>
        <div className="flex items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONE_CLASS[iconTone]}`}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span>{num}</span>
              <span className="h-px w-4 bg-border" />
              <span>Bölüm</span>
            </div>
            <CardTitle className="mt-0.5 text-base">{title}</CardTitle>
            {description && (
              <CardDescription className="mt-0.5">{description}</CardDescription>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
