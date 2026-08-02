"use client";

import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from "@/lib/utils";

/**
 * Radix Progress. Eski sürüm sadece iki div'di: ekran okuyucuya hiçbir şey
 * söylemiyordu. Radix `role="progressbar"` + `aria-valuenow/max`'ı kendisi
 * basar. NEDA'nın `tone` prop'u KORUNDU (23 çağrı yeri).
 *
 * Dolgu `translateX` ile sürülüyor — `width` animasyonu her karede layout
 * tetikliyordu; AI işleme ekranında bu bar saniyede birkaç kez güncelleniyor.
 */
export interface ProgressProps
  extends Omit<
    React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>,
    "value"
  > {
  value?: number;
  max?: number;
  tone?: "default" | "success" | "warning" | "danger";
}

const TONE: Record<NonNullable<ProgressProps["tone"]>, string> = {
  default: "bg-accent",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
};

export const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(({ value = 0, max = 100, tone = "default", className, ...props }, ref) => {
  const pct = Math.min(100, Math.max(0, (value / (max || 100)) * 100));
  return (
    <ProgressPrimitive.Root
      ref={ref}
      value={pct}
      max={100}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-muted",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={cn(
          "h-full w-full flex-1 transition-transform duration-500 ease-brand",
          TONE[tone]
        )}
        style={{ transform: `translateX(-${100 - pct}%)` }}
      />
    </ProgressPrimitive.Root>
  );
});
Progress.displayName = "Progress";
