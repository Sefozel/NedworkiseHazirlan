"use client";

import * as React from "react";
import { Sparkles, X } from "lucide-react";
import { ConfidenceBadge, SegmentBadge } from "@/components/admin/segment-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { miniVerificationPolicy } from "@/lib/mini-verification";
import { fullNedaShortNote } from "@/lib/neda-short-note";
import type { CandidateApplication } from "@/types";

export function NedaShortNoteDialog({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const [open, setOpen] = React.useState(false);
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const note = fullNedaShortNote(candidate);
  const signals = buildSignalChips(candidate);
  const verificationPoint = buildVerificationPoint(candidate);

  React.useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-sky-200 dark:border-sky-900/50 bg-sky-50 dark:bg-sky-950/40 px-2 text-xs font-medium text-sky-800 dark:text-sky-300 shadow-sm transition-colors hover:border-sky-300 hover:bg-sky-100 dark:bg-sky-900/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2"
        onClick={() => setOpen(true)}
        aria-label={`${candidate.fullName} için NEDA kısa yorum detayını aç`}
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        NEDA
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/40 p-3 sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (!dialogRef.current?.contains(event.target as Node)) {
              setOpen(false);
            }
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="flex max-h-[82vh] w-full max-w-[720px] flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xl"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="shrink-0 border-b border-border px-5 py-4 sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="break-words text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {candidate.fullName}
                  </p>
                  <h2
                    id={titleId}
                    className="text-lg font-semibold tracking-tight text-foreground sm:text-xl"
                  >
                    NEDA&apos;nın Kısa Yorumu
                  </h2>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 shrink-0 p-0"
                  onClick={() => setOpen(false)}
                  aria-label="Kapat"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <SegmentBadge segment={candidate.evaluation.segment} size="sm" />
                <Badge variant="outline" className="gap-1.5">
                  Uyum:{" "}
                  <span className="font-semibold tabular-nums">
                    {candidate.evaluation.overallFit}/100
                  </span>
                </Badge>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">
                    Değerlendirme Güveni
                  </span>
                  <ConfidenceBadge
                    confidence={candidate.evaluation.evidenceConfidence}
                    size="sm"
                  />
                </div>
              </div>

              <div className="space-y-5">
                <section className="rounded-md border border-border bg-muted/30 p-4">
                  <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
                    {note}
                  </p>
                </section>

                {signals.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Öne çıkan sinyaller
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {signals.map((signal) => (
                        <span
                          key={signal}
                          className="max-w-full rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium leading-4 text-foreground/80"
                        >
                          <span className="break-words">{signal}</span>
                        </span>
                      ))}
                    </div>
                  </section>
                )}

                {verificationPoint && (
                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Doğrulanacak nokta
                    </h3>
                    <p className="break-words rounded-md border border-border bg-card p-3 text-sm leading-6 text-muted-foreground">
                      {verificationPoint}
                    </p>
                  </section>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function buildSignalChips(candidate: CandidateApplication) {
  const evaluation = candidate.evaluation;
  const signals = [
    ...evaluation.strengths.slice(0, 2),
    ...candidate.selectedSkills.slice(0, 4).map((skill) => `${skill} test edildi`),
    ...candidate.supportingSkills
      .slice(0, 2)
      .map((skill) => `${skill} destekleyici profil sinyali`),
  ];

  return unique(signals).slice(0, 6);
}

function buildVerificationPoint(candidate: CandidateApplication) {
  const evaluation = candidate.evaluation;
  const policy = miniVerificationPolicy(candidate);
  if (policy.verificationRecommended) return policy.reason;

  const point =
    firstSentence(evaluation.miniVerificationReason) ||
    firstSentence(evaluation.risks[0] ?? "") ||
    firstSentence(evaluation.interviewQuestions[0] ?? "");

  return point
    .replace(/ownership/gi, "çözümü sahiplenme")
    .replace(/kanıt/gi, "sinyal");
}

function firstSentence(value: string) {
  const trimmed = value.trim();
  const match = trimmed.match(/^(.+?[.!?])(\s|$)/);
  return match?.[1] ?? trimmed;
}

function unique(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}
