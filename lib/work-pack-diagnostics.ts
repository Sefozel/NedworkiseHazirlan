export const WORK_PACK_OUTCOMES = [
  "VALID",
  "REPAIRED",
  "DEGRADED_UNREPAIRED",
  "BLOCKED_UNSAFE",
  "UNRENDERABLE",
] as const;

export type WorkPackOutcome = (typeof WORK_PACK_OUTCOMES)[number];

export const WORK_PACK_PIPELINE_STAGES = [
  "AI_GENERATION",
  "STRUCTURAL_PARSE",
  "CANDIDATE_SAFETY_VALIDATION",
  "DETERMINISTIC_EVALUATOR_VALIDATION",
  "AI_SEMANTIC_REVIEW",
  "AI_REPAIR",
  "REPAIR_MERGE",
  "POST_REPAIR_CANONICALIZATION",
  "FINAL_VALIDATION",
  "PREVIEW",
  "STAGING",
  "PERSISTENCE",
] as const;

export type WorkPackPipelineStage =
  (typeof WORK_PACK_PIPELINE_STAGES)[number];

export type WorkPackIssueOriginStage =
  | WorkPackPipelineStage
  | "VALIDATOR_RULE"
  | "REPAIR_PIPELINE";

export type WorkPackIssueSeverity = "warning" | "error" | "fatal";
export type WorkPackRepairProgress = "NONE" | "PARTIAL" | "COMPLETE";
export type WorkPackPhaseStatus =
  | "completed"
  | "warning"
  | "failed"
  | "skipped";

export type WorkPackIssueDiagnostic = {
  originStage: WorkPackIssueOriginStage;
  detectedStage: WorkPackPipelineStage;
  code: string;
  severity: WorkPackIssueSeverity;
  target: string;
  message: string;
  resolved: boolean;
  resolutionStage: WorkPackPipelineStage | null;
  resolutionSummary: string | null;
  /** The issue still blocks candidate publication but was omitted from a company/admin-only preview. */
  previewRedacted?: boolean;
};

export type WorkPackPreviewRedaction = {
  artifactId: string;
  field: "candidateDescription";
  reasonCode: string;
  artifactTitle: string;
};

export type WorkPackPresentationRepairAttempt = {
  artifactId: string;
  field: "candidateDescription";
  expectedOriginalTextHash: string;
  actualOriginalTextHash: string | null;
  replacementTextHash: string | null;
  initialText: string | null;
  repairReplacement: string | null;
  validationResult: "APPLIED" | "REJECTED";
  repairApplied: boolean;
  rejectionReason: string | null;
  redactedInCompanyPreview: boolean;
};

export type WorkPackPhaseDiagnostic = {
  stage: WorkPackPipelineStage;
  status: WorkPackPhaseStatus;
  label: string;
  summary: string;
};

export type WorkPackCandidateSafePreview = {
  version: "work-pack-degraded-preview-v1";
  title: string;
  durationMinutes: number;
  syntheticDataNotice: string;
  candidateBrief: {
    problem: string;
    task: string;
    expectedDeliverables: string[];
  };
  artifacts: Array<{
    id: string;
    type: string;
    subtype: string;
    title: string;
    description?: string;
    fileName?: string;
    languageOrFormat: string;
    downloadable: boolean;
    candidateVisible: true;
    evidenceTier?: "core" | "supporting";
    content: unknown;
  }>;
  questions: Array<{
    id: string;
    title: string;
    prompt: string;
    responseMode: string;
    expectedResponseParts: string[];
    relevantArtifactIds: string[];
    required: boolean;
    estimatedMinutes: number;
  }>;
  ownershipPrompts: Array<{
    id: string;
    prompt: string;
  }>;
};

export type WorkPackOutputStages = {
  initialAiOutput?: unknown;
  initialValidation?: unknown;
  repairRequest?: unknown;
  repairResponse?: unknown;
  repairMergeResult?: unknown;
  finalValidation?: unknown;
  finalUsedPreviewOutput?: WorkPackCandidateSafePreview;
};

