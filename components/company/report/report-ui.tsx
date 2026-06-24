/**
 * Aday raporu — paylaşılan yaprak (leaf) UI bileşenleri.
 *
 * Birden fazla rapor bölümünün kullandığı küçük, bağımsız sunum bileşenleri.
 * Yalnızca leaf metin yardımcılarına ve ui kitine bağlıdır; başka rapor
 * modülüne bağlı değildir (tek yönlü bağımlılık → döngü yok).
 */
import { Badge } from "@/components/ui/badge";
import {
  compactPublicText,
  publicCopy,
} from "@/components/company/report/report-text";

export function QuestionSignalBadges({ values }: { values: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.slice(0, 2).map((value) => (
        <Badge key={value} variant="outline" shape="pill">
          {value}
        </Badge>
      ))}
    </div>
  );
}

export function SimpleList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-md border border-border bg-card p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <ul className="mt-2 space-y-1.5 text-sm text-foreground/80">
        {items.length ? (
          items.map((item) => <li key={item}>- {compactPublicText(item, 120)}</li>)
        ) : (
          <li>Bu alanda ayrı bir madde bulunmuyor.</li>
        )}
      </ul>
    </div>
  );
}

export function DetailText({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        {publicCopy(body)}
      </p>
    </div>
  );
}

export function CompactFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-foreground">{publicCopy(value)}</p>
    </div>
  );
}
