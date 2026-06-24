import type {
  CandidateApplication,
  Evaluation,
  EvaluationSegment,
  EvidenceConfidence,
} from "@/types";

export type NarrativeLens =
  | "strong_consistent"
  | "strong_but_verify"
  | "general_awareness_limited_depth"
  | "short_but_precise"
  | "long_but_low_evidence"
  | "hidden_potential"
  | "low_fit";

export type ListPriority =
  | "very_strong_candidate"
  | "priority_candidate"
  | "worth_reviewing"
  | "reserve_pool"
  | "low_priority";

export type InterviewAction =
  | "interview_now"
  | "verify_in_interview"
  | "verify_voice_pending"
  | "request_more_evidence"
  | "hold";

export type HumanReportLayerShortAnswerCalibration = {
  overallAnswerClass?: string;
  evidenceDensityOverall?: string;
  shortButStrongDetected?: boolean;
  longButGenericDetected?: boolean;
  hardTechnicalAnchorCount?: number;
  scoreCapsApplied?: boolean;
  scoreCapReason?: string;
  followUpSeverity?: string;
};

export type NedaHumanReportInput = {
  applicationId?: string;
  candidateId?: string;
  candidateAnswers?: string[];
  technicalAnswerSnippets?: HumanReportAnswerSnippet[];
  followUpAnswerSnippets?: HumanReportAnswerSnippet[];
  githubProjectNote?: string;
  githubRepoUrl?: string;
  selectedCoreSkillOptionIds?: string[];
  selectedSupportingSkillOptionIds?: string[];
  selectedMappedTestedSkills?: string[];
  selectedSupportingSkills?: string[];
  coreSkillMatchRatio?: number | null;
  aiUsageDeclared?: boolean | "unknown";
  aiUsageExplanation?: string;
  scenarioMetadata?: CandidateApplication["scenarioPackage"];
  roleFamily?: string;
  sector?: string;
  seniority?: string;
  scenarioDifficulty?: string;
  scenarioType?: string;
  analysisDepth?: string;
  scenarioMode?: string;

  companyEvaluationPriorities?: string[];
  mustHaveSkills?: string[];
  niceToHaveSkills?: string[];
  roleCriticality?: string;

  scoringResult?: Evaluation;
  overallFit: number;
  segment: EvaluationSegment;
  evidenceConfidence: EvidenceConfidence;
  insufficientTechnicalEvidence?: boolean;
  technicalScenarioInvalidReason?: string;

  seniorScoreBreakdown?: Record<string, unknown>;
  skillAreaScores?: Evaluation["skillAreaScores"];
  shortAnswerCalibration?: HumanReportLayerShortAnswerCalibration;
  capsApplied?: Array<{ reason?: string } | string>;
  longGenericCapApplied?: boolean;
  weakMixedGenericCapApplied?: boolean;

  strongSignals: string[];
  weakSignals: string[];
  missingSignals: string[];
  detectedRisks: string[];

  answerCompleteness?: string;
  questionLevelAnalyses?: unknown[];
  evidenceTypesDetected?: string[];

  ownershipResult?: string;
  motivationResult?: string;
  githubEvidenceResult?: string;
  technicalDecisionTendency?: string;

  miniVerification?: {
    required?: boolean;
    reason?: string;
    questions?: string[];
  };
  verifyVoiceResult?: unknown;

  verificationPolicy?: string;
  verifyVoiceStatus?: string;
  verifyVoiceRequiredReason?: string;

  expectedSeniorityStandard?: string;
  candidateLevelExpectationMatch?: string;

  overclaimGuards?: string[];
  doNotOverclaimRules?: string[];
};

export type SegmentReasoning = {
  segment: EvaluationSegment;
  summary: string;
  supportingEvidence: string[];
  limitingFactors: string[];
  interpretation: string;
};

export type SelectionReasoning = {
  selectedForShortlist?: boolean;
  reason: string;
  comparedToCandidatePool?: string;
  whyWorthReviewing?: string;
};

export type InterviewQuestionSource =
  | "technical_answer"
  | "follow_up"
  | "github_project"
  | "skill_profile"
  | "missing_signal"
  | "weak_signal"
  | "ownership"
  | "scenario_fallback";

export type InterviewQuestionAnchorType =
  | "technical_answer"
  | "debugging"
  | "solution"
  | "follow_up"
  | "github_project"
  | "weak_signal"
  | "missing_signal"
  | "ownership"
  | "skill_profile"
  | "ai_usage"
  | "scenario_context";

export type InterviewQuestionCard = {
  id: string;
  category: string;
  question: string;
  why: string;
  signal: string;
  anchor?: string;
  anchorType?: InterviewQuestionAnchorType;
  source: InterviewQuestionSource;
};

export type InterviewQuestionSet = {
  primaryQuestions: InterviewQuestionCard[];
  deepDiveQuestions: InterviewQuestionCard[];
};

export type HumanReportAnswerSnippet = {
  label: string;
  value: string;
};

export type NedaHumanReportLayerOutput = {
  primaryNarrativeLens: NarrativeLens;
  secondaryNarrativeLens?: NarrativeLens;
  insufficientTechnicalEvidence?: boolean;
  humanSummary: string;
  thinkingStyle: string;
  positiveSignals: string[];
  mainRisks: string[];
  firstVerificationPoint: string;
  recommendedInterviewQuestions: string[];
  interviewQuestionSet?: InterviewQuestionSet;
  voiceInterviewContext: string;
  doNotOverclaim: string[];
  segmentReasoning: SegmentReasoning;
  selectionReasoning: SelectionReasoning;
  finalRecommendationReasoning: string;
  finalRecommendation: {
    listPriority: ListPriority;
    interviewAction: InterviewAction;
    reason: string;
    primaryDrivers: string[];
    limitingFactors: string[];
    suggestedNextAction: string;
  };
};
