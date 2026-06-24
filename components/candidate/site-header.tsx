import Link from "next/link";
import { Sparkles } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { roleHomePath } from "@/lib/auth/types";

export async function SiteHeader() {
  const session = await getSessionUser();
  const panelHref = session ? roleHomePath(session.user.role ?? "") : null;

  return (
    <header className="border-b border-border bg-card/70 backdrop-blur">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground text-background">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-base">NEDWORK İşeHazır</span>
          <span className="hidden text-xs font-normal text-muted-foreground sm:inline">
            · NEDA destekli platform
          </span>
        </Link>
        <nav className="flex items-center gap-5 text-sm text-muted-foreground">
          <Link href="/jobs" className="hover:text-foreground">
            Açık ilanlar
          </Link>
          {panelHref ? (
            <>
              <Link href={panelHref} className="hover:text-foreground">
                Panele git
              </Link>
              <Link href="/auth/logout" className="hover:text-foreground">
                Çıkış
              </Link>
            </>
          ) : (
            <Link href="/auth/login" className="hover:text-foreground">
              Giriş yap
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
