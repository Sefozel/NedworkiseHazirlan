import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Standart sayfa başlığı: eyebrow (küçük etiket) + başlık + açıklama + aksiyonlar.
 * Tüm üst-seviye sayfalarda aynı ritmi verir.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end",
        className
      )}
    >
      <div className="min-w-0 space-y-2">
        {eyebrow && <div>{eyebrow}</div>}
        {/* Panel başlığı `h5` (24px): pazarlama yüzeyindeki `h3`/`h2` burada
            fazla iri durur — çalışma tezgahında başlık içeriğe yer bırakmalı
            (tasarım sistemi §4, `work` yoğunluğu). */}
        <h1 className="font-display text-h5 tracking-tight text-foreground">
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-b3 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
