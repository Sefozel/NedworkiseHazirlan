import Link from "next/link";
import { Sparkles, ChevronRight } from "lucide-react";
import { CompanyNav } from "@/components/company/company-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSessionUser } from "@/lib/auth/session";

export async function CompanyShell({
  children,
  breadcrumbs,
}: {
  children: React.ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
}) {
  const session = await getSessionUser();
  return (
    <div className="app-canvas min-h-screen">
      <header className="no-print sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-background shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-base">NEDWORK İşeHazır</span>
            <span className="hidden rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground sm:inline">
              Firma paneli
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <CompanyNav role={session?.user.role} />
          </div>
        </div>
      </header>

      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className="no-print border-b border-border bg-card/60">
          <div className="container flex h-10 items-center gap-1.5 text-xs text-muted-foreground">
            {breadcrumbs.map((b, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {b.href ? (
                  <Link href={b.href} className="hover:text-foreground">
                    {b.label}
                  </Link>
                ) : (
                  <span className="font-medium text-foreground">{b.label}</span>
                )}
                {i < breadcrumbs.length - 1 && (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      <main className="container py-8 print-container">{children}</main>
    </div>
  );
}
