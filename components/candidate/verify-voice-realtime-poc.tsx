"use client";

import * as React from "react";
import { Mic, Radio, RotateCcw, SkipForward, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createOpenAIRealtimeVerifyVoiceClient,
  type OpenAIRealtimeVerifyVoiceClient,
  type RealtimeConnectionStatus,
  type RealtimeEventLogItem,
} from "@/lib/verify-voice/openai-realtime-client";
import { getVerifyVoiceRealtimeDevLimits } from "@/lib/verify-voice/realtime-dev-limits";
import type { VerifyVoiceQuestion } from "@/lib/verify-voice/types";

const REALTIME_DEV_LIMITS = getVerifyVoiceRealtimeDevLimits();

export function VerifyVoiceRealtimePoc({
  applicationId,
  candidateId,
  questions,
}: {
  applicationId: string;
  candidateId?: string;
  questions: VerifyVoiceQuestion[];
}) {
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const clientRef = React.useRef<OpenAIRealtimeVerifyVoiceClient | null>(null);
  const [status, setStatus] = React.useState<RealtimeConnectionStatus>("idle");
  const [events, setEvents] = React.useState<RealtimeEventLogItem[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [questionIndex, setQuestionIndex] = React.useState(0);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [connectedAt, setConnectedAt] = React.useState<number | null>(null);
  const [limitReason, setLimitReason] = React.useState<
    "time_limit" | "question_limit" | null
  >(null);
  const limitedQuestions = React.useMemo(
    () => questions.slice(0, REALTIME_DEV_LIMITS.maxQuestions),
    [questions]
  );
  const currentQuestion = limitedQuestions[questionIndex] ?? limitedQuestions[0];
  const questionLimitReached =
    questionIndex >= Math.max(0, limitedQuestions.length - 1);
  const isActive = status === "connected";

  const addEvent = React.useCallback((event: RealtimeEventLogItem) => {
    setEvents((current) => [event, ...current].slice(0, 40));
  }, []);

  React.useEffect(() => {
    if (status === "connected" && connectedAt === null) {
      setConnectedAt(Date.now());
    }
    if (status === "idle" || status === "failed") {
      setConnectedAt(null);
      setElapsedSeconds(0);
    }
  }, [connectedAt, status]);

  React.useEffect(() => {
    if (status !== "connected" || connectedAt === null) return;
    const timer = window.setInterval(() => {
      const nextElapsed = Math.floor((Date.now() - connectedAt) / 1000);
      setElapsedSeconds(nextElapsed);
      if (nextElapsed >= REALTIME_DEV_LIMITS.maxSeconds) {
        setLimitReason("time_limit");
        clientRef.current?.disconnect();
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [connectedAt, status]);

  const start = async () => {
    if (!audioRef.current || !currentQuestion) return;
    setError(null);
    setElapsedSeconds(0);
    setConnectedAt(null);
    setLimitReason(null);
    const client = createOpenAIRealtimeVerifyVoiceClient({
      audioElement: audioRef.current,
      onStatusChange: setStatus,
      onEvent: addEvent,
    });
    clientRef.current = client;
    try {
      await client.connect({
        applicationId,
        candidateId,
        initialQuestion: currentQuestion,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Realtime bağlantısı başlatılamadı."
      );
    }
  };

  const repeat = () => currentQuestion && clientRef.current?.repeatQuestion(currentQuestion);
  const clarify = () => currentQuestion && clientRef.current?.clarifyQuestion(currentQuestion);
  const skip = () => {
    if (!limitedQuestions.length) return;
    if (questionLimitReached) {
      setLimitReason("question_limit");
      return;
    }
    const nextIndex = Math.min(questionIndex + 1, limitedQuestions.length - 1);
    setQuestionIndex(nextIndex);
    clientRef.current?.skipToQuestion(limitedQuestions[nextIndex]);
  };
  const end = () => clientRef.current?.disconnect();

  return (
    <div className="space-y-5">
      <Card className="border-sky-200 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/40">
        <CardHeader>
          <Badge variant="outline" className="w-fit gap-1.5 bg-card">
            <Radio className="h-3.5 w-3.5" />
            OpenAI Realtime PoC
          </Badge>
          <CardTitle>Realtime sesli doğrulama</CardTitle>
          <CardDescription>
            Bu bir OpenAI Realtime PoC modudur; production aday akışında debug
            bilgisi gösterilmez.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="rounded-md border border-sky-100 dark:border-sky-900/50 bg-card p-4 text-sm leading-relaxed text-sky-950 dark:text-sky-200">
            Bu görüşmede ses kaydı alınır ve yazıya çevrilir. Cevapların
            başvuru raporunda teknik içerik ve yazılı cevabınla tutarlılık
            açısından değerlendirilir. Kamera ve ekran kaydı alınmaz.
          </p>
          <p className="rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-950 dark:text-amber-200">
            Dev test modu: Realtime görüşme {REALTIME_DEV_LIMITS.maxQuestions} soru /{" "}
            {REALTIME_DEV_LIMITS.maxSeconds} saniye ile sınırlıdır.
          </p>
          <div className="grid gap-3 md:grid-cols-4">
            <StatusTile label="Bağlantı" value={status} />
            <StatusTile label="Soru" value={`${questionIndex + 1} / ${limitedQuestions.length}`} />
            <StatusTile
              label="Süre"
              value={`${Math.min(elapsedSeconds, REALTIME_DEV_LIMITS.maxSeconds)} / ${REALTIME_DEV_LIMITS.maxSeconds} sn`}
            />
            <StatusTile label="Ses" value={status === "connected" ? "remote audio aktif" : "beklemede"} />
          </div>
          <audio ref={audioRef} autoPlay className="hidden" />
          {error && (
            <div className="rounded-md border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-900 dark:text-rose-300">
              {error}
            </div>
          )}
          {currentQuestion && (
            <div className="rounded-md border border-border bg-card p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Geçerli soru
              </p>
              <p className="mt-2 text-sm font-medium">{currentQuestion.prompt}</p>
            </div>
          )}
          {limitReason && (
            <div className="rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-950 dark:text-amber-200">
              {limitReason === "time_limit"
                ? "Dev test süresi doldu; Realtime session otomatik sonlandırıldı."
                : "Dev test soru limiti doldu; sonraki soru devre dışı bırakıldı."}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={start} disabled={isActive || status === "connecting"}>
              <Mic className="mr-1.5 h-4 w-4" />
              Realtime görüşmeyi başlat
            </Button>
            <Button variant="outline" onClick={repeat} disabled={!isActive}>
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Soruyu tekrar et
            </Button>
            <Button variant="outline" onClick={clarify} disabled={!isActive}>
              Daha basit açıkla
            </Button>
            <Button
              variant="outline"
              onClick={skip}
              disabled={!isActive || questionLimitReached}
            >
              <SkipForward className="mr-1.5 h-4 w-4" />
              Bu soruyu geç
            </Button>
            <Button variant="outline" onClick={end} disabled={status === "idle"}>
              <Square className="mr-1.5 h-4 w-4" />
              Görüşmeyi bitir
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Realtime event log</CardTitle>
          <CardDescription>
            Debug paneli yalnızca PoC alanı içindir. Token veya API key burada
            gösterilmez.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-72 space-y-2 overflow-auto rounded-md bg-muted p-3 text-xs">
            {events.length ? (
              events.map((event) => (
                <div key={`${event.timestamp}-${event.type}`} className="flex gap-2">
                  <span className="font-semibold">{event.direction}</span>
                  <span>{event.type}</span>
                  {event.summary && (
                    <span className="text-muted-foreground">{event.summary}</span>
                  )}
                </div>
              ))
            ) : (
              <p className="text-muted-foreground">Henüz event yok.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatusTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}
