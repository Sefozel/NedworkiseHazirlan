import type {
  VerifyVoiceProvider,
  VerifyVoiceQuestion,
  VerifyVoiceTranscriptTurn,
} from "@/lib/verify-voice/types";

export type ProviderSession = {
  provider: VerifyVoiceProvider;
  providerSessionId: string;
};

export type ProviderTurnResult = {
  transcriptTurns: VerifyVoiceTranscriptTurn[];
  events?: Array<{ type: string; metadata?: Record<string, unknown> }>;
};

export type ProviderSessionResult = {
  transcriptTurns: VerifyVoiceTranscriptTurn[];
  metadata?: Record<string, unknown>;
};

export type VoiceProviderCreateSessionInput = {
  applicationId: string;
  candidateId: string;
};

export type VoiceProviderAdapter = {
  provider: VerifyVoiceProvider;
  createSession(input: VoiceProviderCreateSessionInput): Promise<ProviderSession>;
  startSession(sessionId: string): Promise<void>;
  askQuestion(
    sessionId: string,
    question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult>;
  repeatQuestion(
    sessionId: string,
    question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult>;
  clarifyQuestion(
    sessionId: string,
    question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult>;
  endSession(sessionId: string): Promise<ProviderSessionResult>;
};
