/**
 * Domain types for the Neda pilot.
 *
 * Tek domain dilini bu modül belirler. Mock data (data/mock), UI bileşenleri
 * (components) ve sayfalar (app) hepsi bu tipleri tüketir.
 *
 * Tasarım kararı:
 * - `Skill` ve `SkillArea` literal union'ları, data dosyalarındaki `as const`
 *   dizilerden türetilir. Bu sayede tek bir kaynak (data) korunur, tipler
 *   buradan birlikte yayınlanır.
 * - Diğer composite tipler (Evaluation, CandidateApplication, ...) burada
 *   doğrudan tanımlıdır.
 */

import type { Skill as _Skill } from "@/data/mock/skills";
import type { SkillArea as _SkillArea } from "@/data/mock/skill-areas";
import type { ScenarioDataPackV1 } from "@/lib/scenario-data-pack";

// ---------- Public aliases (re-exported) ----------

/** Adayın seçebileceği tekil yetenek adı (data/mock/skills'ten türetilir). */
export type Skill = _Skill;

/** Değerlendirme yapılan 8 yetenek alanından biri. */
export type SkillArea = _SkillArea;

// ---------- Primitives ----------

/** Aday deneyim seviyesi. */
export type ExperienceLevel = "Junior" | "Mid" | "Senior";

/** Neda segment harfi (A en güçlü kanıt, D en zayıf). */
export type EvaluationSegment = "A" | "B" | "C" | "D";

/** Adayın sunduğu kanıtların değerlendirme güveni. */
export type EvidenceConfidence = "HIGH" | "MEDIUM" | "LOW";
export type LevelFit =
  | "MATCH"
  | "PARTIAL_MATCH"
  | "OVERQUALIFIED_RISK"
  | "UNDERQUALIFIED_RISK"
  | "NEEDS_VERIFICATION";
export type EvaluationSource =
  | "MANUAL"
  | "DRAFT_HELPER"
  | "RUBRIC_DRAFT"
  | "AI_DRAFT"
  | "ADMIN_EDITED";
export type MiniVerificationPriority = "LOW" | "MEDIUM" | "HIGH";
export type MiniVerificationStatus = "NOT_INVITED" | "INVITED" | "COMPLETED";
export type MiniVerificationResult =
  | "NOT_ASSESSED"
  | "PASSED"
  | "PARTIAL"
  | "FAILED";
export type EnglishRoleFitIntensity = "SHORT" | "STANDARD" | "STRONG";
export type EnglishScoreImpact = "REPORT_ONLY" | "OVERALL_5" | "OVERALL_10";
export type VoiceInterviewLanguageMode =
  | "TURKISH"
  | "TURKISH_PLUS_ONE_ENGLISH"
  | "FULL_ENGLISH";

export type EnglishRoleFitConfig = {
  enabled: boolean;
  useCases: string[];
  intensity: EnglishRoleFitIntensity;
  scoreImpact: EnglishScoreImpact;
  voiceInterviewLanguageMode: VoiceInterviewLanguageMode;
};

export type EnglishRoleFitQuestion = {
  id: string;
  prompt: string;
  purpose: "comprehension" | "technical_clarity" | "professional_tone";
};

export type EnglishRoleFitAnswer = {
  id: string;
  prompt: string;
  answer: string;
};

export type EnglishRoleFitEvaluation = {
  enabled: boolean;
  score: number;
  evidenceConfidence: EvidenceConfidence;
  includedInOverall: boolean;
  scoreImpact: EnglishScoreImpact;
  weightedContribution: number;
  intensity: EnglishRoleFitIntensity;
  useCases: string[];
  dimensions: {
    comprehension: number;
    technicalClarity: number;
    writtenClarity: number;
    roleVocabulary: number;
    professionalTone: number | null;
  };
  summary: string;
  strengths: string[];
  risks: string[];
  verificationNote: string;
  suggestedVoiceQuestion?: string;
};

// ---------- Score primitives ----------

/**
 * Tek bir yetenek alanı için kanıt skoru (0-100).
 * Pratik kullanımda Evaluation.skillAreaScores Record<SkillArea, number> olarak
 * tutulur; bu tip iterasyon/transform sırasında kullanılır.
 */
export type EvaluationScore = {
  area: SkillArea;
  score: number;
};

export type SkillAreaEvaluation = {
  score: number;
  confidence: EvidenceConfidence;
  evidenceNote: string;
};

