"use client";

import * as React from "react";
import { CheckCircle2, Clock3, Mic, RotateCcw, SkipForward, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { VerifyVoiceSession } from "@/lib/verify-voice/types";

export function VerifyVoiceMockExperience({
  session,
}: {
  session: VerifyVoiceSession;
}) {
  const [step, setStep] = React.useState<"notice" | "mic" | "session" | "done">(
    "notice"
  );
  const [questionIndex, setQuestionIndex] = React.useState(0);
  const currentQuestion = session.generatedQuestions[questionIndex];
  const isLastQuestion = questionIndex >= session.generatedQuestions.length - 1;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Card className="border-border/70">
        <CardHeader>
          <Badge variant="outline" className="w-fit gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Verify Voice v0 Mock
          </Badge>
          <CardTitle>NEDA sesli doğrulama görüşmesi</CardTitle>
          <CardDescription>
            Bu prototype gerçek ses kaydı veya provider bağlantısı yapmaz. OpenAI
            Realtime / Gemini Live adapter’ları için güvenli mock akışı gösterir.
          </CardDescription>
        </CardHeader>
      </Card>

      {step === "notice" && (
        <Card>
          <CardHeader>
            <CardTitle>Kısa görüşme bilgilendirmesi</CardTitle>
            <CardDescription>
              Bu bir sorgu değil; yazılı cevabınızı kendi cümlelerinizle
              açıklamanız için kısa bir doğrulama görüşmesidir.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50 dark:bg-sky-950/40 p-4 text-sm leading-relaxed text-sky-950 dark:text-sky-200">
              Bu görüşmede ses kaydı alınır ve yazıya çevrilir. Cevapların
              başvuru raporunda teknik içerik ve yazılı cevabınla tutarlılık
              açısından değerlendirilir. Kamera ve ekran kaydı alınmaz.
            </p>
            <Button onClick={() => setStep("mic")}>
              Devam ederek sesli doğrulama görüşmesine katılmayı kabul ediyorum
            </Button>
          </CardContent>
        </Card>
      )}

      {step === "mic" && (
        <Card>
          <CardHeader>
            <CardTitle>Mikrofon testi</CardTitle>
            <CardDescription>
              Mikrofonunu test edelim. “Sesim geliyor mu?” diyerek kısa bir
              deneme yap.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 rounded-md border border-border bg-muted/20 p-4">
              <Mic className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
              <div>
                <p className="text-sm font-semibold">Mock modda ses algılandı</p>
                <p className="text-xs text-muted-foreground">
                  Gerçek mikrofon izni bu spike kapsamına dahil değildir.
                </p>
              </div>
            </div>
            <Button onClick={() => setStep("session")}>Görüşmeye başla</Button>
          </CardContent>
        </Card>
      )}

      {step === "session" && currentQuestion && (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>Verify Voice görüşmesi</CardTitle>
                <CardDescription>
                  Soru {questionIndex + 1} / {session.generatedQuestions.length}
                </CardDescription>
              </div>
              <Badge variant="secondary" className="w-fit gap-1.5">
                <Clock3 className="h-3.5 w-3.5" />
                03:00 mock süre
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-lg border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                NEDA konuşuyor
              </p>
              <p className="mt-2 text-lg font-semibold leading-relaxed">
                {currentQuestion.prompt}
              </p>
            </div>

            <div className="rounded-md border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/40 p-4 text-sm text-emerald-950 dark:text-emerald-200">
              Kayıt aktif göstergesi mock modda temsilidir. Bu seçenekler
              toplam süreyi uzatmaz.
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="gap-1.5">
                <RotateCcw className="h-4 w-4" />
                Soruyu tekrar et
              </Button>
              <Button variant="outline">Daha basit açıkla</Button>
              <Button
                variant="outline"
                className="gap-1.5"
                onClick={() =>
                  isLastQuestion
                    ? setStep("done")
                    : setQuestionIndex((current) => current + 1)
                }
              >
                <SkipForward className="h-4 w-4" />
                Bu soruyu geç
              </Button>
              <Button
                onClick={() =>
                  isLastQuestion
                    ? setStep("done")
                    : setQuestionIndex((current) => current + 1)
                }
              >
                Mock cevabı tamamla
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "done" && (
        <Card className="border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40">
          <CardContent className="flex items-start gap-3 p-6 text-emerald-950 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Doğrulama görüşmesi tamamlandı.</p>
              <p className="mt-1 text-sm">
                Cevapların yazılı başvurunla birlikte değerlendirilecek.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Mock session çıktısı</CardTitle>
          <CardDescription>
            Bu bölüm geliştirici spike kontrolü içindir; gerçek aday akışında
            debug bilgisi gösterilmez.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">
            {JSON.stringify(
              {
                status: session.status,
                provider: session.provider,
                questions: session.generatedQuestions.map((q) => q.type),
                reportSummary: session.report?.summary,
              },
              null,
              2
            )}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
