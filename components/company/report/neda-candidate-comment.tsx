import {
  CheckCircle2,
  MessageSquareText,
  SearchCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { CandidateApplication, Evaluation } from "@/types";

export function NedaCandidateCommentSection({
  candidate,
  evaluation,
}: {
  candidate?: CandidateApplication;
  evaluation: Evaluation;
}) {
  const hasComment =
    evaluation.nedaCandidateCommentShort ||
    evaluation.nedaCandidateCommentDetailed;
  const chips = buildSignalChips(evaluation, candidate);
  const cards = buildCommentCards(evaluation, candidate);

  return (
    <Card className="border-sky-200 bg-sky-50/35 shadow-sm dark:border-sky-900/50 dark:bg-sky-950/40">
      <CardHeader className="pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
            <MessageSquareText className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-sky-700/80">
              <span>02</span>
              <span className="h-px w-4 bg-sky-200" />
              <span>Bölüm</span>
            </div>
            <CardTitle className="mt-0.5 text-base">
              NEDA’nın Aday Yorumu
            </CardTitle>
            <CardDescription>
              Aday kanıtlarının işe alım ekibi için kısa yorumu.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {hasComment ? (
          <div className="space-y-4 text-sm leading-relaxed">
            {evaluation.nedaCandidateCommentShort && (
              <p className="rounded-md border border-sky-100 bg-card/80 p-3 text-[15px] font-medium leading-relaxed text-foreground">
                {evaluation.nedaCandidateCommentShort}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {chips.map((chip) => (
                <Badge
                  key={chip.label}
                  variant={chip.variant}
                  className="rounded-full px-2.5 py-1 text-[11px]"
                >
                  {chip.label}
                </Badge>
              ))}
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <SignalCard
                icon={MessageSquareText}
                title="Düşünme biçimi"
                body={cards.thinking}
                tone={cards.tone}
              />
              <SignalCard
                icon={CheckCircle2}
                title="En güçlü sinyal"
                body={cards.strongestSignal}
                tone="success"
              />
              <SignalCard
                icon={SearchCheck}
                title="İlk doğrulama noktası"
                body={cards.firstVerification}
                tone="warning"
              />
            </div>

            {evaluation.nedaCandidateCommentDetailed && (
              <details className="rounded-md border border-sky-100 bg-card/70">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-foreground">
                  <span>Detaylı yorumu göster</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    Aç/kapat
                  </span>
                </summary>
                <p className="whitespace-pre-line border-t border-sky-100 px-4 py-3 text-sm leading-relaxed text-foreground/80">
                  {evaluation.nedaCandidateCommentDetailed}
                </p>
              </details>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Bu aday için NEDA aday yorumu henüz girilmedi.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

type Chip = {
  label: string;
  variant: "success" | "warning" | "danger" | "info" | "muted";
};

function buildSignalChips(evaluation: Evaluation, candidate?: CandidateApplication): Chip[] {
  const role = dynamicRoleContext(candidate);
  const technical = evaluation.scoreBreakdown.technicalScenarioScore ?? 0;
  const skillConsistency = evaluation.scoreBreakdown.skillConsistencyScore ?? 0;
  const github = evaluation.scoreBreakdown.githubEvidenceScore ?? 0;
  const workStyle = evaluation.scoreBreakdown.workStyleScore ?? 0;
  const motivation = evaluation.scoreBreakdown.motivationScore ?? 0;
  const testingScore = scoreOf(evaluation, "testing");
  const stateScore = scoreOf(evaluation, "state_interaction");
  const apiScore = scoreOf(evaluation, "api_data_flow");

  const chips: Chip[] = [];

  if (role.seniorReview) {
    if (technical >= 82) {
      chips.push({ label: "Senior sinyali güçlü", variant: "success" });
      chips.push({ label: "Teknik teşhis güçlü", variant: "success" });
    } else if (technical >= 65) {
      chips.push({ label: "Senior review farkındalığı var", variant: "info" });
      chips.push({ label: "Canlı görüşmede derinleştirilmeli", variant: "warning" });
    } else {
      chips.push({ label: "Teknik liderlik sinyali orta", variant: "warning" });
    }
    if (scoreOf(evaluation, "communication") >= 75) {
      chips.push({ label: "Feedback kalitesi güçlü", variant: "success" });
    }
    if (scoreOf(evaluation, "testing") >= 70) {
      chips.push({ label: "Ekip standardı sinyali var", variant: "info" });
    }
    if (scoreOf(evaluation, "code_quality") < 75) {
      chips.push({ label: "Trade-off doğrulanmalı", variant: "warning" });
    }
    if (scoreOf(evaluation, "error_debugging") < 75) {
      chips.push({ label: "Production readiness doğrulanmalı", variant: "warning" });
    }
    if (github < 70 || hasRisk(evaluation, /github|proje katkısı|otomatik doğrulan/i)) {
      chips.push({ label: "GitHub/proje kanıtı doğrulanmalı", variant: "warning" });
    }
    return uniqueChips(chips).slice(0, 6);
  }

  if (technical >= 82) chips.push({ label: "Teknik sinyal güçlü", variant: "success" });
  else if (technical >= 60) chips.push({ label: "Teknik temel umut veriyor", variant: "info" });
  else chips.push({ label: "Teknik derinlik sınırlı", variant: "warning" });

  if (workStyle >= 70) chips.push({ label: "Sistematik düşünüyor", variant: "success" });
  else if (workStyle < 55) chips.push({ label: "Çalışma tarzı doğrulanmalı", variant: "warning" });

  if (stateScore >= 75 && apiScore >= 75) {
    chips.push({
      label: role.backend
        ? "API/veri tutarlılığı güçlü"
        : role.frontend
          ? "State/API ilişkisi güçlü"
          : "Teknik veri akışı güçlü",
      variant: "success",
    });
  }

  if (skillConsistency >= 75) {
    chips.push({ label: "Yetenek seçimi tutarlı", variant: "info" });
  }

  if (motivation >= 75) {
    chips.push({ label: "Ürün motivasyonu var", variant: "info" });
  }

  if (testingScore < 65) {
    chips.push({ label: "Test kanıtı sınırlı", variant: "warning" });
  }

  if (github < 70 || hasRisk(evaluation, /github|repo/i)) {
    chips.push({ label: "GitHub doğrulanmalı", variant: "warning" });
  }

  if (evaluation.evidenceConfidence !== "HIGH") {
    chips.push({ label: "Manuel inceleme gerekir", variant: "muted" });
  }

  return uniqueChips(chips).slice(0, 6);
}

function buildCommentCards(evaluation: Evaluation, candidate?: CandidateApplication) {
  const role = dynamicRoleContext(candidate);
  const technical = evaluation.scoreBreakdown.technicalScenarioScore ?? 0;
  const workStyle = evaluation.scoreBreakdown.workStyleScore ?? 0;
  const stateScore = scoreOf(evaluation, "state_interaction");
  const apiScore = scoreOf(evaluation, "api_data_flow");
  const debuggingScore = scoreOf(evaluation, "error_debugging");
  const communicationScore = scoreOf(evaluation, "communication");
  const strength = evaluation.strengths[0];
  const risk =
    evaluation.risks.find((item) =>
      /test|github|repo|sahiplen|üretim|race|stale|async|debug|doğrulan/i.test(
        item
      )
    ) ?? evaluation.risks[0];

  const tone: "success" | "info" | "warning" =
    technical >= 80 ? "success" : technical >= 60 ? "info" : "warning";
  if (role.seniorReview) {
    const thinking =
      technical >= 80
        ? "Junior/Mid çözümü teknik lider gözüyle okuyup risk, feedback ve ekip standardı tarafını birlikte değerlendiriyor."
        : "Senior review farkındalığı var; trade-off, production readiness ve ekip standardı tarafı görüşmede netleştirilmeli.";
    const strongestSignal =
      strength ??
      (communicationScore >= 70
        ? "Feedback dili ve teknik iletişim senior değerlendirmede öne çıkıyor."
        : "Başvuruda senior review için başlangıç kanıtı bulunuyor.");
    const firstVerification =
      risk ??
      "Canlı görüşmede feedback dili, hızlı fix/kalıcı çözüm ayrımı ve production readiness kararları derinleştirilmeli.";
    return { thinking, strongestSignal, firstVerification, tone };
  }
  const thinking =
    role.backend && technical >= 80
      ? "API, servis state, log inceleme ve veri modeli ilişkisini birlikte ele alıyor."
      : role.backend && technical >= 60
        ? "Backend/API veri tutarlılığı, log inceleme ve servis state başlıklarına temas ediyor."
        : role.fullstack && technical >= 70
          ? "Frontend/backend veri akışı, API kontratı ve kullanıcı etkisini birlikte değerlendiriyor."
          : technical >= 80 && stateScore >= 75 && apiScore >= 75
            ? "Problemi state, API isteği, cache/stale response ve kullanıcıya yansıyan loading/error deneyimiyle birlikte okuyor."
            : technical >= 60
              ? "Doğru teknik başlıklara temas ediyor; çözümün kalıcı tarafı görüşmede açılmalı."
              : "Temel kontrolleri fark ediyor, ancak düşünme zinciri üretim problemi çözme seviyesine tam taşınmıyor.";

  const strongestSignal =
    strength ??
    (debuggingScore >= 70
      ? "Debugging yaklaşımı ve problem ayrıştırma dili öne çıkıyor."
      : communicationScore >= 70
        ? "Teknik iletişim adayın cevabını takip etmeyi kolaylaştırıyor."
        : "Başvuruda rol için başlangıç kanıtı bulunuyor.");

  const firstVerification =
    risk ??
    (workStyle >= 70
      ? "Adayın çözümü ne kadar bağımsız sahiplendiği follow-up sorularla ölçülmeli."
      : "Teknik görüşmede kök neden bulma ve kalıcı çözüm kurma derinliği test edilmeli.");

  return { thinking, strongestSignal, firstVerification, tone };
}

function dynamicRoleContext(candidate?: CandidateApplication) {
  const text = [
    candidate?.applicationSource,
    candidate?.scenarioPackage?.jobAnalysis?.roleFamily,
    candidate?.scenarioPackage?.scenarioType,
    candidate?.scenarioPackage?.rubricProfile,
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  return {
    dynamic: text.includes("ready_scenario_package"),
    seniorReview: text.includes("senior_review_simulation"),
    backend: text.includes("backend"),
    frontend: text.includes("frontend"),
    fullstack: text.includes("full"),
  };
}

function SignalCard({
  icon: Icon,
  title,
  body,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  tone: "success" | "warning" | "info";
}) {
  const toneClass = {
    success: "border-emerald-100 bg-emerald-50/60 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
    warning: "border-amber-100 bg-amber-50/60 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300",
    info: "border-sky-100 bg-sky-50/70 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300",
  }[tone];

  return (
    <div className={`rounded-md border bg-card/80 p-3 ${toneClass}`}>
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 shrink-0" />
        <p className="text-[11px] font-semibold uppercase tracking-wide">
          {title}
        </p>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-foreground/85">{body}</p>
    </div>
  );
}

function scoreOf(evaluation: Evaluation, key: keyof Evaluation["skillAreaScores"]) {
  const value = evaluation.skillAreaScores[key];
  if (typeof value === "number") return value;
  return value?.score ?? 0;
}

function hasRisk(evaluation: Evaluation, pattern: RegExp) {
  return evaluation.risks.some((risk) => pattern.test(risk));
}

function uniqueChips(chips: Chip[]) {
  const seen = new Set<string>();
  return chips.filter((chip) => {
    if (seen.has(chip.label)) return false;
    seen.add(chip.label);
    return true;
  });
}
