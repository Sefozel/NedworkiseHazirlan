import { analyzeVerifyVoiceSession } from "@/lib/verify-voice/analyzer";
import { MockVoiceProvider } from "@/lib/verify-voice/mock-provider";
import { isVerifyVoiceMockEnabled } from "@/lib/verify-voice/feature-flags";
import type { VoiceProviderAdapter } from "@/lib/verify-voice/provider";
import { generateVerifyVoiceQuestions } from "@/lib/verify-voice/question-generator";
import type {
  VerifyVoiceContext,
  VerifyVoiceMockCandidateProfile,
  VerifyVoiceQuestion,
  VerifyVoiceSession,
  VerifyVoiceSessionEvent,
  VerifyVoiceSessionEventType,
  VerifyVoiceStatus,
  VerifyVoiceTriggerReason,
} from "@/lib/verify-voice/types";

export type CreateVerifyVoiceSessionInput = {
  context: VerifyVoiceContext;
  triggerReason: VerifyVoiceTriggerReason;
  provider?: VoiceProviderAdapter;
  dueAt?: string;
};

export const VERIFY_VOICE_MOCK_ENABLED =
  isVerifyVoiceMockEnabled();

const ALLOWED_TRANSITIONS: Record<VerifyVoiceStatus, VerifyVoiceStatus[]> = {
  not_required: ["pending"],
  pending: ["ready", "skipped"],
  ready: ["in_progress", "expired", "skipped"],
  in_progress: ["completed", "failed"],
  completed: [],
  expired: [],
  failed: [],
  skipped: [],
};

export async function createVerifyVoiceSession(
  input: CreateVerifyVoiceSessionInput
): Promise<VerifyVoiceSession> {
  const provider = input.provider ?? new MockVoiceProvider();
  const generatedQuestions = generateVerifyVoiceQuestions(input.context);
  const providerSession = await provider.createSession({
    applicationId: input.context.applicationId,
    candidateId: input.context.candidateId,
  });

  return {
    id: `vv_${input.context.applicationId}`,
    candidateId: input.context.candidateId,
    applicationId: input.context.applicationId,
    scenarioId: input.context.scenarioId,
    templateId: input.context.templateId,
    roleFamily: input.context.roleFamily,
    sector: input.context.sector,
    seniority: input.context.seniority,
    provider: provider.provider,
    providerSessionId: providerSession.providerSessionId,
    status: "ready",
    triggerReason: input.triggerReason,
    dueAt: input.dueAt ?? dueInHours(24),
    generatedQuestions,
    askedQuestions: [],
    skippedQuestions: [],
    clarificationRequests: 0,
    transcript: [],
    events: [
      event("session_started", {
        provider: provider.provider,
        triggerReason: input.triggerReason,
        initialStatus: "ready",
      }),
    ],
  };
}

export async function runVerifyVoiceMockSession(input: {
  context: VerifyVoiceContext;
  triggerReason?: VerifyVoiceTriggerReason;
  mockCandidateProfile?: VerifyVoiceMockCandidateProfile;
  skipQuestionIds?: string[];
}): Promise<VerifyVoiceSession> {
  const provider = new MockVoiceProvider({
    mockCandidateProfile: input.mockCandidateProfile,
  });
  let session = await createVerifyVoiceSession({
    context: input.context,
    triggerReason: input.triggerReason ?? "verification_required",
    provider,
  });

  session = transition(session, "in_progress", {
    startedAt: new Date().toISOString(),
  });
  await provider.startSession(session.providerSessionId ?? session.id);

  for (const question of session.generatedQuestions) {
    if (input.skipQuestionIds?.includes(question.id)) {
      session = skipQuestion(session, question);
      continue;
    }
    const result = await provider.askQuestion(
      session.providerSessionId ?? session.id,
      question
    );
    session = {
      ...session,
      askedQuestions: [...session.askedQuestions, question],
      transcript: [...session.transcript, ...result.transcriptTurns],
      events: [
        ...session.events,
        ...providerEvents(result.events, question.id),
      ],
    };
  }

  const endResult = await provider.endSession(session.providerSessionId ?? session.id);
  session = {
    ...session,
    transcript: [...session.transcript, ...endResult.transcriptTurns],
  };

  const { analysis, report } = analyzeVerifyVoiceSession({
    context: input.context,
    questions: session.generatedQuestions,
    transcript: session.transcript,
    skippedQuestionIds: session.skippedQuestions.map((question) => question.id),
    provider: session.provider,
  });

  return transition(
    {
      ...session,
      analysis,
      report,
    },
    "completed",
    { completedAt: new Date().toISOString() }
  );
}

export function transition(
  session: VerifyVoiceSession,
  nextStatus: VerifyVoiceStatus,
  patch: Partial<VerifyVoiceSession> = {}
): VerifyVoiceSession {
  const allowed = ALLOWED_TRANSITIONS[session.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(
      `Invalid Verify Voice status transition: ${session.status} -> ${nextStatus}`
    );
  }
  return {
    ...session,
    ...patch,
    status: nextStatus,
    events: [
      ...session.events,
      event(nextStatus === "completed" ? "session_completed" : "session_started", {
        from: session.status,
        to: nextStatus,
      }),
    ],
  };
}

export function skipQuestion(
  session: VerifyVoiceSession,
  question: VerifyVoiceQuestion
): VerifyVoiceSession {
  return {
    ...session,
    skippedQuestions: [...session.skippedQuestions, question],
    events: [...session.events, event("question_skipped", {}, question.id)],
  };
}

function providerEvents(
  events: Array<{ type: string; metadata?: Record<string, unknown> }> = [],
  questionId?: string
): VerifyVoiceSessionEvent[] {
  return events.map((item) =>
    event(
      isVerifyVoiceEventType(item.type) ? item.type : "question_asked",
      item.metadata,
      questionId
    )
  );
}

function event(
  type: VerifyVoiceSessionEventType,
  metadata: Record<string, unknown> = {},
  questionId?: string
): VerifyVoiceSessionEvent {
  return {
    id: `vve_${type}_${Math.random().toString(36).slice(2, 10)}`,
    type,
    questionId,
    timestamp: new Date().toISOString(),
    metadata,
  };
}

function dueInHours(hours: number) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function isVerifyVoiceEventType(value: string): value is VerifyVoiceSessionEventType {
  return [
    "session_started",
    "question_asked",
    "candidate_answer_started",
    "candidate_answer_completed",
    "clarification_requested",
    "question_repeated",
    "question_skipped",
    "followup_generated",
    "session_completed",
    "session_failed",
  ].includes(value);
}
