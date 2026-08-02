import type { PublicCandidateSkillOption } from "@/data/mock/candidate-skill-options";
import type { ScenarioArtifact } from "@/lib/scenario-work-pack";

/** Kept in lockstep with the canonical scenario artifact schema. */
export type CandidateArtifactType = ScenarioArtifact["type"];

export type CandidateResponseMode =
  | "text"
  | "structured_text"
  | "code"
  | "sql"
  | "code_and_explanation"
  | "sql_and_findings"
  | "test_plan"
  | "api_design"
  | "ui_decision"
  | "architecture_explanation"
  | "diagnosis_and_recommendation"
  | "product_decision"
  | "checklist"
  | "issue_evidence_recommendation"
  | "conversation_annotation"
  | "response_quality_review"
  | "safety_bias_review"
  | "prompt_rewrite_with_rationale"
  | "rubric_review";

/**
 * Candidate-visible artifact transport. `content` remains semantically
 * unchanged in this P0; the server projector still verifies that it is plain
 * JSON and never forwards the enclosing internal artifact object.
 */
export type CandidateArtifactDto = {
  id: string;
  type: CandidateArtifactType;
  subtype: string;
  title: string;
  description: string;
  fileName?: string;
  languageOrFormat: string;
  downloadable: boolean;
  candidateVisible: true;
  /** Legacy packages may omit the server-owned tier and render as core. */
  evidenceTier?: "core" | "supporting";
  content: unknown;
};

export type CandidateAnswerSectionDto = {
  id: string;
  title: string;
  prompt: string;
  responseMode: CandidateResponseMode;
  expectedResponseParts: string[];
  relevantArtifactIds: string[];
  required: boolean;
  estimatedMinutes: number;
};

export type CandidateOwnershipPromptDto = {
  id: string;
  prompt: string;
};

export type CandidateScenarioWorkPackDto = {
  durationMinutes: number;
  title: string;
  description: string;
  syntheticDataNotice: string;
  candidateBrief: {
    problem: string;
    task: string;
    expectedDeliverables: string[];
  };
  artifacts: CandidateArtifactDto[];
  answerSections: CandidateAnswerSectionDto[];
  ownershipPrompts: CandidateOwnershipPromptDto[];
  reportedObservations?: string[];
};

export type CandidateScenarioPackageDto = {
  scenarioPackageId: string;
  scenarioMode: string;
  title: string;
  scenarioType: string;
  difficulty: string;
  assessmentDurationMinutes: number | null;
  problemContext: string;
  reportedProblemJson: string[];
  candidateTask: string;
  answerFieldsJson: string[];
  followUpQuestionsJson: string[];
  candidateCoreSkillOptionsJson: PublicCandidateSkillOption[];
  candidateSupportingSkillOptionsJson: PublicCandidateSkillOption[];
  job: {
    title: string;
    roleFamily: string;
    seniority: string;
    companyName: string;
    englishAssessmentMode: "disabled" | "report_only" | "active";
    englishModuleEnabled: boolean;
    englishModuleUseCases: string[];
    englishModuleIntensity: "SHORT" | "STANDARD" | "STRONG";
    englishScoreImpact: "REPORT_ONLY" | "OVERALL_5" | "OVERALL_10";
    voiceInterviewLanguageMode:
      | "TURKISH"
      | "TURKISH_PLUS_ONE_ENGLISH"
      | "FULL_ENGLISH";
  };
  assessment?: CandidateScenarioWorkPackDto;
  presentation: {
    answerHeading: string;
    answerDescription: string;
    scenarioRelevanceText: string;
  };
};
