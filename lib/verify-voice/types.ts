export type VerifyVoiceProvider = "mock" | "openai_realtime" | "gemini_live";

export type VerifyVoiceStatus =
  | "not_required"
  | "pending"
  | "ready"
  | "in_progress"
  | "completed"
  | "expired"
  | "failed"
  | "skipped";

export type VerifyVoiceTriggerReason =
  | "senior_role"
  | "shortlist_top_20"
  | "low_confidence"
  | "manual_company_request"
  | "gray_area"
  | "verification_required"
  | "package_setting";

export type VerifyVoiceQuestionType =
  | "ownership"
  | "evidence"
  | "tradeoff"
  | "clarification"
  | "escape_followup";

export type VerifyVoiceQuestionSource =
  | "written_answer"
  | "scenario"
  | "system_generated"
  | "spoken_answer";

export type VerifyVoiceQuestion = {
  id: string;
  type: VerifyVoiceQuestionType;
  prompt: string;
  source: VerifyVoiceQuestionSource;
  targetEvidenceArea?: string;
  maxAnswerSeconds?: number;
};

export type VerifyVoiceTranscriptTurn = {
  id: string;
  speaker: "interviewer" | "candidate" | "system";
  text: string;
  questionId?: string;
  startedAt?: string;
  endedAt?: string;
};

export type VerifyVoiceSessionEventType =
  | "session_started"
  | "question_asked"
  | "candidate_answer_started"
  | "candidate_answer_completed"
  | "clarification_requested"
  | "question_repeated"
  | "question_skipped"
  | "followup_generated"
  | "session_completed"
  | "session_failed";

export type VerifyVoiceSessionEvent = {
  id: string;
  type: VerifyVoiceSessionEventType;
  questionId?: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
};

export type VerifyVoiceLevel = "high" | "medium" | "low" | "needs_review";

export type VerifyVoiceAnalysisDimension = {
  level: VerifyVoiceLevel;
  reason: string;
};

export type VerifyVoiceAnalysis = {
  writtenSpokenConsistency: VerifyVoiceAnalysisDimension;
  ownershipConfidence: VerifyVoiceAnalysisDimension;
  evidenceExplanation: VerifyVoiceAnalysisDimension;
  followupHandling: VerifyVoiceAnalysisDimension;
  communicationClarity: VerifyVoiceAnalysisDimension;
  verifiedStrengths: string[];
  openQuestions: string[];
  recommendedInterviewQuestions: string[];
  summary: string;
};

export type VerifyVoiceReport = {
  status: VerifyVoiceStatus;
  provider: VerifyVoiceProvider;
  finalRecommendationImpact:
    | "supports_current_recommendation"
    | "adds_verification_need"
    | "hidden_potential"
    | "low_ownership_confidence"
    | "not_available";
  summary: string;
  comparisonRows: Array<{
    area: string;
    writtenSignal: string;
    spokenSignal: string;
    nedaComment: string;
  }>;
  verifiedStrengths: string[];
  openQuestions: string[];
  recommendedInterviewQuestions: string[];
};

export type VerifyVoiceSession = {
  id: string;
  candidateId: string;
  applicationId: string;
  scenarioId?: string;
  templateId?: string;
  roleFamily?: string;
  sector?: string;
  seniority?: string;
  provider: VerifyVoiceProvider;
  providerSessionId?: string;
  status: VerifyVoiceStatus;
  triggerReason: VerifyVoiceTriggerReason;
  dueAt?: string;
  startedAt?: string;
  completedAt?: string;
  acceptedVoiceNoticeAt?: string;
  generatedQuestions: VerifyVoiceQuestion[];
  askedQuestions: VerifyVoiceQuestion[];
  skippedQuestions: VerifyVoiceQuestion[];
  clarificationRequests: number;
  transcript: VerifyVoiceTranscriptTurn[];
  events: VerifyVoiceSessionEvent[];
  audioRecordingRef?: string;
  analysis?: VerifyVoiceAnalysis;
  report?: VerifyVoiceReport;
};

export type VerifyVoiceContext = {
  candidateId: string;
  applicationId: string;
  scenarioId?: string;
  templateId?: string;
  roleFamily?: string;
  sector?: string;
  seniority?: string;
  writtenAnswerSnapshot?: string;
  writtenEvaluationSnapshot?: {
    overallFit?: number;
    segment?: string;
    evidenceConfidence?: string;
    summary?: string;
    detectedSignals?: string[];
    missingSignals?: string[];
    followUpTopics?: string[];
  };
  scenarioTitle?: string;
};

export type VerifyVoiceMockCandidateProfile =
  | "strong"
  | "weak_generic"
  | "mixed"
  | "skipped";