export type WorkPackDiagnosticsSnapshot = {
  outcome: WorkPackOutcome;
  issues: WorkPackIssueDiagnostic[];
  originalIssues: WorkPackIssueDiagnostic[];
  resolvedIssues: WorkPackIssueDiagnostic[];
  remainingIssues: WorkPackIssueDiagnostic[];
  introducedIssues: WorkPackIssueDiagnostic[];
  timeline: WorkPackPhaseDiagnostic[];
  initialOutputAvailable: boolean;
  repairAttempted: boolean;
  repairResponseAvailable: boolean;
  repairApplied: boolean;
  repairProgress: WorkPackRepairProgress;
  finalPreviewAvailable: boolean;
  originalIssueCount: number;
  resolvedIssueCount: number;
  remainingIssueCount: number;
  introducedIssueCount: number;
  remainingIssueCodes: string[];
  candidateSafePreviewBuilt: boolean;
  candidatePublishable: boolean;
  automatedEvaluationEnabled: boolean;
  scenarioPackageReady: boolean;
  previewRedactionCount: number;
  previewRedactions: WorkPackPreviewRedaction[];
  presentationRepairAttempts: WorkPackPresentationRepairAttempt[];
  previewFailureReason: string | null;
  stages: WorkPackOutputStages;
};

export type CompanyWorkPackIssueSummary = Omit<
  WorkPackIssueDiagnostic,
  "target" | "resolutionSummary"
>;

export type CompanyWorkPackDegradedView = {
  status: "DEGRADED_UNREPAIRED";
  workPackBuilt: true;
  candidateSafePreviewBuilt: true;
  candidatePublishable: false;
  automatedEvaluationEnabled: false;
  scenarioPackageReady: false;
  initialAiOutputAvailable: boolean;
  repairAttempted: boolean;
  repairResponseAvailable: boolean;
  repairApplied: boolean;
  repairProgress: WorkPackRepairProgress;
  finalPreviewAvailable: true;
  originalIssueCount: number;
  resolvedIssueCount: number;
  remainingIssueCount: number;
  introducedIssueCount: number;
  remainingIssueCodes: string[];
  previewRedactionCount?: number;
  previewRedactions?: WorkPackPreviewRedaction[];
  issues: CompanyWorkPackIssueSummary[];
  timeline: WorkPackPhaseDiagnostic[];
  preview: WorkPackCandidateSafePreview;
};

export type CompanyWorkPackBlockedView = {
  status: "BLOCKED_UNSAFE" | "UNRENDERABLE";
  workPackBuilt: boolean;
  candidateSafePreviewBuilt: false;
  candidatePublishable: false;
  automatedEvaluationEnabled: false;
  scenarioPackageReady: false;
  initialAiOutputAvailable: boolean;
  repairAttempted: boolean;
  repairResponseAvailable: boolean;
  repairApplied: boolean;
  repairProgress: "NONE" | "PARTIAL";
  finalPreviewAvailable: false;
  originalIssueCount: number;
  resolvedIssueCount: number;
  remainingIssueCount: number;
  introducedIssueCount: number;
  remainingIssueCodes: string[];
  previewRedactionCount?: 0;
  previewRedactions?: [];
  issues: CompanyWorkPackIssueSummary[];
  timeline: WorkPackPhaseDiagnostic[];
  previewFailureReason: string;
};

export type CompanyWorkPackDiagnosticsView =
  | CompanyWorkPackDegradedView
  | CompanyWorkPackBlockedView;

const PHASE_LABELS: Record<WorkPackPipelineStage, string> = {
  AI_GENERATION: "AI üretimi",
  STRUCTURAL_PARSE: "Yapısal kontrol",
  CANDIDATE_SAFETY_VALIDATION: "Candidate güvenlik kontrolü",
  DETERMINISTIC_EVALUATOR_VALIDATION: "Evaluator kontrolü",
  AI_SEMANTIC_REVIEW: "AI semantik inceleme",
  AI_REPAIR: "Repair",
  REPAIR_MERGE: "Repair merge",
  POST_REPAIR_CANONICALIZATION: "Repair sonrası canonicalization",
  FINAL_VALIDATION: "Final kontrol",
  PREVIEW: "Önizleme sonucu",
  STAGING: "Staging",
  PERSISTENCE: "Persistence",
};

