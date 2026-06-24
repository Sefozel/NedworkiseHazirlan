import type {
  ProviderSession,
  ProviderSessionResult,
  ProviderTurnResult,
  VoiceProviderAdapter,
  VoiceProviderCreateSessionInput,
} from "@/lib/verify-voice/provider";
import type { VerifyVoiceQuestion } from "@/lib/verify-voice/types";
import {
  NEDA_VERIFY_VOICE_REALTIME_INSTRUCTIONS,
  getOpenAIRealtimeModel,
  getOpenAIRealtimeVoice,
} from "@/lib/verify-voice/openai-realtime-config";

export class OpenAIRealtimeProvider implements VoiceProviderAdapter {
  provider = "openai_realtime" as const;

  async createSession(
    input: VoiceProviderCreateSessionInput
  ): Promise<ProviderSession> {
    return {
      provider: "openai_realtime",
      providerSessionId: `openai_realtime_poc_${input.applicationId}`,
    };
  }

  async startSession(_sessionId: string) {
    return;
  }

  async askQuestion(
    _sessionId: string,
    _question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult> {
    return { transcriptTurns: [] };
  }

  async repeatQuestion(
    _sessionId: string,
    _question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult> {
    return { transcriptTurns: [] };
  }

  async clarifyQuestion(
    _sessionId: string,
    _question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult> {
    return { transcriptTurns: [] };
  }

  async endSession(_sessionId: string): Promise<ProviderSessionResult> {
    return { transcriptTurns: [] };
  }

  getSessionMetadata() {
    return {
      model: getOpenAIRealtimeModel(),
      voice: getOpenAIRealtimeVoice(),
      instructions: NEDA_VERIFY_VOICE_REALTIME_INSTRUCTIONS,
      transport: "webrtc",
      productionReady: false,
    };
  }
}
