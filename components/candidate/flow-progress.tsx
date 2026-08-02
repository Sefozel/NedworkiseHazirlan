"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export const FLOW_STEPS = [
  { slug: "profile", label: "Profil" },
  { slug: "skills", label: "Yetenekler" },
  { slug: "scenario", label: "Senaryo" },
  { slug: "follow-up", label: "Sahiplenme" },
  { slug: "about-you", label: "Seni tanıyalım" },
  { slug: "complete", label: "Tamamlama" },
] as const;

// 8 adımlık akışı, adaya 3 anlaşılır faz gibi gösteriyoruz. Böylece "uzun
// bir koşu" yerine "üç kısa bölüm" hissi oluşuyor ve sürtünme azalıyor.
const FLOW_PHASES = [
  {
    label: "Tanışalım",
    hint: "Profil ve yetenekler",
    steps: ["profile", "skills"],
  },
  {
    label: "Teknik senaryo",
    hint: "Senaryo ve sahiplenme",
    steps: ["scenario", "follow-up"],
  },
  {
    label: "Seni tanıyalım",
    hint: "GitHub, motivasyon, çalışma tarzı",
    steps: ["about-you"],
  },
] as const;

function useCurrentStep() {
  const pathname = usePathname() ?? "";
  const idx = FLOW_STEPS.findIndex((s) => pathname.endsWith("/" + s.slug));
  return Math.max(0, idx);
}

export function FlowProgress() {
  const currentIndex = useCurrentStep();
  const total = FLOW_STEPS.length;
  const current = FLOW_STEPS[currentIndex];
  const isComplete = currentIndex >= total - 1;

  // Genel ilerleme yüzdesi (tamamlama adımında %100).
  const pct = isComplete
    ? 100
    : Math.round((currentIndex / (total - 1)) * 100);

  // Adayın bulunduğu fazı ve faz içi konumunu hesapla.
  const currentSlug = current?.slug ?? "profile";
  const activePhaseIndex = isComplete
    ? FLOW_PHASES.length
    : Math.max(
        0,
        FLOW_PHASES.findIndex((phase) =>
          (phase.steps as readonly string[]).includes(currentSlug)
        )
      );
  const activePhase = FLOW_PHASES[activePhaseIndex];

  return (
    <nav aria-label="Başvuru ilerlemesi" className="w-full">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {isComplete
              ? "Son adım"
              : `Bölüm ${activePhaseIndex + 1} / ${FLOW_PHASES.length}`}
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
            {isComplete
              ? "Başvuruyu tamamla"
              : activePhase?.label ?? current?.label ?? ""}
          </p>
          {!isComplete && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {current?.label}
            </p>
          )}
        </div>
        <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
          %{pct} tamam
        </span>
      </div>

      <ol className="mt-3 flex items-stretch gap-2">
        {FLOW_PHASES.map((phase, idx) => {
          const isPhaseDone = idx < activePhaseIndex;
          const isPhaseActive = idx === activePhaseIndex;

          // Aktif fazda, faz içi ilerlemeyi göster (örn. 2 adımlık fazda 1.
          // adımdaysak segment yarı dolu).
          const phaseStart = FLOW_STEPS.findIndex(
            (s) => s.slug === phase.steps[0]
          );
          const stepsBefore = Math.max(0, currentIndex - phaseStart);
          const phaseFill = isPhaseDone
            ? 100
            : isPhaseActive
            ? Math.round((stepsBefore / phase.steps.length) * 100)
            : 0;

          return (
            <li
              key={phase.label}
              className="flex-1"
              aria-current={isPhaseActive ? "step" : undefined}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold transition-colors",
                    isPhaseDone
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : isPhaseActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground"
                  )}
                >
                  {isPhaseDone ? <Check className="h-3 w-3" /> : idx + 1}
                </span>
                <span
                  className={cn(
                    "truncate text-xs font-medium",
                    isPhaseActive
                      ? "text-foreground"
                      : isPhaseDone
                      ? "text-foreground/70"
                      : "text-muted-foreground"
                  )}
                >
                  {phase.label}
                </span>
              </div>
              <div
                className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={phaseFill}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={phase.label}
              >
                <div
                  className={cn(
                    "h-full transition-all duration-300",
                    isPhaseDone ? "bg-emerald-500" : "bg-accent"
                  )}
                  style={{ width: `${phaseFill}%` }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function FlowFooter({
  backHref,
  onNext,
  nextDisabled,
  nextLabel = "Devam",
  hint,
}: {
  backHref?: string;
  onNext?: () => void;
  nextDisabled?: boolean;
  nextLabel?: string;
  hint?: string;
}) {
  return (
    <div className="mt-8 flex flex-col-reverse items-stretch gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
      {/* Yön işaretleri metin okuyla (← →) yazılıydı: ekran okuyucu bunları
          "sol ok" diye okur ve yazı tipine göre hizası kayar. Lucide ikonu
          `aria-hidden` gelir, etiket metni tek başına anlamlı kalır. */}
      {backHref ? (
        <Link
          href={backHref}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md px-3 text-b3-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Geri
        </Link>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-3 sm:justify-end">
        {hint && <span className="text-b4 text-muted-foreground">{hint}</span>}
        {onNext && (
          <button
            onClick={onNext}
            disabled={nextDisabled}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-md px-5 text-b3-medium shadow-sm transition-colors",
              "bg-primary text-primary-foreground hover:bg-primary/90",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              "disabled:cursor-not-allowed disabled:opacity-50"
            )}
          >
            {nextLabel}
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
