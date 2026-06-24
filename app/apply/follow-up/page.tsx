"use client";

import type * as React from "react";
import { useRouter } from "next/navigation";
import { BrainCircuit, CheckCircle2, ShieldAlert, RotateCcw } from "lucide-react";
import { useApplication } from "@/components/candidate/application-provider";
import { FlowFooter } from "@/components/candidate/flow-progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { InfoCallout } from "@/components/ui/info-callout";

const QUESTIONS = [
  {
    id: "criticalDecision",
    label: "Bu çözümde aldığın en kritik teknik karar neydi?",
    placeholder:
      "Örn. filtre/search state'ini tek kaynakta tutmak, request'i bu state'e bağlamak...",
  },
  {
    id: "reproductionPlan",
    label: "Bu problemi gerçek projede nasıl test ederdin?",
    placeholder:
      "Hangi adımları izler, hangi tarayıcı/devtool sinyallerini kontrol ederdin?",
  },
  {
    id: "tradeoffChoice",
    label: "Bu çözüm production ortamında hangi durumda zayıf kalabilir?",
    placeholder:
      "Edge case, race condition, cache, yavaş network veya bakım riski gibi bir noktayı yazabilirsin.",
  },
  {
    id: "aiUsage",
    label:
      "Bu cevabı hazırlarken AI kullandın mı? Kullandıysan nasıl kullandın?",
    placeholder:
      "Kullanmadıysan “Kullanmadım” yazabilirsin. Kullandıysan hangi amaçla kullandığını belirt.",
  },
] as const;

export default function TechnicalFollowUpPage() {
  const router = useRouter();
  const { state, update } = useApplication();
  const f = state.technicalFollowUp;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Badge variant="outline" className="mb-2 gap-1.5">
          <BrainCircuit className="h-3 w-3" />
          Çözümü Sahiplenme Soruları
        </Badge>
        <h1 className="text-2xl font-semibold tracking-tight">
          Çözümü sahiplenme soruları
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Bu kısa bölüm, senaryo cevabındaki teknik kararları gerçekten nasıl
          düşündüğünü anlamak için kullanılır. Pilot akışında isteğe bağlıdır.
        </p>
      </div>

      <InfoCallout tone="info" title="Bu bir ezber testi değildir.">
        Doğru tek bir cevap aranmıyor. Kendi kararlarını kendi kelimelerinle
        anlatman yeterli — bu, problemi nasıl düşündüğünü gösterir.
      </InfoCallout>

      <Card className="border-border/70">
        <CardContent className="grid gap-4 p-4 sm:grid-cols-3">
          <Signal
            icon={CheckCircle2}
            title="Karar"
            text="En kritik teknik tercihi adlandır."
          />
          <Signal
            icon={ShieldAlert}
            title="Zayıf nokta"
            text="Production riskini dürüstçe belirt."
          />
          <Signal
            icon={RotateCcw}
            title="Reproduce"
            text="Problemi nasıl görünür kıldığını anlat."
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Follow-up cevapların</CardTitle>
          <CardDescription>
            Her alan isteğe bağlıdır; boş bırakırsan değerlendirme bunu eksik
            follow-up kanıtı olarak okur.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {QUESTIONS.map((question, index) => {
            const value = f[question.id];
            return (
              <div key={question.id} className="space-y-2">
                <Label
                  htmlFor={question.id}
                  className="flex items-start gap-2 text-sm"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">
                    {index + 1}
                  </span>
                  <span>{question.label}</span>
                </Label>
                <Textarea
                  id={question.id}
                  value={value}
                  onChange={(event) =>
                    update("technicalFollowUp", {
                      ...f,
                      [question.id]: event.target.value,
                    })
                  }
                  placeholder={question.placeholder}
                  className="min-h-[108px]"
                />
                <p className="text-[11px] text-muted-foreground">
                  {value.trim()
                    ? "Follow-up kanıtı kaydedilecek."
                    : "İsteğe bağlı; boş kalırsa sahiplenme sinyali eksik sayılır."}
                </p>
                {answerQualityWarning(value) && (
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                    {answerQualityWarning(value)}
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <FlowFooter
        backHref="/apply/scenario"
        onNext={() => router.push("/apply/about-you")}
        hint="Bu bölüm pilotta isteğe bağlıdır."
      />
    </div>
  );
}

function answerQualityWarning(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const normalized = trimmed.toLocaleLowerCase("tr-TR");
  const compact = normalized.replace(/\s+/g, "");
  const hasTechnicalTerm =
    /sql|event|dashboard|funnel|metric|metrik|segment|api|db|veri|log|cache|state|request|response|test|debug|user_id|timestamp|query|sorgu|tablo|tracking/i.test(
      trimmed
    );
  const words = normalized
    .split(/\s+/)
    .filter((word) => /[a-zçğıöşü]{3,}/i.test(word));
  const looksNonsense =
    /^(?:as+d+)+a*$|^asdf\w*$|^qwerty\w*$|^123+123*$|^(?:test|deneme|bilmiyorum|yok|hayır|hayir|no|-|n\/?a)$/.test(
      normalized
    ) ||
    /^\d+$/.test(compact) ||
    /^(\w{2,5})\1{2,}$/.test(compact);
  if (looksNonsense || (trimmed.length < 30 && !hasTechnicalTerm && words.length < 5)) {
    return "Bu yanıt teknik değerlendirme için yeterli görünmüyor. Daha açıklayıcı yazabilir veya boş kabul ederek devam edebilirsiniz.";
  }
  return "";
}

function Signal({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        <p className="text-sm text-foreground">{text}</p>
      </div>
    </div>
  );
}
