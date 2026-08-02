import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

/**
 * Pazarlama sayfalarının ortak başlığı. Tek yerde durmasının sebebi ritim:
 * altı ayrı sayfada elle yazılan başlık blokları birkaç düzenlemede birbirinden
 * ayrışıyor (farklı üst boşluk, farklı ölçek) ve site tek ürün gibi durmuyor.
 *
 * Başlığın arkasındaki ışıma hero'daki ile aynı reçete — sayfalar arasında
 * geçerken zemin değişmiş gibi olmaz.
 */
export function PageHero({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  /** CTA'lar veya ek rozetler. */
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-border">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-32 -z-10 h-80 bg-[radial-gradient(560px_240px_at_50%_0%,hsl(var(--primary)/0.12),transparent_70%)]"
      />
      <div className="container py-14 sm:py-20">
        {eyebrow ? (
          <Badge
            variant="outline"
            shape="pill"
            className="mb-5 motion-safe:animate-fade-in-up"
          >
            {eyebrow}
          </Badge>
        ) : null}
        <h1
          style={{ animationDelay: "60ms" }}
          className="max-w-3xl text-balance font-display text-h3 tracking-tight text-foreground motion-safe:animate-fade-in-up sm:text-h2"
        >
          {title}
        </h1>
        {description ? (
          <p
            style={{ animationDelay: "140ms" }}
            className="mt-5 max-w-2xl text-b1 text-muted-foreground motion-safe:animate-fade-in-up"
          >
            {description}
          </p>
        ) : null}
        {children ? (
          <div
            style={{ animationDelay: "220ms" }}
            className="mt-8 flex flex-wrap items-center gap-3 motion-safe:animate-fade-in-up"
          >
            {children}
          </div>
        ) : null}
      </div>
    </section>
  );
}
