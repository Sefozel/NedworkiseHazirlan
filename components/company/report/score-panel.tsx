/**
 * Rapor başlığındaki üç-hücreli skor paneli.
 * Tek tile / tüm panel olarak iki düzeyde dışa açılır.
 */

export type ScorePanelTone = "default" | "accent";

export function ScorePanelTile({
  label,
  value,
  suffix,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  suffix?: string;
  hint?: string;
  tone?: ScorePanelTone;
}) {
  const accent = tone === "accent";
  return (
    <div
      className={
        "rounded-md border p-3 " +
        (accent
          ? "border-foreground/15 bg-foreground text-white"
          : "border-border bg-white")
      }
    >
      <p
        className={
          "text-[10px] font-medium uppercase tracking-wider " +
          (accent ? "text-white/70" : "text-muted-foreground")
        }
      >
        {label}
      </p>
      <div className="mt-1 flex items-baseline gap-0.5">
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {suffix && (
          <span
            className={
              "text-xs " + (accent ? "text-white/60" : "text-muted-foreground")
            }
          >
            {suffix}
          </span>
        )}
      </div>
      {hint && (
        <p
          className={
            "mt-0.5 truncate text-[10px] " +
            (accent ? "text-white/70" : "text-muted-foreground")
          }
        >
          {hint}
        </p>
      )}
    </div>
  );
}
