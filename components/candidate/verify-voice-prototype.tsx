"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { VerifyVoiceMockExperience } from "@/components/candidate/verify-voice-mock";
import { VerifyVoiceRealtimePoc } from "@/components/candidate/verify-voice-realtime-poc";
import type { VerifyVoiceSession } from "@/lib/verify-voice/types";

export function VerifyVoicePrototype({
  session,
  mockEnabled,
  realtimeEnabled,
  defaultProvider,
}: {
  session: VerifyVoiceSession;
  mockEnabled: boolean;
  realtimeEnabled: boolean;
  defaultProvider?: string;
}) {
  const [mode, setMode] = React.useState<"mock" | "openai_realtime">(
    realtimeEnabled && defaultProvider === "openai_realtime"
      ? "openai_realtime"
      : "mock"
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {mockEnabled && realtimeEnabled && (
        <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-card p-3">
          <Button
            type="button"
            variant={mode === "mock" ? "default" : "outline"}
            onClick={() => setMode("mock")}
          >
            Mock
          </Button>
          <Button
            type="button"
            variant={mode === "openai_realtime" ? "default" : "outline"}
            onClick={() => setMode("openai_realtime")}
          >
            OpenAI Realtime PoC
          </Button>
        </div>
      )}

      {mode === "openai_realtime" && realtimeEnabled ? (
        <VerifyVoiceRealtimePoc
          applicationId={session.applicationId}
          candidateId={session.candidateId}
          questions={session.generatedQuestions}
        />
      ) : mockEnabled ? (
        <VerifyVoiceMockExperience session={session} />
      ) : (
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <h1 className="text-xl font-semibold text-foreground">
            Verify Voice mock akışı kapalı.
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Mock veya Realtime PoC flag’lerinden en az biri açılmalı.
          </p>
        </div>
      )}
    </div>
  );
}
