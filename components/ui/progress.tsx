import * as React from "react";
import { cn } from "@/lib/utils";

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number;
  max?: number;
  tone?: "default" | "success" | "warning" | "danger";
}

export function Progress({
  value = 0,
  max = 100,
  tone = "default",
  className,
  ...props
}: ProgressProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const toneClass =
    tone === "success"
      ? "bg-emerald-50 dark:bg-emerald-950/400"
      : tone === "warning"
      ? "bg-amber-50 dark:bg-amber-950/400"
      : tone === "danger"
      ? "bg-rose-50 dark:bg-rose-950/400"
      : "bg-accent";
  return (
    <div
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-muted",
        className
      )}
      {...props}
    >
      <div
        className={cn("h-full transition-all", toneClass)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