const EVALUATOR_MESSAGE_BY_CODE: Readonly<Record<string, string>> = {
  EVALUATOR_RUBRIC_CAPABILITY_MISMATCH:
    "Bir rubric kriteri, sorunun ölçüm sözleşmesi dışındaki bir yeteneğe bağlandı.",
  EVALUATOR_RUBRIC_CONTRADICTION:
    "Güçlü ve diskalifiye edici evaluator sinyalleri deterministik kural tarafından çelişkili bulundu.",
  EVALUATOR_DISQUALIFIER_POLARITY_INVALID:
    "Diskalifiye edici evaluator sinyalinin kutbu deterministik kural tarafından güvenli bulunmadı.",
  EVALUATOR_REPAIR_NO_PROGRESS:
    "AI repair denemesi hedef evaluator sorunlarından hiçbirini çözemedi.",
};

export function classifyWorkPackIssueDisposition(input: {
  issues: readonly Pick<
    WorkPackIssueDiagnostic,
    "code" | "resolved" | "severity" | "previewRedacted"
  >[];
  structuralParseSucceeded: boolean;
  candidateSafetyPassed: boolean;
  candidateRenderable: boolean;
  candidateSafePreviewBuilt: boolean;
  repairApplied?: boolean;
}): WorkPackOutcome {
  if (!input.structuralParseSucceeded) return "UNRENDERABLE";
  if (!input.candidateSafetyPassed) return "BLOCKED_UNSAFE";
  if (!input.candidateRenderable) return "UNRENDERABLE";

  const unresolved = input.issues.filter((issue) => !issue.resolved);
  if (unresolved.length === 0) {
    return input.repairApplied ? "REPAIRED" : "VALID";
  }
  if (
    input.candidateSafePreviewBuilt &&
    unresolved.every(
      (issue) =>
        issue.severity === "warning" ||
        issue.previewRedacted === true ||
        isSoftEvaluatorIssueCode(issue.code)
    )
  ) {
    return "DEGRADED_UNREPAIRED";
  }
  return "BLOCKED_UNSAFE";
}

export function isSoftEvaluatorIssueCode(code: string) {
  return code === "EVALUATOR_REPAIR_NO_PROGRESS" || code.startsWith("EVALUATOR_");
}

export function buildEvaluatorIssueDiagnostic(input: {
  code: string;
  safeMessage?: string;
  questionId?: string | null;
  criterionId?: string | null;
}): WorkPackIssueDiagnostic {
  const noProgress = input.code === "EVALUATOR_REPAIR_NO_PROGRESS";
  const validatorRule =
    input.code === "EVALUATOR_RUBRIC_CONTRADICTION" ||
    input.code === "EVALUATOR_DISQUALIFIER_POLARITY_INVALID";
  return {
    originStage: noProgress
      ? "AI_REPAIR"
      : validatorRule
        ? "VALIDATOR_RULE"
        : "AI_GENERATION",
    detectedStage: noProgress
      ? "FINAL_VALIDATION"
      : "DETERMINISTIC_EVALUATOR_VALIDATION",
    code: input.code,
    severity: "warning",
    target: evaluatorIssueTarget(input),
    message:
      EVALUATOR_MESSAGE_BY_CODE[input.code] ??
      input.safeMessage ??
      "Evaluator sözleşmesinde çözülemeyen bir semantik sorun bulundu.",
    resolved: false,
    resolutionStage: null,
    resolutionSummary: null,
  };
}

