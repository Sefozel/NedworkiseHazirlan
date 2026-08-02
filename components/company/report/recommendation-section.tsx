import { CheckCircle2 } from "lucide-react";
import { ReportSection } from "@/components/company/report/report-section";
import type { Evaluation } from "@/types";

/** Bölüm 01 — "Neden önerildi?" Özet + güçlü yan kanıtları. */
export function RecommendationSection({
  evaluation,
}: {
  evaluation: Evaluation;
}) {
  return (
    <ReportSection
      num="04"
      icon={CheckCircle2}
      iconTone="success"
      title="Neden önerildi?"
      description="Adayın bu role uygunluğunu destekleyen gözlemler."
    >
      <p className="text-sm leading-relaxed text-foreground/90">
        {evaluation.summary}
      </p>
      <ul className="mt-4 space-y-2">
        {evaluation.strengths.map((s, i) => (
          <li
            key={i}
            className="flex items-start gap-2.5 rounded-md border border-emerald-100 bg-emerald-50/60 p-3 text-sm text-foreground dark:border-emerald-900/50 dark:bg-emerald-950/40"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </ReportSection>
  );
}
