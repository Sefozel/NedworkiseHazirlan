import { BadgeCheck, Bot } from "lucide-react";
import { ReportSection } from "@/components/company/report/report-section";
import type { CandidateApplication, Evaluation } from "@/types";

const LEVEL_FIT_LABEL = {
  MATCH: "Seviye uyumlu",
  PARTIAL_MATCH: "Kısmi uyum",
  OVERQUALIFIED_RISK: "Aşırı kıdem riski",
  UNDERQUALIFIED_RISK: "Kıdem yetersizliği riski",
  NEEDS_VERIFICATION: "Mülakatta doğrulanmalı",
} as const;

export function SenioritySignalSection({
  candidate,
  evaluation,
}: {
  candidate: CandidateApplication;
  evaluation: Evaluation;
}) {
  const hasSignal =
    evaluation.targetRoleLevel ||
    evaluation.estimatedCandidateLevel ||
    evaluation.levelFit ||
    evaluation.seniorityExplanation ||
    evaluation.seniorityInterviewCheckpoints.length > 0;

  return (
    <ReportSection
      num="03"
      icon={BadgeCheck}
      iconTone="default"
      title="Seviye Sinyali"
      description="Rol seviyesi ile aday sinyalinin karşılaştırması."
    >
      {hasSignal ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <SignalTile
              label="İlan hedef seviyesi"
              value={displayTargetLevel(candidate, evaluation)}
            />
            <SignalTile
              label="Aday seviye sinyali"
              value={displayCandidateLevel(candidate, evaluation)}
            />
            <SignalTile
              label="Seviye uyumu"
              value={
                evaluation.levelFit
                  ? LEVEL_FIT_LABEL[evaluation.levelFit]
                  : "Henüz girilmedi"
              }
            />
          </div>
          {evaluation.seniorityExplanation && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/85">
              {evaluation.seniorityExplanation}
            </p>
          )}
          {evaluation.seniorityInterviewCheckpoints.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Mülakatta kontrol noktaları
              </p>
              <ul className="space-y-2">
                {evaluation.seniorityInterviewCheckpoints.map((item, index) => (
                  <li
                    key={index}
                    className="rounded-md border border-border bg-muted/30 p-3 text-sm text-foreground/90"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Bu aday için seviye sinyali henüz girilmedi.
        </p>
      )}
    </ReportSection>
  );
}

function displayTargetLevel(
  candidate: CandidateApplication,
  evaluation: Evaluation
) {
  const target = evaluation.targetRoleLevel?.trim();
  if (target && !/product frontend developer/i.test(target)) return target;
  return "Junior";
}

function displayCandidateLevel(
  candidate: CandidateApplication,
  evaluation: Evaluation
) {
  const estimated =
    evaluation.estimatedCandidateLevel?.trim() || candidate.experienceLevel;
  if (estimated === "Junior") return "Junior / Junior+";
  return estimated || "Henüz girilmedi";
}

function SignalTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

export function AiUsageCompanySection({
  evaluation,
}: {
  evaluation: Evaluation;
}) {
  const ownershipScore = evaluation.scoreBreakdown.ownershipScore;
  const technicalScenarioScore =
    evaluation.scoreBreakdown.technicalScenarioScore;
  const hasOwnershipSignal =
    typeof ownershipScore === "number" ||
    evaluation.ownershipConfidence ||
    evaluation.ownershipSummary ||
    evaluation.showAiUsageToCompany;

  return (
    <ReportSection
      num="10"
      icon={Bot}
      iconTone="info"
      title="Çözümü Sahiplenme Sinyali"
      description="Follow-up cevaplarından okunan karar sahiplenme ve doğrulama ihtiyacı."
      compact
    >
      <div className="space-y-4 text-sm">
        {hasOwnershipSignal ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <SignalTile
                label="Sahiplenme sinyali"
                value={ownershipSignalLabel(
                  ownershipScore,
                  technicalScenarioScore
                )}
              />
              <SignalTile
                label="Doğrulama ihtiyacı"
                value={ownershipVerificationLabel(
                  ownershipScore,
                  technicalScenarioScore
                )}
              />
            </div>
            <p className="whitespace-pre-line text-foreground/85">
              {evaluation.ownershipSummary ||
                "Follow-up cevapları henüz ölçülmedi."}
            </p>
            {evaluation.showAiUsageToCompany && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="text-[11px] font-semibold uppercase tracking-wide">
                  AI kullanım beyanı
                </p>
                <p className="mt-1 whitespace-pre-line">
                  {[evaluation.aiUsageDeclared, evaluation.aiUsageExplanation]
                    .filter(Boolean)
                    .join("\n\n") || "AI kullanımı için paylaşılacak not yok."}
                </p>
              </div>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">
            Follow-up cevapları henüz ölçülmedi.
          </p>
        )}
      </div>
    </ReportSection>
  );
}

function ownershipSignalLabel(
  score: number | null | undefined,
  technicalScenarioScore: number | null | undefined
) {
  if (typeof score !== "number") return "Çözümü sahiplenme henüz ölçülmedi";
  if (isTechnicalOwnershipInconsistency(score, technicalScenarioScore)) {
    return "Follow-up güçlü, teknik derinlik doğrulanmalı";
  }
  if (score >= 71) return "Çözümü sahiplenme güçlü";
  if (score >= 46) return "Çözümü sahiplenme orta düzeyde";
  return "Kısa doğrulama önerilir";
}

function ownershipVerificationLabel(
  score: number | null | undefined,
  technicalScenarioScore: number | null | undefined
) {
  if (typeof score !== "number") return "Kısa doğrulama önerilir";
  if (isTechnicalOwnershipInconsistency(score, technicalScenarioScore)) {
    return "Aday problemi uçtan uca açıklamalı";
  }
  if (score >= 70) return "Düşük-orta";
  return "Kısa doğrulama önerilir";
}

function isTechnicalOwnershipInconsistency(
  ownershipScore: number,
  technicalScenarioScore: number | null | undefined
) {
  return (
    typeof technicalScenarioScore === "number" &&
    technicalScenarioScore < 60 &&
    ownershipScore >= 65
  );
}
