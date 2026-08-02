"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NedaLogo } from "@/components/brand/neda-logo";
import { FlowProgress } from "@/components/candidate/flow-progress";
import { RoleSummary } from "@/components/candidate/role-summary";
import { ThemeToggle } from "@/components/theme-toggle";
import { nedworkUrl } from "@/lib/site-config";

/**
 * Aday başvuru akışının kabuğu — bu ekran projenin çıkış noktasıydı: aday
 * Nedwork'te "Başvur"a basınca buraya düşüyor ve o ana kadar hiçbir marka
 * işareti yoktu.
 *
 * `data-density="reading"`: aday yüzeyi okuma ritmini korur, panel yoğunluğuna
 * geçmez (tasarım sistemi §4). Adayın gördüğü her yüzey için geçerli kural.
 *
 * Marka kilidi burada `partner="link"` — adayın nereden geldiğini görmesi ve
 * geri dönebilmesi için. Adres env'den; tanımlı değilse düz metne düşer.
 */
export function ApplyLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const isDynamicScenarioFlow = pathname.startsWith("/apply/scenario/");
  const partnerHref = nedworkUrl() ?? undefined;

  return (
    <div data-density="reading" className="app-canvas min-h-screen">
      <header className="no-print sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
        <div className="container flex h-16 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/" className="flex items-center">
              <NedaLogo
                partner={partnerHref ? "link" : "text"}
                partnerHref={partnerHref}
              />
            </Link>
            <span className="hidden truncate text-b4 text-muted-foreground md:inline">
              {isDynamicScenarioFlow
                ? "· Teknik başvuru"
                : "· Product Frontend Developer başvurusu"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {/* Etiket bilerek "Çıkış" değil: burası oturumu kapatmıyor, akıştan
                çıkarıyor. "Çıkış" adaya oturumunun sonlandığını düşündürüyordu. */}
            <Link
              href="/"
              className="rounded-md px-2.5 py-1.5 text-b4 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Akıştan ayrıl
            </Link>
          </div>
        </div>
      </header>

      {!isDynamicScenarioFlow && (
        <div className="container py-6">
          <div className="rounded-card border border-border bg-card p-4 shadow-card sm:p-5">
            <FlowProgress />
          </div>
        </div>
      )}

      <main className="container py-6 pb-16">
        {isDynamicScenarioFlow ? (
          children
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <div className="min-w-0">{children}</div>
            <div className="order-first lg:order-last">
              <div className="lg:sticky lg:top-24">
                <RoleSummary />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
