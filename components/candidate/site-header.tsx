import Link from "next/link";
import { NedaLogo } from "@/components/brand/neda-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSessionUser } from "@/lib/auth/session";
import { roleHomePath } from "@/lib/auth/types";
import { nedworkUrl } from "@/lib/site-config";

/**
 * İlan ve başvuru yüzeylerinin sade başlığı.
 *
 * ⚠ Buraya firma menüsü (`MarketingNav`) BİLEREK taşınmadı. Aday Nedwork'ten
 * başvurmaya gelir, gezinmeye değil; "Fiyatlandırma / Çözümler" başlıkları bu
 * ekranda hem alakasız hem de akıştan çıkarıcı olur.
 *
 * Marka kilidi `partner="link"`: aday nereden geldiğini görsün ve dönebilsin.
 */
export async function SiteHeader() {
  const session = await getSessionUser();
  const panelHref = session ? roleHomePath(session.user.role ?? "") : null;
  const partnerHref = nedworkUrl() ?? undefined;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-border bg-card/80 backdrop-blur supports-[backdrop-filter]:bg-card/70">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center" aria-label="NEDA ana sayfa">
          <NedaLogo
            partner={partnerHref ? "link" : "text"}
            partnerHref={partnerHref}
          />
        </Link>

        <nav className="flex items-center gap-1 text-b3">
          <ThemeToggle className="mr-1" />
          <Link
            href="/jobs"
            className="rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Açık ilanlar
          </Link>
          {panelHref ? (
            <>
              <Link
                href={panelHref}
                className="rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Panele git
              </Link>
              <Link
                href="/auth/logout"
                className="rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Çıkış
              </Link>
            </>
          ) : (
            <Link
              href="/auth/login"
              className="rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Giriş yap
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
