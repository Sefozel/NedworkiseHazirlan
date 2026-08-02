import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { NedaLogo } from "@/components/brand/neda-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; href?: string };

/**
 * Firma ve admin panellerinin ortak kabuğu.
 *
 * İki kabuk neredeyse birebir aynıydı (yapışkan başlık, logo + etiket,
 * kırıntı şeridi, container'lı main) ama ayrı ayrı yazılmıştı: admin'de tema
 * düğmesi yoktu, kırıntıdaki aktif adım admin'de kalın DEĞİLDİ, `no-print`
 * yalnız firma tarafında vardı. Tek kaynağa çekildi.
 *
 * `data-density="work"`: bu yüzeyler çalışma tezgahı — pazarlama/aday
 * yüzeylerinin `reading` ritminden ayrılır (tasarım sistemi §4).
 *
 * ⚠ Kırıntı şeridi `no-print`: rapor yazdırılırken kâğıdın tepesinde
 * "Pano > İlanlarım > ..." görünmemeli.
 */
export function AppShell({
  children,
  badge,
  nav,
  breadcrumbs,
  /** Rapor gibi geniş içerikler için container sınırını kaldırır. */
  fullWidth = false,
}: {
  children: ReactNode;
  /** Başlıktaki bağlam etiketi ("Firma paneli", "Admin"). */
  badge?: string;
  nav?: ReactNode;
  breadcrumbs?: Crumb[];
  fullWidth?: boolean;
}) {
  return (
    <div data-density="work" className="app-canvas flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <NedaLogo />
            {badge ? (
              <span className="hidden rounded-md bg-muted px-2 py-0.5 text-b4-medium text-muted-foreground sm:inline">
                {badge}
              </span>
            ) : null}
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {nav}
          </div>
        </div>
      </header>

      {breadcrumbs && breadcrumbs.length > 0 ? (
        <nav
          aria-label="Konum"
          className="no-print border-b border-border bg-card/60"
        >
          <div className="container flex h-10 items-center gap-1.5 overflow-x-auto text-b4 text-muted-foreground">
            {breadcrumbs.map((crumb, index) => {
              const last = index === breadcrumbs.length - 1;
              return (
                <span
                  key={`${crumb.label}-${index}`}
                  className="flex shrink-0 items-center gap-1.5"
                >
                  {crumb.href && !last ? (
                    <Link
                      href={crumb.href}
                      className="transition-colors hover:text-foreground"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className="font-medium text-foreground"
                      aria-current={last ? "page" : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                  {!last && <ChevronRight className="h-3.5 w-3.5" />}
                </span>
              );
            })}
          </div>
        </nav>
      ) : null}

      <main
        className={cn(
          "print-container flex-1 py-8",
          fullWidth ? "px-6" : "container"
        )}
      >
        {children}
      </main>
    </div>
  );
}
