"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { isGroup, type PanelItem } from "@/components/site/panel-nav-config";
import { cn } from "@/lib/utils";

/**
 * Firma ve admin panellerinin ortak navigasyonu.
 *
 * İki gerçek kırığı kapatıyor:
 *  1. **Mobilde menü hiç yoktu.** Eski `CompanyNav` `hidden md:flex` idi —
 *     telefondan giren firma kullanıcısının panelde HİÇBİR gezinme bağlantısı
 *     görünmüyordu. Artık `md` altında çekmece açılıyor.
 *  2. **Admin'in 11 düz linki** 1440'ın altındaki her ekranda iki satıra
 *     sarıyordu. Gruplandı (`panel-nav-config.ts`).
 *
 * Aktif durum iki kanalla veriliyor (renk + zemin); renk tek başına yeterli
 * sinyal değil.
 */
export function PanelNav({
  items,
  /** Bildirim merkezi gibi kabuk-özel eklentiler. */
  extras,
  showLogout = true,
}: {
  items: PanelItem[];
  extras?: ReactNode;
  showLogout?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const groupActive = (item: PanelItem) =>
    isGroup(item)
      ? item.links.some((l) => isActive(l.href, l.exact))
      : isActive(item.href, item.exact);

  const linkClass = (active: boolean) =>
    cn(
      "rounded-md px-3 py-1.5 text-b3-medium transition-colors",
      active
        ? "bg-muted text-foreground"
        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
    );

  return (
    <>
      <nav className="hidden items-center gap-1 md:flex">
        {items.map((item) =>
          isGroup(item) ? (
            <DropdownMenu key={item.label}>
              <DropdownMenuTrigger
                className={cn(
                  linkClass(groupActive(item)),
                  // Ok işaretinin dönüşü TETİKLEYİCİDEN sürülüyor: `data-state`
                  // özniteliği trigger'ın üzerinde, ikonun değil.
                  "inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-muted [&[data-state=open]>svg]:rotate-180"
                )}
              >
                {item.label}
                <ChevronDown className="h-3.5 w-3.5 transition-transform duration-300 ease-brand" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {item.links.map((link) => (
                  <DropdownMenuItem key={link.href} asChild>
                    <Link
                      href={link.href}
                      className={
                        isActive(link.href, link.exact)
                          ? "text-foreground"
                          : undefined
                      }
                    >
                      {link.label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href, item.exact) ? "page" : undefined}
              className={linkClass(isActive(item.href, item.exact))}
            >
              {item.label}
            </Link>
          )
        )}

        {extras}

        {showLogout ? (
          <Link href="/auth/logout" className={linkClass(false)}>
            Çıkış
          </Link>
        ) : null}
      </nav>

      {/* Mobil */}
      <div className="flex items-center gap-1 md:hidden">
        {extras}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Menüyü aç">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="gap-5 overflow-y-auto">
            <SheetTitle className="sr-only">Panel menüsü</SheetTitle>
            <nav className="flex flex-col gap-1">
              {items.map((item) =>
                isGroup(item) ? (
                  <div key={item.label} className="mt-3 first:mt-0">
                    <p className="px-3 pb-1 text-b4-semibold uppercase tracking-wide text-muted-foreground">
                      {item.label}
                    </p>
                    {item.links.map((link) => (
                      <SheetClose asChild key={link.href}>
                        <Link
                          href={link.href}
                          className={cn(
                            "block rounded-md px-3 py-2.5 text-b3-medium transition-colors",
                            isActive(link.href, link.exact)
                              ? "bg-muted text-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          {link.label}
                        </Link>
                      </SheetClose>
                    ))}
                  </div>
                ) : (
                  <SheetClose asChild key={item.href}>
                    <Link
                      href={item.href}
                      className={cn(
                        "rounded-md px-3 py-2.5 text-b2-medium transition-colors",
                        isActive(item.href, item.exact)
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {item.label}
                    </Link>
                  </SheetClose>
                )
              )}
            </nav>

            {showLogout ? (
              <Button asChild variant="outline" className="mt-auto">
                <Link href="/auth/logout">Çıkış</Link>
              </Button>
            ) : null}
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
