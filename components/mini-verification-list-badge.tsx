"use client";

import * as React from "react";
import { Info } from "lucide-react";
import {
  miniVerificationListSignal,
  miniVerificationTooltipLines,
} from "@/lib/mini-verification";
import type { CandidateApplication } from "@/types";

const TONE_CLASS = {
  danger: "border-transparent bg-rose-100 dark:bg-rose-900/30 text-rose-800 dark:text-rose-300",
  warning: "border-transparent bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300",
  info: "border-transparent bg-sky-100 dark:bg-sky-900/30 text-sky-800 dark:text-sky-300",
  muted: "border-transparent bg-muted text-muted-foreground",
} as const;

export function MiniVerificationListBadge({
  candidate,
  rank,
}: {
  candidate: CandidateApplication;
  rank?: number;
}) {
  const signal = miniVerificationListSignal(candidate, rank);
  const tooltipLines = miniVerificationTooltipLines(candidate, rank);
  const [open, setOpen] = React.useState(false);
  const [pinned, setPinned] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const popoverId = React.useId();

  React.useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setPinned(false);
      }
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [open]);

  const togglePinned = () => {
    const next = !pinned;
    setPinned(next);
    setOpen(next);
  };

  return (
    <div
      ref={rootRef}
      className="relative inline-flex max-w-full items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
    >
      <button
        type="button"
        className="inline-flex max-w-full items-center gap-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={`Mini doğrulama: ${signal.label}`}
        onClick={togglePinned}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (!pinned) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            setPinned(false);
          }
        }}
      >
        <span
          className={`inline-flex min-w-0 items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-5 transition-colors whitespace-nowrap ${
            TONE_CLASS[signal.tone]
          }`}
        >
          {signal.label}
        </span>
        <Info className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      {open && (
        <div
          id={popoverId}
          role="tooltip"
          className="absolute left-0 top-full z-30 mt-2 w-64 rounded-md border border-border bg-card p-3 text-xs normal-case leading-relaxed tracking-normal text-foreground shadow-lg"
        >
        <div className="space-y-1.5">
          {tooltipLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        </div>
      )}
    </div>
  );
}
