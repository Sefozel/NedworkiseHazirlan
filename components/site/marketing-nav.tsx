"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { NedaLogo } from "@/components/brand/neda-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { PRIMARY_NAV } from "@/components/site/nav-links";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

/**
 * Firma yüzü navigasyonu.
 *
 * Oturum bilgisi PROP olarak gelir (`MarketingHeader` sunucuda çözer) — burada
 * fetch etmiyoruz, aksi halde her sayfada bir istemci isteği daha açılırdı.
 *
 * Kaydırınca kabuk katılaşır: sayfanın en üstünde şeffaf ve sınırsız durur
 * (hero ile aynı yüzey), aşağı inince zemin + alt sınır kazanır. Böylece hero
 * tam yükseklikte okunur, içerik başladığında başlık ondan ayrışır.
 */
export function MarketingNav({
  panelHref,
  isAuthed,
}: {
  panelHref: string | null;
  isAuthed: boolean;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Rota değişince çekmece açık kalmasın (mobilde link tıklaması sayfayı
  // değiştirir ama Sheet kendi state'ini bilmez).
  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-colors duration-300 ease-brand",
        scrolled
          ? "border-b border-border bg-card/80 backdrop-blur"
          : "border-b border-transparent bg-transparent"
      )}
    >
      <div className="container flex h-16 items-center gap-6">
        <Link href="/" className="flex items-center" aria-label="NEDA ana sayfa">
          <NedaLogo partner="text" />
        </Link>

        <nav className="hidden flex-1 items-center gap-1 lg:flex">
          {PRIMARY_NAV.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "relative rounded-md px-3 py-2 text-b3-medium transition-colors",
                isActive(link.href)
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {link.label}
              {/* Aktif göstergesi alt çizgi: renk tek başına yeterli sinyal
                  değil (renk körlüğü), konum ikinci kanalı veriyor. */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-primary transition-transform duration-300 ease-brand",
                  isActive(link.href) ? "scale-x-100" : "scale-x-0"
                )}
              />
            </Link>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <ThemeToggle className="mr-1" />
          {isAuthed && panelHref ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href={panelHref}>Panele git</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/auth/logout">Çıkış</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/auth/login">Giriş yap</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/iletisim">Demo talep et</Link>
              </Button>
            </>
          )}
        </div>

        <div className="ml-auto flex items-center gap-1 lg:hidden">
          <ThemeToggle />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Menüyü aç">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="gap-6">
              <SheetTitle className="sr-only">Menü</SheetTitle>
              <NedaLogo partner="text" />
              <nav className="flex flex-col gap-1">
                {PRIMARY_NAV.map((link) => (
                  <SheetClose asChild key={link.href}>
                    <Link
                      href={link.href}
                      className={cn(
                        "rounded-md px-3 py-3 text-b2-medium transition-colors",
                        isActive(link.href)
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {link.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
              <div className="mt-auto flex flex-col gap-2">
                {isAuthed && panelHref ? (
                  <>
                    <Button asChild>
                      <Link href={panelHref}>Panele git</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link href="/auth/logout">Çıkış</Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild>
                      <Link href="/iletisim">Demo talep et</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link href="/auth/login">Giriş yap</Link>
                    </Button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
