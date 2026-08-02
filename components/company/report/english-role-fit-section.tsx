import { MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CandidateApplication } from "@/types";

export function EnglishRoleFitSection({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const english = candidate.evaluation.englishEvaluation;
  if (!english?.enabled) return null;
  const voiceMode =
    candidate.scenarioPackage?.englishRoleFit?.voiceInterviewLanguageMode ??
    candidate.scenarioPackage?.jobAnalysis?.voiceInterviewLanguageMode ??
    "TURKISH";

  return (
    <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <MessageSquareText className="h-4 w-4 text-blue-700 dark:text-blue-300" />
            İngilizce Rol Uyumu
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {english.summary}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{english.score}/100</Badge>
          <Badge variant="secondary">{english.evidenceConfidence}</Badge>
        </div>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <MiniMetric
          label="Kullanım amacı"
          value={
            english.useCases.length ? english.useCases.join(", ") : "Rol ihtiyacı"
          }
        />
        <MiniMetric label="Yoğunluk" value={intensityLabel(english.intensity)} />
        <MiniMetric
          label="Overall etkisi"
          value={
            english.includedInOverall
              ? `${english.weightedContribution >= 0 ? "+" : ""}${english.weightedContribution} puan`
              : "Overall'a dahil edilmedi"
          }
        />
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <TextList title="Güçlü sinyaller" items={english.strengths} />
        <TextList
          title="Riskler / doğrulama"
          items={english.risks.length ? english.risks : [english.verificationNote]}
        />
      </div>
      {(voiceMode !== "TURKISH" || english.suggestedVoiceQuestion) && (
        <p className="mt-4 rounded-md border border-border border-l-blue-300 bg-card p-3 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">
            Sesli doğrulama:
          </span>{" "}
          {voiceMode === "FULL_ENGLISH"
            ? "Sesli mülakat dili tamamen İngilizce olarak ayarlanmış."
            : voiceMode === "TURKISH_PLUS_ONE_ENGLISH"
              ? "Türkçe akışa 1 kısa İngilizce doğrulama sorusu eklenmeli."
              : english.verificationNote}
          {english.suggestedVoiceQuestion
            ? ` ${english.suggestedVoiceQuestion}`
            : ""}
        </p>
      )}
    </section>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

function TextList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-3">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {items.length ? (
        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
          {items.map((item) => (
            <li key={item}>• {item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Sinyal yok.</p>
      )}
    </div>
  );
}

function intensityLabel(value: "SHORT" | "STANDARD" | "STRONG") {
  if (value === "STANDARD") return "Standart";
  if (value === "STRONG") return "Güçlü";
  return "Kısa";
}