export function buildDegradedWorkPackDiagnostics(input: {
  issues: WorkPackIssueDiagnostic[];
  originalIssues?: WorkPackIssueDiagnostic[];
  resolvedIssues?: WorkPackIssueDiagnostic[];
  remainingIssues?: WorkPackIssueDiagnostic[];
  introducedIssues?: WorkPackIssueDiagnostic[];
  stages: WorkPackOutputStages;
  repairAttempted: boolean;
  repairApplied: boolean;
  repairProgress?: WorkPackRepairProgress;
  structuralParseSucceeded?: boolean;
  candidateSafetyPassed?: boolean;
  candidateRenderable?: boolean;
  previewFailureReason?: string | null;
  previewRedactions?: WorkPackPreviewRedaction[];
  presentationRepairAttempts?: WorkPackPresentationRepairAttempt[];
}): WorkPackDiagnosticsSnapshot {
  const preview = input.stages.finalUsedPreviewOutput;
  const resolved =
    input.resolvedIssues ?? input.issues.filter((issue) => issue.resolved);
  const unresolved =
    input.remainingIssues ?? input.issues.filter((issue) => !issue.resolved);
  const introduced = input.introducedIssues ?? [];
  const original = input.originalIssues ?? [
    ...resolved,
    ...unresolved.filter(
      (issue) => !introduced.some((candidate) => sameIssue(candidate, issue))
    ),
  ];
  const repairProgress =
    input.repairProgress ??
    (resolved.length === 0
      ? "NONE"
      : unresolved.length + introduced.length === 0
        ? "COMPLETE"
        : "PARTIAL");
  const outcome = classifyWorkPackIssueDisposition({
    issues: [...unresolved, ...introduced],
    structuralParseSucceeded:
      input.structuralParseSucceeded ?? Boolean(input.stages.initialAiOutput),
    candidateSafetyPassed:
      input.candidateSafetyPassed ?? Boolean(preview),
    candidateRenderable: input.candidateRenderable ?? Boolean(preview),
    candidateSafePreviewBuilt: Boolean(preview),
    repairApplied: input.repairApplied,
  });
  const repairResponseAvailable = input.stages.repairResponse !== undefined;
  return {
    outcome,
    issues: [...resolved, ...unresolved, ...introduced],
    timeline: buildPhaseTimeline({
      outcome,
      repairAttempted: input.repairAttempted,
      repairResponseAvailable,
      repairApplied: input.repairApplied,
      repairProgress,
      resolvedIssueCount: resolved.length,
      remainingIssueCount: unresolved.length + introduced.length,
      previewAvailable: Boolean(preview),
      previewRedactionCount: input.previewRedactions?.length ?? 0,
    }),
    originalIssues: original,
    resolvedIssues: resolved,
    remainingIssues: unresolved,
    introducedIssues: introduced,
    initialOutputAvailable: input.stages.initialAiOutput !== undefined,
    repairAttempted: input.repairAttempted,
    repairResponseAvailable,
    repairApplied: input.repairApplied,
    repairProgress,
    finalPreviewAvailable: Boolean(preview),
    originalIssueCount: original.length,
    resolvedIssueCount: resolved.length,
    remainingIssueCount: unresolved.length + introduced.length,
    introducedIssueCount: introduced.length,
    remainingIssueCodes: uniqueStrings(
      [...unresolved, ...introduced].map((issue) => issue.code)
    ),
    candidateSafePreviewBuilt: Boolean(preview),
    candidatePublishable: false,
    automatedEvaluationEnabled: false,
    scenarioPackageReady: false,
    previewRedactionCount: input.previewRedactions?.length ?? 0,
    previewRedactions: (input.previewRedactions ?? []).map((redaction) => ({
      ...redaction,
    })),
    presentationRepairAttempts: (
      input.presentationRepairAttempts ?? []
    ).map((attempt) => ({ ...attempt })),
    previewFailureReason:
      input.previewFailureReason ??
      (preview
        ? null
        : outcome === "UNRENDERABLE"
          ? "Zorunlu Work-pack çıktısı render edilemedi."
          : "Candidate-safe projection oluşturulamadı."),
    stages: input.stages,
  };
}