// ---------- Evaluation ----------

export type Evaluation = {
  segment: EvaluationSegment;
  overallFit: number; // 0-100
  evidenceConfidence: EvidenceConfidence;
  summary: string;
  strengths: string[];
  risks: string[];
  interviewQuestions: string[];
  skillAreaScores: Record<SkillArea, SkillAreaEvaluation | number>;
  nedaCandidateCommentShort: string;
  nedaCandidateCommentDetailed: string;
  targetRoleLevel?: string;
  estimatedCandidateLevel?: string;
  levelFit?: LevelFit;
  seniorityExplanation: string;
  seniorityInterviewCheckpoints: string[];
  scoreBreakdown: {
    technicalScenarioScore?: number;
    skillConsistencyScore?: number;
    githubEvidenceScore?: number;
    motivationScore?: number;
    workStyleScore?: number;
    ownershipScore?: number | null;
    englishFitScore?: number;
  };
  englishEvaluation?: EnglishRoleFitEvaluation;
  ownershipConfidence?: EvidenceConfidence;
  aiUsageDeclared?: string;
  aiUsageExplanation?: string;
  ownershipSummary?: string;
  showAiUsageToCompany: boolean;
  miniVerificationRequired: boolean;
  miniVerificationPriority: MiniVerificationPriority;
  miniVerificationReason: string;
  miniVerificationQuestions: string[];
  miniVerificationStatus: MiniVerificationStatus;
  miniVerificationResult: MiniVerificationResult;
  miniVerificationNote?: string;
  evaluationSource: EvaluationSource;
  evaluationConfigVersion?: string;
  assessmentPromptVersion?: string;
  reportPromptVersion?: string;
  modelName?: string;
};

// ---------- Application (candidate-side input + system evaluation) ----------

export type ScenarioAnswer = {
  problemAnalysis: string;
  debuggingApproach: string;
  proposedSolution: string;
  codeSnippet?: string;
};

export type TechnicalFollowUpAnswers = {
  criticalDecision?: string;
  tradeoffChoice?: string;
  reproductionPlan?: string;
  aiUsage?: string;
};

export type DynamicScenarioAnswer = {
  answerSectionId?: string;
  label: string;
  value: string;
  parts?: Record<string, string>;
};

export type DynamicFollowUpAnswer = {
  question: string;
  answer: string;
};

export type ScenarioMode = "STANDARD_SCENARIO" | "SENIOR_REVIEW_SIMULATION";

export type SeniorReviewCase = {
  caseTitle: string;
  caseContext: string;
  juniorOrMidSolution: {
    authorLevel: "Junior" | "Mid" | string;
    summary: string;
    answerSections: Array<{ label: string; value: string }>;
  };
  knownIssuesForEvaluator: string[];
  reviewInstructions: string[];
};

export type ScenarioPackageApplicationContext = {
  id?: string;
  templateId?: string;
  templateVersion?: string;
  evaluationConfigVersion?: string;
  selectionTags?: string[];
  scenarioMode?: ScenarioMode | string;
  title?: string;
  variant?: string;
  scenarioType?: string;
  difficulty?: string;
  estimatedDurationMinutes?: number;
  rubricProfile?: string;
  companyContext?: string;
  problemContext?: string;
  reportedProblems?: string[];
  candidateTask?: string;
  answerFields?: string[];
  measuredSkillAreas?: string[];
  testedSkills?: string[];
  supportingSkills?: string[];
  expectedStrongSignals?: string[];
  weakSignals?: string[];
  followUpQuestions?: string[];
  companyExplanation?: string;
  seniorReviewCase?: SeniorReviewCase;
  scenarioDataPack?: ScenarioDataPackV1;
  scenarioDataPackVersion?: string;
  scenarioDataPackHash?: string;
  candidateSkillProfile?: CandidateSkillProfile;
  englishRoleFit?: EnglishRoleFitConfig;
  jobAnalysis?: {
    id?: string;
    jobTitle?: string;
    roleFamily?: string;
    seniority?: string;
    companyName?: string;
    sector?: string;
    productType?: string;
    englishModuleEnabled?: boolean;
    englishModuleUseCases?: string[];
    englishModuleIntensity?: EnglishRoleFitIntensity;
    englishScoreImpact?: EnglishScoreImpact;
    voiceInterviewLanguageMode?: VoiceInterviewLanguageMode;
  };
};

