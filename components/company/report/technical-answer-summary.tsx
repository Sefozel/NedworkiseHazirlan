import { MessageSquareText } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { ReportSection } from "@/components/company/report/report-section";
import { skillAreaScoreValue, scoreToTone } from "@/lib/report";
import type { CandidateApplication, Evaluation } from "@/types";

export function TechnicalScenarioAnalysisSection({
  candidate,
  evaluation,
}: {
  candidate?: CandidateApplication;
  evaluation: Evaluation;
}) {
  const isSeniorReview =
    candidate?.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  return (
    <ReportSection
      num="09"
      icon={MessageSquareText}
      iconTone="info"
      title={isSeniorReview ? "Senior Review Analizi" : "Teknik Senaryo Analizi"}
      description={
        isSeniorReview
          ? "Adayın teknik liderlik/review cevabının kısa, görüşme öncesi yorumu."
          : "Adayın teknik senaryo cevabının kısa, görüşme öncesi yorumu."
      }
      compact
    >
      <TechnicalAnswerSummaryCard candidate={candidate} evaluation={evaluation} />
    </ReportSection>
  );
}

export function TechnicalAnswerSummaryCard({
  candidate,
  evaluation,
}: {
  candidate?: CandidateApplication;
  evaluation: Evaluation;
}) {
  const technicalScore =
    evaluation.scoreBreakdown.technicalScenarioScore ??
    Math.round(
      (skillAreaScoreValue(evaluation.skillAreaScores.state_interaction) +
        skillAreaScoreValue(evaluation.skillAreaScores.api_data_flow) +
        skillAreaScoreValue(evaluation.skillAreaScores.error_debugging) +
        skillAreaScoreValue(evaluation.skillAreaScores.communication)) /
        4
    );
  const tone = technicalTone(technicalScore, candidate);
  const hasInsufficientTechnicalEvidence = evaluation.risks.some((risk) =>
    /Teknik senaryo cevabı yetersiz|değerlendirilebilir kanıt içermiyor/i.test(
      risk
    )
  );
  const signals = buildTechnicalSignals(evaluation, candidate);
  const verification = buildVerificationPoint(evaluation, technicalScore);

  if (hasInsufficientTechnicalEvidence) {
    return (
      <div className="rounded-md border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/40">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-card text-amber-700 ring-1 ring-amber-100 dark:text-amber-300">
              <MessageSquareText className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                NEDA’nın Teknik Cevap Özeti
              </p>
              <p className="mt-1 text-sm leading-relaxed text-foreground/85">
                Teknik senaryo kanıtı yetersiz. Adayın problem analizi,
                debugging yaklaşımı ve kalıcı çözüm tasarımı bu başvurudaki
                teknik cevaplardan güvenilir biçimde okunamıyor.
              </p>
            </div>
          </div>
          <div className="min-w-[120px] shrink-0">
            <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Teknik senaryo</span>
              <span className="font-medium text-foreground">
                {technicalScore}/100
              </span>
            </div>
            <Progress value={technicalScore} tone={scoreToTone(technicalScore)} />
          </div>
        </div>

        <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
          <SummaryFact
            label="Anladığı problem"
            value="Bu başvuruda değerlendirilebilir teknik açıklama bulunmuyor."
          />
          <SummaryFact
            label="Yaklaşımı"
            value="Yaklaşım ancak kısa teknik doğrulama ile netleştirilebilir."
          />
          <SummaryFact
            label="Doğrulanacak nokta"
            value="Adaydan senaryoyu kendi cümleleriyle açıklaması istenmeli."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-sky-100 bg-sky-50/60 p-4 dark:border-sky-900/50 dark:bg-sky-950/40">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-card text-sky-700 ring-1 ring-sky-100 dark:text-sky-300">
            <MessageSquareText className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">
              NEDA’nın Teknik Cevap Özeti
            </p>
            <p className="mt-1 text-sm leading-relaxed text-foreground/85">
              {tone.opening} {signals.understanding} {signals.approach}{" "}
              {verification}
            </p>
          </div>
        </div>
        <div className="min-w-[120px] shrink-0">
          <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Teknik senaryo</span>
            <span className="font-medium text-foreground">
              {technicalScore}/100
            </span>
          </div>
          <Progress value={technicalScore} tone={scoreToTone(technicalScore)} />
        </div>
      </div>

      <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
        <SummaryFact label="Anladığı problem" value={signals.problem} />
        <SummaryFact label="Yaklaşımı" value={signals.method} />
        <SummaryFact label="Doğrulanacak nokta" value={verification} />
      </div>
    </div>
  );
}

function technicalTone(score: number, candidate?: CandidateApplication) {
  const roleText = [
    candidate?.scenarioPackage?.jobAnalysis?.roleFamily,
    candidate?.scenarioPackage?.scenarioType,
    candidate?.scenarioPackage?.rubricProfile,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  const isBackend = roleText.includes("backend");
  const isSeniorReview =
    candidate?.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  const isDynamic = candidate?.applicationSource === "READY_SCENARIO_PACKAGE";
  if (score >= 80) {
    return {
      opening: isSeniorReview
        ? "Aday junior/mid çözümünü teknik lider gözüyle güçlü biçimde okuyabiliyor."
        : isBackend
        ? "Aday problemi API/servis/veri tutarlılığı üzerinden güçlü biçimde ele alıyor."
        : "Aday problemi state/API/async akış üzerinden güçlü biçimde ele alıyor.",
    };
  }
  if (score >= 60) {
    return {
      opening:
        "Aday temel-orta düzeyde doğru sinyaller veriyor.",
    };
  }
  return {
    opening: isDynamic
      ? "Aday senaryo bağlamında temel farkındalık gösteriyor ancak çözüm üretim seviyesinde netleşmiyor."
      : "Aday temel farkındalık gösteriyor ancak çözüm üretim seviyesinde netleşmiyor.",
  };
}

function buildTechnicalSignals(
  evaluation: Evaluation,
  candidate?: CandidateApplication
) {
  const roleText = [
    candidate?.scenarioPackage?.jobAnalysis?.roleFamily,
    candidate?.scenarioPackage?.scenarioType,
    candidate?.scenarioPackage?.rubricProfile,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  const isBackend = roleText.includes("backend");
  const isSeniorReview =
    candidate?.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  const stateScore = skillAreaScoreValue(
    evaluation.skillAreaScores.state_interaction
  );
  const apiScore = skillAreaScoreValue(evaluation.skillAreaScores.api_data_flow);
  const debuggingScore = skillAreaScoreValue(
    evaluation.skillAreaScores.error_debugging
  );
  const communicationScore = skillAreaScoreValue(
    evaluation.skillAreaScores.communication
  );

  const understandsStateApi = stateScore >= 70 && apiScore >= 70;
  const hasDebuggingDepth = debuggingScore >= 70;
  const communicatesClearly = communicationScore >= 70;

  const problem = isSeniorReview
    ? "Junior/Mid çözümdeki iyi niyeti ve eksik production risklerini ayırıyor."
    : isBackend
    ? apiScore >= 70 && debuggingScore >= 65
      ? "API, servis/veri durumu ve hata inceleme ilişkisini yakalıyor."
      : "API/veri tutarlılığı problemini görüyor; servis ve veri modeli derinliği sınırlı."
    : understandsStateApi
    ? "Filtreleme, liste güncelleme ve API veri akışı arasındaki ilişkiyi yakalıyor."
    : "Filtreleme ve veri güncelleme problemini görüyor; bağlantıların derinliği sınırlı.";
  const method = isSeniorReview
    ? "Review, feedback, production readiness ve ekip standardı üzerinden senior muhakeme kuruyor."
    : isBackend
    ? hasDebuggingDepth
      ? "Log, request/response, servis state ve veri kayıtları üzerinden inceleme hattı kuruyor."
      : "Kontrol adımları var; log/veri modeli/kök neden ayrıştırması mülakatta açılmalı."
    : hasDebuggingDepth
    ? "Problemi yeniden üretme, Network/API kontrolleri ve state değişimlerini izleme hattı kuruyor."
    : "Kontrol ve deneme adımları öneriyor; kök neden ayrıştırması mülakatta açılmalı.";
  const understanding = isSeniorReview
    ? "Cevap, küçük task çözümünden çok teknik liderlik/review kalitesine dair sinyal veriyor."
    : isBackend
    ? apiScore >= 70
      ? "Cevap, API tutarlılığı ile servis/veri modeli ilişkisinin birlikte düşünülmesi gerektiğini gösteriyor."
      : "Cevap, backend veri akışıyla ilişkileri kısmen kuruyor."
    : understandsStateApi
    ? "Cevap, filtre state’i ile API isteğinin birlikte düşünülmesi gerektiğini gösteriyor."
    : "Cevap, problemin frontend veri akışıyla ilişkisini kısmen kuruyor.";
  const approach = communicatesClearly
    ? "Anlatımı şirket tarafının teknik görüşmede takip edebileceği kadar açık."
    : "Anlatım anlaşılır olsa da teknik kararların gerekçesi daha net doğrulanmalı.";

  return { problem, method, understanding, approach };
}

function buildVerificationPoint(evaluation: Evaluation, technicalScore: number) {
  const technicalRisk = evaluation.risks.find((risk) =>
    /test|github|sahiplen|üretim|race|stale|async|debug|doğrulan/i.test(risk)
  );

  if (technicalRisk) return technicalRisk;
  if (technicalScore >= 80) {
    return "Teknik görüşmede çözümü ne kadar bağımsız uyguladığı ve üretim senaryosunda nasıl sağlamlaştırdığı doğrulanmalı.";
  }
  if (technicalScore >= 60) {
    return "Teknik görüşmede async veri akışı, hata yönetimi ve kalıcı çözüm detayları netleştirilmeli.";
  }
  return "Teknik görüşmede problem çözme derinliği, kod kalitesi ve üretim seviyesinde uygulama becerisi doğrulanmalı.";
}

function SummaryFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-sky-100 bg-card/80 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 leading-relaxed text-foreground/85">{value}</p>
    </div>
  );
}
