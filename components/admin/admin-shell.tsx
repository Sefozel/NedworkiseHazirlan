import Link from "next/link";
import { Sparkles, ChevronRight } from "lucide-react";

export function AdminShell({
  children,
  breadcrumbs,
}: {
  children: React.ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
}) {
  return (
    <div className="app-canvas min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground text-background">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-base">NEDWORK İşeHazır</span>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              Admin
            </span>
          </Link>
          <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <Link href="/admin" className="hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/admin/accounts/companies" className="hover:text-foreground">
              Firmalar
            </Link>
            <Link href="/admin/accounts/candidates" className="hover:text-foreground">
              Adaylar
            </Link>
            <Link href="/admin/jobs" className="hover:text-foreground">
              İlanlar
            </Link>
            <Link href="/admin/applications" className="hover:text-foreground">
              Başvurular
            </Link>
            <Link href="/admin/evaluations" className="hover:text-foreground">
              Değerlendirmeler
            </Link>
            <Link href="/admin/ai/prompts" className="hover:text-foreground">
              AI
            </Link>
            <Link href="/admin/neda-tests" className="hover:text-foreground">
              NEDA Testleri
            </Link>
            <Link href="/auth/logout" className="hover:text-foreground">
              Çıkış
            </Link>
          </nav>
        </div>
      </header>

      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className="border-b border-border bg-card">
          <div className="container flex h-10 items-center gap-1.5 text-xs text-muted-foreground">
            {breadcrumbs.map((b, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {b.href ? (
                  <Link href={b.href} className="hover:text-foreground">
                    {b.label}
                  </Link>
                ) : (
                  <span className="text-foreground">{b.label}</span>
                )}
                {i < breadcrumbs.length - 1 && (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      <main className="container py-8">{children}</main>
    </div>
  );
}
