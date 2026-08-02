import { HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ReportSection } from "@/components/company/report/report-section";
import {
  hasOwnershipFollowUp,
  miniVerificationListSignal,
  miniVerificationPolicy,
} from "@/lib/mini-verification";
import type { CandidateApplication, Evaluation } from "@/types";

export function MiniVerificationSection({
  candidate,
  evaluation,
  evaluatedRank,
}: {
  candidate: CandidateApplication;
  evaluation: Evaluation;
  evaluatedRank?: number;
}) {
  const listSignal = miniVerificationListSignal(candidate, evaluatedRank);
  const policy = miniVerificationPolicy(candidate, evaluatedRank);
  if (!evaluation.miniVerificationRequired && !listSignal.required) return null;

  const questions = evaluation.miniVerificationQuestions.filter(Boolean);
  const missingFollowUp =
    !hasOwnershipFollowUp(candidate) ||
    evaluation.scoreBreakdown.ownershipScore == null;
  const missingTechnicalEvidence =
    (evaluation.scoreBreakdown.technicalScenarioScore ?? 0) <= 10 &&
    /değerlendirilebilir kanıt içermiyor|temel senaryo anlama|teknik kanıt/i.test(
      evaluation.miniVerificationReason
    );

  return (
    <ReportSection
      num="07"
      icon={HelpCircle}
      iconTone="info"
      title="Mini Doğrulama Önerisi"
      description="Değerlendirme güveninden ayrı, kısa teknik teyit politikası."
      compact
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300">
            Doğrulama önerisi
          </Badge>
          <span className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground">
            {policy.verificationLabel}
          </span>
          <span className="rounded-full border border-muted bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">
            Değerlendirme güveni: {confidenceLabel(evaluation.evidenceConfidence)}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-foreground/85">
          {policy.reason ||
            (missingFollowUp
              ? "Follow-up/çözümü sahiplenme henüz ölçülmediği için kısa teknik teyit önerilir."
              : "Adayın yazılı teknik cevabı kendi cümleleriyle açıklayabilmesi kısa teknik teyitte kontrol edilebilir.")}
        </p>

        {missingTechnicalEvidence && (
          <div className="rounded-md border border-amber-200 bg-amber-50/50 p-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="font-semibold">Yazılı teknik kanıt eksik</p>
            <p className="mt-1 leading-relaxed">
              Bu sorular, yazılı teknik kanıt eksikliği nedeniyle temel
              doğrulama amacıyla önerilir.
            </p>
          </div>
        )}

        {questions.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Önerilen 5 dakikalık sorular
            </p>
            <ol className="space-y-2">
              {questions.map((question, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 rounded-md border border-border bg-muted/30 p-3 text-sm"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-white">
                    {index + 1}
                  </span>
                  <span className="leading-relaxed">{question}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </ReportSection>
  );
}

function confidenceLabel(value: Evaluation["evidenceConfidence"]) {
  if (value === "HIGH") return "Yüksek";
  if (value === "MEDIUM") return "Orta";
  return "Düşük";
}