export function toCompanyWorkPackDegradedView(
  diagnostics: WorkPackDiagnosticsSnapshot
): CompanyWorkPackDegradedView | null {
  const preview = diagnostics.stages.finalUsedPreviewOutput;
  if (diagnostics.outcome !== "DEGRADED_UNREPAIRED" || !preview) return null;
  return {
    status: "DEGRADED_UNREPAIRED",
    workPackBuilt: true,
    candidateSafePreviewBuilt: true,
    candidatePublishable: false,
    automatedEvaluationEnabled: false,
    scenarioPackageReady: false,
    initialAiOutputAvailable: diagnostics.initialOutputAvailable,
    repairAttempted: diagnostics.repairAttempted,
    repairResponseAvailable: diagnostics.repairResponseAvailable,
    repairApplied: diagnostics.repairApplied,
    repairProgress: diagnostics.repairProgress,
    finalPreviewAvailable: true,
    originalIssueCount: diagnostics.originalIssueCount,
    resolvedIssueCount: diagnostics.resolvedIssueCount,
    remainingIssueCount: diagnostics.remainingIssueCount,
    introducedIssueCount: diagnostics.introducedIssueCount,
    remainingIssueCodes: [...diagnostics.remainingIssueCodes],
    previewRedactionCount: diagnostics.previewRedactionCount,
    previewRedactions: diagnostics.previewRedactions.map((redaction) => ({
      ...redaction,
    })),
    issues: diagnostics.issues.map(
      ({ target: _target, resolutionSummary: _resolutionSummary, ...issue }) =>
        issue
    ),
    timeline: diagnostics.timeline.map((phase) => ({ ...phase })),
    preview,
  };
}

export function toCompanyWorkPackDiagnosticsView(
  diagnostics: WorkPackDiagnosticsSnapshot
): CompanyWorkPackDiagnosticsView | null {
  const degraded = toCompanyWorkPackDegradedView(diagnostics);
  if (degraded) return degraded;
  if (
    diagnostics.outcome !== "BLOCKED_UNSAFE" &&
    diagnostics.outcome !== "UNRENDERABLE"
  ) {
    return null;
  }
  return {
    status: diagnostics.outcome,
    workPackBuilt: diagnostics.initialOutputAvailable,
    candidateSafePreviewBuilt: false,
    candidatePublishable: false,
    automatedEvaluationEnabled: false,
    scenarioPackageReady: false,
    initialAiOutputAvailable: diagnostics.initialOutputAvailable,
    repairAttempted: diagnostics.repairAttempted,
    repairResponseAvailable: diagnostics.repairResponseAvailable,
    repairApplied: diagnostics.repairApplied,
    repairProgress:
      diagnostics.repairProgress === "COMPLETE"
        ? "PARTIAL"
        : diagnostics.repairProgress,
    finalPreviewAvailable: false,
    originalIssueCount: diagnostics.originalIssueCount,
    resolvedIssueCount: diagnostics.resolvedIssueCount,
    remainingIssueCount: diagnostics.remainingIssueCount,
    introducedIssueCount: diagnostics.introducedIssueCount,
    remainingIssueCodes: [...diagnostics.remainingIssueCodes],
    previewRedactionCount: 0,
    previewRedactions: [],
    issues: diagnostics.issues.map(
      ({ target: _target, resolutionSummary: _resolutionSummary, ...issue }) =>
        issue
    ),
    timeline: diagnostics.timeline.map((phase) => ({ ...phase })),
    previewFailureReason:
      diagnostics.previewFailureReason ??
      "Candidate-safe önizleme oluşturulamadı.",
  };
}

export function degradedWorkPackHttpResult(
  view: CompanyWorkPackDegradedView
) {
  return {
    status: 200,
    body: {
      ok: true as const,
      ...view,
    },
  };
}

export function extractLatestCompanyWorkPackDegradedView(
  events: readonly unknown[]
): CompanyWorkPackDegradedView | null {
  for (const event of events) {
    const candidate = readPath(event, [
      "systemOutput",
      "uiFieldValues",
      "workPackDegradedCompanyView",
    ]);
    if (isCompanyWorkPackDegradedView(candidate)) return candidate;
  }
  return null;
}