export type CandidateSkillProfile = {
  displayedSkillOptions?: Array<{ id: string; label: string }>;
  displayedCoreSkillOptions?: Array<{ id: string; label: string }>;
  displayedSupportingSkillOptions?: Array<{ id: string; label: string }>;
  selectedSkillOptionIds?: string[];
  selectedCandidateSkillOptionIds?: string[];
  selectedCoreSkillOptionIds?: string[];
  selectedSupportingSkillOptionIds?: string[];
  testedSkills: string[];
  selectedMappedTestedSkills?: string[];
  selectedTestedSkills?: string[];
  coreSkillMatchRatio?: number | null;
  coreSkillMatchScore?: number | null;
  coreSkillScoreImpact?: number;
  testedSkillMatchRatio: number | null;
  requiredSkillMatchScore: number | null;
  selectedSupportingSkills?: string[];
  supportingSkills: string[];
  supportingSkillsScored: false;
  scoreImpact?: number;
};

export type ScenarioTemplate = {
  title: string;
  stack: string;
  dataSource: string;
  expectedTime: string;
  description: string;
  reportedProblems: string[];
  expectedFromCandidate: string[];
};

export type GithubProjectEvidence = {
  repoUrl: string;
  note?: string;
};

export type CandidateReferenceSharingConsent =
  | "HIDDEN"
  | "ON_REQUEST"
  | "SHARE_WITH_APPLIED_COMPANIES";

export type CandidateEvidenceReference = {
  id: string;
  fullName: string;
  company?: string;
  title?: string;
  relationship?: string;
  email?: string;
  phone?: string;
  note?: string;
  sharingConsent: CandidateReferenceSharingConsent;
  deletedAt?: string;
};

export type CandidateEvidenceProfile = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  normalizedPhone?: string;
  location?: string;
  preferredWorkModel?: string;
  salaryExpectationMin?: number;
  salaryExpectationMax?: number;
  salaryCurrency?: string;
  salaryVisible: boolean;
  availabilityType?: string;
  availabilityDate?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  projectNote?: string;
  references: CandidateEvidenceReference[];
};

export type WorkStyleScale = 1 | 2 | 3 | 4 | 5;

/**
 * Bir adayın tam başvurusu. Aday tarafı verisi (profil, senaryo, motivasyon)
 * ve sistem değerlendirmesi (evaluation) tek yapıda tutulur.
 */
export type CandidateApplication = {
  id: string;
  userId?: string;
  candidateProfileId?: string;
  applicationSource?: "FIXED_PRODUCT_FRONTEND" | "READY_SCENARIO_PACKAGE" | string;
  scenarioPackageId?: string;
  jobAnalysisId?: string;
  companyProfileId?: string;
  scenarioPackage?: ScenarioPackageApplicationContext;
  dynamicScenarioAnswers?: DynamicScenarioAnswer[];
  dynamicFollowUpAnswers?: DynamicFollowUpAnswer[];
  englishQuestionSet?: EnglishRoleFitQuestion[];
  englishAnswers?: EnglishRoleFitAnswer[];
  fullName: string;
  email: string;
  normalizedEmail?: string;
  phone?: string;
  normalizedPhone?: string;
  candidateEvidenceProfile?: CandidateEvidenceProfile;
  linkedinUrl?: string;
  githubUrl?: string;
  experienceLevel: ExperienceLevel;
  appliedAt: string; // ISO 8601
  selectedSkills: Skill[];
  supportingSkills: Skill[];
  candidateSkillProfile?: CandidateSkillProfile;
  scenario: ScenarioAnswer;
  technicalFollowUp: TechnicalFollowUpAnswers;
  githubProject: GithubProjectEvidence;
  motivation: string;
  workStyleAnswers: Record<string, WorkStyleScale>;
  status: "submitted" | "evaluated" | "ARCHIVED";
  archivedAt?: string;
  archivedBy?: string;
  archiveReason?: string;
  archiveReasonNote?: string;
  excludedFromReevaluation?: boolean;
  isTestApplication?: boolean;
  evaluation: Evaluation;
};

// ---------- Legacy aliases ----------

/**
 * Eski kodun referans verdiği isimler için yumuşak alias'lar.
 * Yeni kod doğrudan public ismi kullanmalı.
 * @deprecated Use `EvaluationSegment`.
 */
export type Segment = EvaluationSegment;

/**
 * @deprecated Use `CandidateApplication`.
 */
export type Candidate = CandidateApplication;
