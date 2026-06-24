/**
 * Aday raporu — paylaşılan tip ve sabitler (leaf modül).
 *
 * Yalnızca tip kaynaklarına bağlıdır; hiçbir bileşene/builder'a bağlı değildir.
 * Ana rapor dosyası ve bölünmüş alt bileşenler buradan import eder
 * (döngüsel bağımlılığı önlemek için tek yönlü).
 */
import type { SafeAiNarrativeDebugInfo } from "@/lib/neda-human-report/ai-narrative/debug";
import type { NedaHumanReportLayerOutput } from "@/lib/neda-human-report/types";
import type {
  CandidateReferenceDisclosure,
  CandidateReferenceDisclosureAudience,
} from "@/lib/candidate-evidence-profile";
import type {
  CandidateApplication,
  EvidenceConfidence,
  ScenarioTemplate,
} from "@/types";

export const PRIMARY_INTERVIEW_QUESTION_COUNT = 3;
export const TARGET_INTERVIEW_QUESTION_COUNT = 8;
export const MAX_DECISION_ROADMAP_STEPS = 6;

export type CandidateReportViewMode = "summary" | "technical";

export type CandidateReportRedesignProps = {
  candidate: CandidateApplication;
  scenarioTemplate: ScenarioTemplate;
  humanReport: NedaHumanReportLayerOutput | null;
  aiNarrativeDebug?: SafeAiNarrativeDebugInfo | null;
  viewMode?: "summary" | "technical";
  reportBaseHref?: string;
  referenceDetailAudience?: CandidateReferenceDisclosureAudience;
};

export type ScoreBar = {
  type: "score";
  group: "technical" | "supporting";
  label: string;
  value: number;
  note?: string;
};

export type ScoreStatus = {
  type: "status";
  group: "supporting";
  label: string;
  status: string;
  note: string;
};

export type ScoreMapItem = ScoreBar | ScoreStatus;

export type DecisionBadgeModel = {
  label: string;
  variant: "success" | "warning" | "danger" | "info" | "muted" | "outline";
  icon:
    | "technical"
    | "confidence"
    | "source"
    | "project"
    | "guardrail"
    | "voice"
    | "skill"
    | "ai"
    | "ownership"
    | "english";
};

export type ThirtySecondDecisionSummaryModel = {
  recommendation: string;
  whyLabel: string;
  why: string;
  risk: string;
  firstVerification: string;
  evidence: string;
};

export type DecisionIndicatorModel = {
  label: string;
  value: string;
  detail: string;
  tone: "success" | "info" | "warning" | "danger" | "muted";
};

export type ProfileFitSummaryModel = {
  evidenceItems: string[];
  openItems: string[];
  links: Array<{ label: string; href: string }>;
  referenceDisclosure: CandidateReferenceDisclosure;
};

export type DecisionRoadmapStep = {
  key: string;
  title: string;
  value: string;
  note: string;
  icon: DecisionBadgeModel["icon"];
  variant: DecisionBadgeModel["variant"];
  priority: number;
};

export type InterviewQuestionCategory =
  | "Doğru kaynak"
  | "Doğru kaynak / kayıt kararı"
  | "Teknik kanıt sırası"
  | "Production risk"
  | "Production risk / guardrail"
  | "Frontend state güvenliği"
  | "Request/state sırası"
  | "UI veri tutarlılığı"
  | "Loading/error state doğrulama"
  | "Reconciliation"
  | "Reconciliation / kalıcı doğrulama"
  | "Gerçek proje / GitHub"
  | "Gerçek proje / GitHub doğrulama"
  | "Trade-off"
  | "Trade-off / karar gerekçesi"
  | "Ownership"
  | "Ownership / cevabı sahiplenme"
  | "Test / kalite"
  | "Test / kalite kanıtı"
  | "AI kullanım sahiplenmesi"
  | "Skill match doğrulama"
  | "Temel doğrulama"
  | "Kanıt eksikliği"
  | "Canlı doğrulama";

export type QuestionCardModel = {
  text: string;
  category: InterviewQuestionCategory;
  reason: string;
  signals: string[];
};

export type QuestionContext = {
  searchText: string;
  isPaymentState: boolean;
  isPermissionState: boolean;
  isTelecomState: boolean;
  isInventoryState: boolean;
  isStateConsistency: boolean;
  needsProjectProof: boolean;
};

export type SkillAreaScoreRow = {
  key: string;
  label: string;
  score: number;
  confidence: EvidenceConfidence;
  evidenceNote: string;
  unmeasured: boolean;
};
