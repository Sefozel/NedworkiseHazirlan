"use client";

import * as React from "react";
import { AiProcessingPanel } from "@/components/ai/ai-processing-panel";
import type {
  AiProcessingContext,
  AiProcessingScope,
  AiProcessingStep,
} from "@/components/ai/ai-processing-steps";
import { cn } from "@/lib/utils";

export type NedaAiProcessingStep = AiProcessingStep;

export type NedaAiProcessingOverlayProps = {
  active: boolean;
  scope: AiProcessingScope;
  title?: string;
  subtitle?: string;
  context?: AiProcessingContext;
  steps?: NedaAiProcessingStep[];
  variant?: "page-center" | "section-center" | "compact";
  className?: string;
};

export function NedaAiProcessingOverlay({
  active,
  scope,
  title,
  subtitle,
  context,
  steps,
  variant = "page-center",
  className,
}: NedaAiProcessingOverlayProps) {
  const [startedAt, setStartedAt] = React.useState(() => Date.now());

  React.useEffect(() => {
    if (!active) return;
    setStartedAt(Date.now());
  }, [active]);

  if (!active) return null;

  return (
    <div
      className={cn(
        "z-40 flex items-center justify-center p-4",
        variant === "page-center" &&
          // Palet renklerinde opaklık YALNIZ theme.opacity ölçeğinden alınır
          // (token renklerinin aksine). `/22` ölçek dışıydı → CSS üretilmiyordu,
          // yani overlay'in karartma zemini hiç basılmıyordu.
          "fixed inset-0 bg-overlay/25 backdrop-blur-[2px]",
        variant === "section-center" &&
          "absolute inset-0 min-h-[360px] bg-background/70 backdrop-blur-[1px]",
        variant === "compact" &&
          "absolute inset-0 min-h-[280px] bg-background/65 backdrop-blur-[1px]",
        className
      )}
      aria-busy="true"
      data-neda-ai-processing-overlay={scope}
    >
      <div className={cn("w-full", variant === "compact" ? "max-w-xl" : "max-w-3xl")}>
        <AiProcessingPanel
          scope={scope}
          isActive={active}
          title={title}
          subtitle={subtitle}
          context={context}
          steps={steps}
          startedAt={startedAt}
          compact={variant === "compact"}
          showAdminMetadata={false}
          className="shadow-2xl shadow-sky-950/20"
        />
      </div>
    </div>
  );
}