export function extractLatestCompanyWorkPackDiagnosticsView(
  events: readonly unknown[]
): CompanyWorkPackDiagnosticsView | null {
  for (const event of events) {
    const candidate =
      readPath(event, [
        "systemOutput",
        "uiFieldValues",
        "workPackDiagnosticsCompanyView",
      ]) ??
      readPath(event, [
        "systemOutput",
        "uiFieldValues",
        "workPackDegradedCompanyView",
      ]);
    if (isCompanyWorkPackDiagnosticsView(candidate)) return candidate;
  }
  return null;
}

export function workPackPhaseLabel(stage: WorkPackPipelineStage) {
  return PHASE_LABELS[stage];
}

function buildPhaseTimeline(input: {
  outcome: WorkPackOutcome;
  repairAttempted: boolean;
  repairResponseAvailable: boolean;
  repairApplied: boolean;
  repairProgress: WorkPackRepairProgress;
  resolvedIssueCount: number;
  remainingIssueCount: number;
  previewAvailable: boolean;
  previewRedactionCount: number;
}): WorkPackPhaseDiagnostic[] {
  const degraded = input.outcome === "DEGRADED_UNREPAIRED";
  return [
    phase("AI_GENERATION", "completed", "İlk AI çıktısı alındı."),
    phase("STRUCTURAL_PARSE", "completed", "Çıktı strict schema ile ayrıştırıldı."),
    phase(
      "CANDIDATE_SAFETY_VALIDATION",
      input.previewRedactionCount > 0
        ? "warning"
        : input.previewAvailable
          ? "completed"
          : "failed",
      input.previewAvailable
        ? input.previewRedactionCount > 0
          ? `${input.previewRedactionCount} materyal açıklaması yalnız şirket/admin önizlemesinden çıkarıldı; candidate yayın sınırı kapalı kaldı.`
          : "Candidate güvenlik ve görünürlük sınırı geçti."
        : "Candidate-safe projection oluşturulamadı."
    ),
    phase(
      "DETERMINISTIC_EVALUATOR_VALIDATION",
      input.remainingIssueCount > 0 ? "warning" : "completed",
      input.remainingIssueCount > 0
        ? "Final issue setinde çözülmemiş validation sorunları bulundu."
        : "Evaluator kontrolü tamamlandı."
    ),
    phase(
      "AI_SEMANTIC_REVIEW",
      "skipped",
      "AI semantik inceleme Faz 2 için ayrılmıştır."
    ),
    phase(
      "AI_REPAIR",
      !input.repairAttempted
        ? "skipped"
        : input.repairResponseAvailable
          ? input.repairProgress === "COMPLETE"
            ? "completed"
            : "warning"
          : "failed",
      !input.repairAttempted
        ? "Repair gerekmedi."
        : input.repairResponseAvailable
          ? input.repairProgress === "PARTIAL"
            ? `Repair ${input.resolvedIssueCount} sorunu çözdü; ${input.remainingIssueCount} sorun kaldı.`
            : input.repairProgress === "COMPLETE"
              ? `Repair ${input.resolvedIssueCount} sorunun tamamını çözdü.`
              : "Repair yanıtı alındı ancak bir original issue çözülmedi."
          : "Repair yanıtı alınamadı."
    ),
    phase(
      "REPAIR_MERGE",
      !input.repairAttempted
        ? "skipped"
        : input.repairApplied
          ? "completed"
          : "warning",
      input.repairApplied
        ? "Issue-owned repair değişiklikleri uygulandı."
        : "Repair hedef issue setinde ilerleme sağlamadı."
    ),
    phase(
      "POST_REPAIR_CANONICALIZATION",
      !input.repairAttempted
        ? "skipped"
        : input.repairApplied
          ? "completed"
          : "warning",
      input.repairApplied
        ? "Patched Work-pack canonicalization, candidate projection ve question-evidence closure zincirinden yeniden geçirildi."
        : "Post-repair canonicalization güvenli bir patch üzerinde tamamlanamadı."
    ),
    phase(
      "FINAL_VALIDATION",
      degraded
        ? "warning"
        : input.outcome === "BLOCKED_UNSAFE" ||
            input.outcome === "UNRENDERABLE"
          ? "failed"
          : "completed",
      degraded
        ? input.previewRedactionCount > 0
          ? "Final kontrolde candidate presentation sorunu devam ediyor; yalnız redacted şirket/admin önizlemesi kullanılabilir."
          : "Final kontrolde evaluator sorunları devam ediyor."
        : input.outcome === "BLOCKED_UNSAFE" ||
            input.outcome === "UNRENDERABLE"
          ? "Final kontrolde hard blocker kaldı."
          : "Final kontrol tamamlandı."
    ),
    phase(
      "PREVIEW",
      input.previewAvailable ? "completed" : "failed",
      input.previewAvailable
        ? input.previewRedactionCount > 0
          ? "CandidateDescription çıkarılmış güvenli şirket/admin önizlemesi hazır."
          : "Candidate-safe şirket/admin önizlemesi hazır."
        : "Güvenli önizleme oluşturulamadı."
    ),
    phase("STAGING", "skipped", "Degraded çıktı staging'e yazılmadı."),
    phase("PERSISTENCE", "skipped", "Ready/published ScenarioPackage oluşturulmadı."),
  ];
}

