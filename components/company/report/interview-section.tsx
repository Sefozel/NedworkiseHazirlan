import { HelpCircle } from "lucide-react";
import { ReportSection } from "@/components/company/report/report-section";
import type { Evaluation } from "@/types";

/** Bölüm 06 — "Mülakatta doğrulanacak noktalar". */
export function InterviewSection({
  evaluation,
}: {
  evaluation: Evaluation;
}) {
  return (
    <ReportSection
      num="06"
      icon={HelpCircle}
      iconTone="info"
      title="Mülakatta doğrulanacak noktalar"
      description="Görüşmede derinleştirilecek ana kanıt başlıkları."
    >
      <ol className="space-y-2">
        {evaluation.interviewQuestions.map((q, i) => (
          <li
            key={i}
            className="flex items-start gap-3 rounded-md border border-border bg-muted/30 p-3 text-sm"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-white">
              {i + 1}
            </span>
            <span className="leading-relaxed">{q}</span>
          </li>
        ))}
      </ol>
    </ReportSection>
  );
}
