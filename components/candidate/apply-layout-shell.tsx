"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import { FlowProgress } from "@/components/candidate/flow-progress";
import { RoleSummary } from "@/components/candidate/role-summary";

export function ApplyLayoutShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const isDynamicScenarioFlow = pathname.startsWith("/apply/scenario/");

  return (
    <div className="app-canvas min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground text-background">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-base">NEDWORK İşeHazır</span>
            <span className="hidden text-xs font-normal text-muted-foreground sm:inline">
              {isDynamicScenarioFlow
                ? "· Teknik başvuru"
                : "· Product Frontend Developer başvurusu"}
            </span>
          </Link>
          <Link
            href="/"
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Çıkış
          </Link>
        </div>
      </header>

      {!isDynamicScenarioFlow && (
        <div className="container py-6">
          <div className="rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5">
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
              <div className="lg:sticky lg:top-6">
                <RoleSummary />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
