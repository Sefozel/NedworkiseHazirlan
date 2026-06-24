import { cn } from "@/lib/utils";
import type { EvaluationSegment, EvidenceConfidence } from "@/types";
import {
  CONFIDENCE_DOT,
  CONFIDENCE_LABEL,
  CONFIDENCE_RING,
  SEGMENT_LABEL,
  SEGMENT_RING,
} from "@/lib/segments";

type Size = "sm" | "md";

/**
 * Segment rozetleri tek bir kaynaktan beslenir.
 * Varsayılan görünüm: "A — Hemen görüşülmeli"
 * compact=true → sadece harf (tablolarda dar kolonlar için).
 */
export function SegmentBadge({
  segment,
  compact = false,
  size = "md",
  className,
}: {
  segment: EvaluationSegment;
  compact?: boolean;
  size?: Size;
  className?: string;
}) {
  const label = SEGMENT_LABEL[segment];
  const ring = SEGMENT_RING[segment];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium ring-1 ring-inset",
        ring,
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        className
      )}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full bg-card/70 font-semibold",
          size === "sm" ? "h-4 w-4 text-[10px]" : "h-5 w-5 text-[11px]"
        )}
      >
        {segment}
      </span>
      {!compact && <span className="leading-none">{label}</span>}
    </span>
  );
}

export function ConfidenceBadge({
  confidence,
  size = "md",
  className,
}: {
  confidence: EvidenceConfidence;
  size?: Size;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-medium ring-1 ring-inset",
        CONFIDENCE_RING[confidence],
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", CONFIDENCE_DOT[confidence])} />
      {CONFIDENCE_LABEL[confidence]}
    </span>
  );
}
