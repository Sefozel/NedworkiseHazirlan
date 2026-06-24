import type { EvaluationSegment } from "@/types";
import {
  SEGMENT_COLOR,
  SEGMENT_LABEL,
  SEGMENT_ORDER,
} from "@/lib/segments";

/**
 * Segment dağılım barı — şirket panelinde dört segment için.
 * Üst tarafta yatay bar, altta dört etiketli özet kartı.
 */
export function SegmentBar({
  distribution,
  total,
}: {
  distribution: Record<EvaluationSegment, number>;
  total: number;
}) {
  return (
    <div className="space-y-4">
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label="Segment dağılımı"
      >
        {SEGMENT_ORDER.map((s) => {
          const pct = total ? (distribution[s] / total) * 100 : 0;
          if (pct === 0) return null;
          return (
            <div
              key={s}
              className={SEGMENT_COLOR[s]}
              style={{ width: `${pct}%` }}
              title={`Segment ${s}: ${distribution[s]}`}
            />
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SEGMENT_ORDER.map((s) => {
          const count = distribution[s];
          const pct = total ? Math.round((count / total) * 100) : 0;
          return (
            <div
              key={s}
              className="rounded-md border border-border/70 bg-card p-3"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${SEGMENT_COLOR[s]}`}
                />
                <span className="text-xs font-semibold tracking-wide">
                  Segment {s}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-tight text-muted-foreground">
                {SEGMENT_LABEL[s]}
              </p>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-xl font-semibold tabular-nums">
                  {count}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  %{pct}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