function phase(
  stage: WorkPackPipelineStage,
  status: WorkPackPhaseStatus,
  summary: string
): WorkPackPhaseDiagnostic {
  return { stage, status, label: PHASE_LABELS[stage], summary };
}

function evaluatorIssueTarget(input: {
  code: string;
  questionId?: string | null;
  criterionId?: string | null;
}) {
  if (input.code === "EVALUATOR_REPAIR_NO_PROGRESS") return "repair";
  if (input.questionId && input.criterionId) {
    const suffix =
      input.code === "EVALUATOR_RUBRIC_CAPABILITY_MISMATCH"
        ? ".capabilityId"
        : "";
    return `questions[${input.questionId}].rubricCriteria[${input.criterionId}]${suffix}`;
  }
  if (input.criterionId?.startsWith("package_evaluator_guidance")) {
    return `hiddenEvaluator.packageGuidance[${input.criterionId}]`;
  }
  return input.criterionId ?? input.questionId ?? "evaluator";
}

function isCompanyWorkPackDegradedView(
  value: unknown
): value is CompanyWorkPackDegradedView {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    record.status === "DEGRADED_UNREPAIRED" &&
    record.candidateSafePreviewBuilt === true &&
    record.candidatePublishable === false &&
    record.scenarioPackageReady === false &&
    Boolean(record.preview) &&
    Array.isArray(record.issues) &&
    Array.isArray(record.timeline)
  );
}

function isCompanyWorkPackDiagnosticsView(
  value: unknown
): value is CompanyWorkPackDiagnosticsView {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (record.status === "DEGRADED_UNREPAIRED") {
    return isCompanyWorkPackDegradedView(value);
  }
  return (
    (record.status === "BLOCKED_UNSAFE" ||
      record.status === "UNRENDERABLE") &&
    record.candidateSafePreviewBuilt === false &&
    record.candidatePublishable === false &&
    record.scenarioPackageReady === false &&
    typeof record.previewFailureReason === "string" &&
    Array.isArray(record.issues) &&
    Array.isArray(record.timeline)
  );
}

function readPath(value: unknown, path: readonly string[]) {
  let current = value;
  for (const key of path) {
    if (!current || typeof current !== "object" || Array.isArray(current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function uniqueStrings(values: readonly string[]) {
  return Array.from(new Set(values));
}

function sameIssue(
  left: Pick<WorkPackIssueDiagnostic, "code" | "target">,
  right: Pick<WorkPackIssueDiagnostic, "code" | "target">
) {
  return left.code === right.code && left.target === right.target;
}
