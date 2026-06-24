import { cn } from "@/lib/utils";

/**
 * Yetenek çipi. İki anlam:
 *  - "tested"     → bu modülde doğrudan test edilen ana beceri (nötr/koyu)
 *  - "supporting" → aday beyanı / profil bağlamı (mavi, daha hafif)
 */
export function SkillChip({
  children,
  tone = "tested",
  title,
  className,
}: {
  children: React.ReactNode;
  tone?: "tested" | "supporting";
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-tight",
        tone === "supporting"
          ? "border-sky-200/70 dark:border-sky-900/50 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300"
          : "border-border bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300",
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * Çip listesi + opsiyonel başlık. Boşsa "Belirtilmedi" gösterir.
 */
export function SkillChipList({
  items,
  tone = "tested",
  label,
  emptyText = "Belirtilmedi",
  className,
}: {
  items: string[];
  tone?: "tested" | "supporting";
  label?: string;
  emptyText?: string;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {items.length > 0 ? (
          items.map((item) => (
            <SkillChip key={item} tone={tone} title={item}>
              {item}
            </SkillChip>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">{emptyText}</span>
        )}
      </div>
    </div>
  );
}
