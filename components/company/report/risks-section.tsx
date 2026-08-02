import { AlertTriangle } from "lucide-react";
import { ReportSection } from "@/components/company/report/report-section";
import type { Evaluation } from "@/types";

/** Bölüm 05 — "Riskler". Mülakatta dikkat edilmesi gereken kanıt zayıflıkları. */
export function RisksSection({ evaluation }: { evaluation: Evaluation }) {
  return (
    <ReportSection
      num="05"
      icon={AlertTriangle}
      iconTone="warning"
      title="Riskler"
      description="Mülakatta dikkat edilmesi gereken kanıt zayıflıkları."
    >
      <ul className="space-y-2">
        {evaluation.risks.map((s, i) => (
          <li
            key={i}
            className="flex items-start gap-2.5 rounded-md border border-amber-100 bg-amber-50/50 p-3 text-sm text-foreground dark:border-amber-900/50 dark:bg-amber-950/40"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </ReportSection>
  );
}
