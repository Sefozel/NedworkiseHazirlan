"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CompanyNotificationCenter } from "@/components/company/company-notification-center";
import { cn } from "@/lib/utils";

const COMPANY_NAV_ITEMS = [
  { href: "/company", label: "Pano", match: (p: string) => p === "/company" },
  {
    href: "/company/jobs",
    label: "İlanlarım",
    match: (p: string) => p.startsWith("/company/jobs"),
  },
  {
    href: "/company/job-analysis",
    label: "Yeni İlan Analizi",
    match: (p: string) => p === "/company/job-analysis",
  },
  {
    href: "/company/job-analyses",
    label: "İlan Analizleri",
    match: (p: string) =>
      p.startsWith("/company/job-analyses") ||
      p.startsWith("/company/job-analysis/"),
  },
];

const PUBLIC_NAV_ITEMS = [
  { href: "/auth/login", label: "Giriş", match: (p: string) => p === "/auth/login" },
  {
    href: "/auth/register/company",
    label: "Firma kaydı",
    match: (p: string) => p === "/auth/register/company",
  },
  {
    href: "/auth/register/candidate",
    label: "Aday kaydı",
    match: (p: string) => p === "/auth/register/candidate",
  },
];

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Admin", match: (p: string) => p.startsWith("/admin") },
  {
    href: "/admin/neda-regression",
    label: "NEDA Testleri",
    match: (p: string) => p.startsWith("/admin/neda-regression"),
  },
];

export function CompanyNav({ role }: { role?: string }) {
  const pathname = usePathname() ?? "";
  const navItems =
    role === "ADMIN"
      ? ADMIN_NAV_ITEMS
      : role === "COMPANY"
        ? COMPANY_NAV_ITEMS
        : PUBLIC_NAV_ITEMS;
  return (
    <nav className="hidden items-center gap-1 text-sm md:flex">
      {navItems.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium transition-colors",
              active
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
      {role === "COMPANY" ? <CompanyNotificationCenter /> : null}
      {role ? (
        <Link
          href="/auth/logout"
          className="rounded-md px-3 py-1.5 font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          Çıkış
        </Link>
      ) : null}
    </nav>
  );
}
