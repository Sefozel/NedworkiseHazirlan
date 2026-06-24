import type {
  ProviderSession,
  ProviderSessionResult,
  ProviderTurnResult,
  VoiceProviderAdapter,
  VoiceProviderCreateSessionInput,
} from "@/lib/verify-voice/provider";
import type {
  VerifyVoiceMockCandidateProfile,
  VerifyVoiceQuestion,
  VerifyVoiceTranscriptTurn,
} from "@/lib/verify-voice/types";

export type MockVoiceProviderOptions = {
  mockCandidateProfile?: VerifyVoiceMockCandidateProfile;
};

export class MockVoiceProvider implements VoiceProviderAdapter {
  provider = "mock" as const;
  private readonly profile: VerifyVoiceMockCandidateProfile;

  constructor(options: MockVoiceProviderOptions = {}) {
    this.profile = options.mockCandidateProfile ?? "mixed";
  }

  async createSession(
    input: VoiceProviderCreateSessionInput
  ): Promise<ProviderSession> {
    return {
      provider: "mock",
      providerSessionId: `mock_vv_${input.applicationId}_${input.candidateId}`,
    };
  }

  async startSession(_sessionId: string) {
    return;
  }

  async askQuestion(
    sessionId: string,
    question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult> {
    return {
      transcriptTurns: [
        turn("interviewer", question.prompt, question.id),
        turn("candidate", mockAnswer(this.profile, question), question.id),
      ],
      events: [
        { type: "question_asked", metadata: { sessionId, questionType: question.type } },
        { type: "candidate_answer_completed", metadata: { profile: this.profile } },
      ],
    };
  }

  async repeatQuestion(
    sessionId: string,
    question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult> {
    return {
      transcriptTurns: [
        turn("system", "Aday sorunun tekrar edilmesini istedi.", question.id),
        turn("interviewer", question.prompt, question.id),
      ],
      events: [
        { type: "question_repeated", metadata: { sessionId } },
      ],
    };
  }

  async clarifyQuestion(
    sessionId: string,
    question: VerifyVoiceQuestion
  ): Promise<ProviderTurnResult> {
    return {
      transcriptTurns: [
        turn(
          "interviewer",
          `Daha somut sorayım: ${question.prompt}`,
          question.id
        ),
      ],
      events: [
        { type: "clarification_requested", metadata: { sessionId } },
      ],
    };
  }

  async endSession(sessionId: string): Promise<ProviderSessionResult> {
    return {
      transcriptTurns: [
        turn(
          "interviewer",
          "Doğrulama görüşmesi tamamlandı. Cevapların yazılı başvurunla birlikte değerlendirilecek."
        ),
      ],
      metadata: { sessionId, mock: true },
    };
  }
}

function mockAnswer(
  profile: VerifyVoiceMockCandidateProfile,
  question: VerifyVoiceQuestion
) {
  if (profile === "skipped") return "Bu soruyu geçmek istiyorum.";

  if (profile === "weak_generic") {
    return "Genel olarak sistemi test eder, frontend ve backend tarafını kontrol eder, ekiplerle birlikte daha dikkatli ilerlerdim.";
  }

  if (profile === "strong") {
    if (/ledger|transaction|payment/i.test(question.prompt)) {
      return "Transaction state karar sahibi olmalı; payment callback duplicate gelirse idempotency key ile ikinci işleme engellenir. Ledger entry audit/correlation id ile transaction kaydına bağlanır, tutarsızlık reconciliation ile onarılır.";
    }
    if (/shipment|carrier|eta|route/i.test(question.prompt)) {
      return "Internal shipment status karar sahibi olmalı. Carrier API response, route event timestamp ve ETA input/output kaydını correlation id ile karşılaştırır, eski event yeni status’u ezmesin diye ordering guard koyarım.";
    }
    return "Billing plan state source of truth olmalı; permission endpoint bu state’i contract olarak yansıtmalı. Feature flag açılmadan önce migration/backfill sonucu ve correlation id ile request akışı doğrulanır, risk oluşursa rollback planı çalışır.";
  }

  if (question.type === "evidence") {
    return "İlk olarak API response ile ilgili state kaydını karşılaştırırdım. Sonra loglarda correlation id üzerinden isteğin hangi serviste farklılaştığını kontrol ederdim.";
  }

  return "Kararı genel olarak sahiplenebilirim; bazı detayları canlı görüşmede daha somut örnekle açmam gerekir.";
}

function turn(
  speaker: VerifyVoiceTranscriptTurn["speaker"],
  text: string,
  questionId?: string
): VerifyVoiceTranscriptTurn {
  const now = new Date().toISOString();
  return {
    id: `vvt_${speaker}_${Math.random().toString(36).slice(2, 10)}`,
    speaker,
    text,
    questionId,
    startedAt: now,
    endedAt: now,
  };
}
