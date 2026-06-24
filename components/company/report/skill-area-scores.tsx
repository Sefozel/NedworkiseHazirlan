import { BarChart3 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { ReportSection } from "@/components/company/report/report-section";
import { SKILL_AREAS } from "@/data/mock/skill-areas";
import { skillAreaScoreValue, scoreToTextClass, scoreToTone } from "@/lib/report";
import type { CandidateApplication, Evaluation } from "@/types";

/** 8 yetenek alanı için Progress barlı skor kartı. */
export function SkillAreaScoresCard({
  candidate,
  evaluation,
}: {
  candidate?: CandidateApplication;
  evaluation: Evaluation;
}) {
  const isDynamic = candidate?.applicationSource === "READY_SCENARIO_PACKAGE";
  const isSeniorReview =
    candidate?.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  const rows = isSeniorReview
    ? seniorReviewRows(evaluation)
    : SKILL_AREAS.map((area) => ({
        id: area.key,
        label: area.label,
        detail: evaluation.skillAreaScores[area.key],
      }));
  return (
    <ReportSection
      num="08"
      icon={BarChart3}
      title={
        isSeniorReview ? "Senior review alanları" : "Yetenek alanı skorları"
      }
      description={
        isSeniorReview
          ? "Senior Teknik Liderlik Simülasyonu problem framing, teknik teşhis, production readiness ve feedback kalitesi üzerinden okunur."
          : isDynamic
          ? "Senaryo paketinin ölçtüğü alanlar skorlanır; kapsam dışı alanlar Ölçülmedi olarak gösterilir."
          : "8 alanda kanıta dayalı skor (0–100)."
      }
    >
      <div className="space-y-4">
        {rows.map((area) => {
          const detail = area.detail;
          const v = skillAreaScoreValue(detail);
          const confidence =
            typeof detail === "number" ? undefined : detail.confidence;
          const evidenceNote =
            typeof detail === "number" ? undefined : detail.evidenceNote;
          const notMeasured =
            isDynamic && Boolean(evidenceNote?.startsWith("Ölçülmedi:"));
          return (
            <div key={area.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{area.label}</span>
                <div className="flex items-center gap-2">
                  {notMeasured ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Ölçülmedi
                    </span>
                  ) : confidence && (
                    <span className="text-[10px] font-medium text-muted-foreground">
                      {confidence}
                    </span>
                  )}
                  {!notMeasured && (
                    <span className={`tabular-nums ${scoreToTextClass(v)}`}>
                      {v}/100
                    </span>
                  )}
                </div>
              </div>
              {!notMeasured && <Progress value={v} tone={scoreToTone(v)} />}
              {evidenceNote && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {notMeasured
                    ? evidenceNote.replace(/^Ölçülmedi:\s*/, "")
                    : evidenceNote}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </ReportSection>
  );
}

function seniorReviewRows(evaluation: Evaluation) {
  return [
    {
      id: "senior-problem-framing",
      label: "Problem framing",
      detail: evaluation.skillAreaScores.state_interaction,
    },
    {
      id: "senior-technical-diagnosis",
      label: "Teknik teşhis",
      detail: evaluation.skillAreaScores.api_data_flow,
    },
    {
      id: "senior-architecture-tradeoff",
      label: "Mimari karar / trade-off",
      detail: evaluation.skillAreaScores.code_quality,
    },
    {
      id: "senior-production-readiness",
      label: "Production readiness / reliability",
      detail: evaluation.skillAreaScores.error_debugging,
    },
    {
      id: "senior-review-feedback",
      label: "Review ve feedback kalitesi",
      detail: evaluation.skillAreaScores.communication,
    },
    {
      id: "senior-team-standards",
      label: "Ekip standardı / guardrail",
      detail: evaluation.skillAreaScores.testing,
    },
    {
      id: "senior-communication",
      label: "Teknik iletişim",
      detail: evaluation.skillAreaScores.typescript_safety,
    },
  ];
}
