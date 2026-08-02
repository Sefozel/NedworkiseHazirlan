import { EVALUATION_APPROACH_CATALOG } from "@/lib/evaluation-framework/catalog";
import type { ApprovedEvaluationPlan } from "@/lib/evaluation-framework/types";

export const EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION =
  "evaluation-approach-material-contract-v1" as const;

export const EVALUATION_APPROACH_IDS = [
  "code_review",
  "debugging_root_cause",
  "feature_design",
  "end_to_end_implementation",
  "sql_data_analysis",
  "data_quality_pipeline_case",
  "test_design_automation",
  "ai_llm_workflow_evaluation",
  "system_design_tradeoff",
  "incident_reliability_analysis",
  "security_threat_assessment",
  "integration_implementation_troubleshooting",
  "product_technical_case",
  "live_followup_validation",
] as const;

export type EvaluationApproachId =
  (typeof EVALUATION_APPROACH_IDS)[number];

export const EVALUATION_APPROACH_TASK_CLASSES = [
  "review_critique_validate",
  "diagnose_investigate",
  "design_implement",
  "transform_edit",
] as const;

export type EvaluationApproachTaskClass =
  (typeof EVALUATION_APPROACH_TASK_CLASSES)[number];

export type EvaluationApproachSnapshot = {
  id: EvaluationApproachId;
  label: string;
  taskClass: EvaluationApproachTaskClass;
  expectedMaterialKinds: string[];
  materialContractVersion: typeof EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION;
};

export type CodeReviewEvaluationApproachMaterialContract = {
  version: typeof EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION;
  approachId: "code_review";
  taskClass: "review_critique_validate";
  requiredRawArtifactTypes: ["source_code"];
  minimumRequiredArtifactCount: 1;
  requiresRequiredQuestionReference: true;
};

export type EvaluationApproachMaterialContract =
  CodeReviewEvaluationApproachMaterialContract;

const TASK_CLASS_BY_APPROACH_ID: Record<
  EvaluationApproachId,
  EvaluationApproachTaskClass
> = {
  code_review: "review_critique_validate",
  debugging_root_cause: "diagnose_investigate",
  feature_design: "design_implement",
  end_to_end_implementation: "design_implement",
  sql_data_analysis: "review_critique_validate",
  data_quality_pipeline_case: "diagnose_investigate",
  test_design_automation: "design_implement",
  ai_llm_workflow_evaluation: "review_critique_validate",
  system_design_tradeoff: "design_implement",
  incident_reliability_analysis: "diagnose_investigate",
  security_threat_assessment: "review_critique_validate",
  integration_implementation_troubleshooting: "diagnose_investigate",
  product_technical_case: "design_implement",
  live_followup_validation: "review_critique_validate",
};

const EXPECTED_MATERIAL_KINDS_BY_APPROACH_ID: Partial<
  Record<EvaluationApproachId, string[]>
> = {
  code_review: ["source_code"],
};

const CODE_REVIEW_MATERIAL_CONTRACT: CodeReviewEvaluationApproachMaterialContract = {
  version: EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
  approachId: "code_review",
  taskClass: "review_critique_validate",
  requiredRawArtifactTypes: ["source_code"],
  minimumRequiredArtifactCount: 1,
  requiresRequiredQuestionReference: true,
};

export const EVALUATION_APPROACH_MATERIAL_CONTRACT_REGISTRY: Partial<
  Record<EvaluationApproachId, EvaluationApproachMaterialContract>
> = {
  code_review: CODE_REVIEW_MATERIAL_CONTRACT,
};

export const MEANINGFUL_SOURCE_CODE_MIN_CHARACTERS = 80;
export const MEANINGFUL_SOURCE_CODE_MIN_NON_EMPTY_LINES = 3;

export const EVALUATION_APPROACH_MATERIAL_ISSUE_CODES = [
  "CODE_REVIEW_SOURCE_CODE_MISSING",
  "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL",
  "CODE_REVIEW_SOURCE_CODE_UNREFERENCED",
  "CODE_REVIEW_SOURCE_CODE_NOT_CURRENT_INPUT",
  "EVALUATION_APPROACH_MATERIAL_CONTRACT_UNAVAILABLE",
] as const;

export type EvaluationApproachMaterialIssueCode =
  (typeof EVALUATION_APPROACH_MATERIAL_ISSUE_CODES)[number];

export type EvaluationApproachMaterialIssue = {
  code: EvaluationApproachMaterialIssueCode;
  approachId: EvaluationApproachId;
  expectedArtifactType: "source_code";
  observedArtifactTypes: string[];
  observedArtifactCount: number;
  sourceCodeArtifactIds: string[];
  meaningfulSourceCodeArtifactIds: string[];
  referencedRequiredQuestionCount: number;
  safeMessage: string;
};

export type EvaluationApproachMaterialMetrics = {
  observedArtifactTypes: string[];
  observedArtifactCount: number;
  sourceCodeArtifactIds: string[];
  meaningfulSourceCodeArtifactIds: string[];
  referencedRequiredQuestionCount: number;
};

export type EvaluationApproachMaterialValidationResult = {
  ok: boolean;
  issues: EvaluationApproachMaterialIssue[];
  metrics: EvaluationApproachMaterialMetrics;
};

export class EvaluationApproachMaterialContractValidationError extends Error {
  readonly code = "EVALUATION_APPROACH_MATERIAL_CONTRACT_INVALID" as const;
  readonly phase = "validation" as const;
  readonly issues: EvaluationApproachMaterialIssue[];

  constructor(issues: EvaluationApproachMaterialIssue[]) {
    super(formatEvaluationApproachMaterialIssues(issues));
    this.name = "EvaluationApproachMaterialContractValidationError";
    this.issues = issues;
  }
}

type RawMaterialArtifact = {
  id?: unknown;
  type?: unknown;
  subtype?: unknown;
  title?: unknown;
  candidateDescription?: unknown;
  fileName?: unknown;
  content?: {
    language?: unknown;
    code?: unknown;
  } | null;
};

type RawMaterialQuestion = {
  required?: unknown;
  referencedArtifactIds?: unknown;
};

type RawMaterialWorkPack = {
  artifacts?: RawMaterialArtifact[];
  questions?: RawMaterialQuestion[];
};

type CompiledMaterialArtifact = {
  id?: unknown;
  type?: unknown;
  title?: unknown;
  description?: unknown;
  subtype?: unknown;
  candidateVisible?: unknown;
  content?: unknown;
};

type CompiledMaterialAnswerSection = {
  required?: unknown;
  relevantArtifactIds?: unknown;
};

type CompiledMaterialWorkPack = {
  artifacts?: CompiledMaterialArtifact[];
  answerSections?: CompiledMaterialAnswerSection[];
};

export function isEvaluationApproachId(
  value: unknown
): value is EvaluationApproachId {
  return (
    typeof value === "string" &&
    (EVALUATION_APPROACH_IDS as readonly string[]).includes(value)
  );
}

export function buildEvaluationApproachSnapshot(
  approachId: unknown
): EvaluationApproachSnapshot | null {
  if (!isEvaluationApproachId(approachId)) return null;
  const catalogItem = EVALUATION_APPROACH_CATALOG.find(
    (item) => item.id === approachId
  );
  if (!catalogItem) return null;
  const expectedMaterialKinds =
    EXPECTED_MATERIAL_KINDS_BY_APPROACH_ID[approachId] ??
    catalogItem.requiredArtifactTypes;
  return {
    id: approachId,
    label: catalogItem.labels.en,
    taskClass: TASK_CLASS_BY_APPROACH_ID[approachId],
    expectedMaterialKinds: [...expectedMaterialKinds],
    materialContractVersion: EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION,
  };
}

export function buildEvaluationApproachSnapshotFromApprovedPlan(
  plan: Pick<ApprovedEvaluationPlan, "approachId"> | null | undefined
): EvaluationApproachSnapshot | null {
  return buildEvaluationApproachSnapshot(plan?.approachId);
}

/**
 * A persisted snapshot is authoritative only by canonical ID. Client-provided
 * labels, task classes and material requirements are intentionally ignored.
 */
export function parseEvaluationApproachSnapshot(
  value: unknown
): EvaluationApproachSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return buildEvaluationApproachSnapshot(
    (value as Record<string, unknown>).id
  );
}

export function materialContractForEvaluationApproach(
  approach: EvaluationApproachSnapshot | null | undefined
): EvaluationApproachMaterialContract | null {
  if (!approach) return null;
  const contract =
    EVALUATION_APPROACH_MATERIAL_CONTRACT_REGISTRY[approach.id];
  if (!contract || contract.approachId !== "code_review") return null;
  return {
    ...contract,
    requiredRawArtifactTypes: ["source_code"],
  };
}

export function parseEvaluationApproachMaterialContract(
  value: unknown,
  approach: EvaluationApproachSnapshot | null | undefined
): EvaluationApproachMaterialContract | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (
    approach?.id !== "code_review" ||
    record.version !== EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION ||
    record.approachId !== "code_review"
  ) {
    return null;
  }
  return materialContractForEvaluationApproach(approach);
}

export function isMeaningfulSourceCodeEvidence({
  language,
  code,
}: {
  language: unknown;
  code: unknown;
}) {
  const normalizedLanguage = asNonEmptyString(language);
  const normalizedCode = typeof code === "string" ? code.trim() : "";
  const nonEmptyLines = normalizedCode
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const placeholder = isPlaceholderSourceCode(normalizedCode);
  return {
    ok: Boolean(
      normalizedLanguage &&
        normalizedCode.length >= MEANINGFUL_SOURCE_CODE_MIN_CHARACTERS &&
        nonEmptyLines.length >= MEANINGFUL_SOURCE_CODE_MIN_NON_EMPTY_LINES &&
        !placeholder
    ),
    languagePresent: Boolean(normalizedLanguage),
    characterCount: normalizedCode.length,
    nonEmptyLineCount: nonEmptyLines.length,
    placeholder,
  };
}

export function validateEvaluationApproachMaterialContract({
  evaluationApproach,
  materialContract,
  workPack,
}: {
  evaluationApproach: EvaluationApproachSnapshot | null | undefined;
  materialContract: EvaluationApproachMaterialContract | null | undefined;
  workPack: RawMaterialWorkPack;
}): EvaluationApproachMaterialValidationResult {
  if (evaluationApproach?.id !== "code_review") {
    return emptyMaterialValidationResult();
  }
  const artifacts = Array.isArray(workPack.artifacts) ? workPack.artifacts : [];
  const observedArtifactTypes = uniqueStrings(
    artifacts.map((artifact) => asNonEmptyString(artifact.type) ?? "unknown")
  );
  const sourceArtifacts = artifacts.filter(
    (artifact) => artifact.type === "source_code"
  );
  const sourceCodeArtifactIds = uniqueStrings(
    sourceArtifacts.map((artifact) => asNonEmptyString(artifact.id) ?? "unknown")
  );
  const meaningfulSourceArtifacts = sourceArtifacts.filter((artifact) => {
    const meaningful = isMeaningfulSourceCodeEvidence({
      language: artifact.content?.language,
      code: artifact.content?.code,
    });
    return meaningful.ok && !looksLikeCompletedAnswerArtifact(artifact);
  });
  const meaningfulSourceCodeArtifactIds = uniqueStrings(
    meaningfulSourceArtifacts.map(
      (artifact) => asNonEmptyString(artifact.id) ?? "unknown"
    )
  );
  const meaningfulIdSet = new Set(meaningfulSourceCodeArtifactIds);
  const referencedRequiredQuestionCount = (
    Array.isArray(workPack.questions) ? workPack.questions : []
  ).filter(
    (question) =>
      question.required === true &&
      asStringArray(question.referencedArtifactIds).some((id) =>
        meaningfulIdSet.has(id)
      )
  ).length;
  const metrics = {
    observedArtifactTypes,
    observedArtifactCount: artifacts.length,
    sourceCodeArtifactIds,
    meaningfulSourceCodeArtifactIds,
    referencedRequiredQuestionCount,
  };
  const issues: EvaluationApproachMaterialIssue[] = [];
  if (!isCanonicalCodeReviewContract(materialContract)) {
    issues.push(
      materialIssue(
        "EVALUATION_APPROACH_MATERIAL_CONTRACT_UNAVAILABLE",
        metrics,
        "The approved code_review approach has no canonical material contract."
      )
    );
  }
  if (sourceArtifacts.length === 0) {
    issues.push(
      materialIssue(
        "CODE_REVIEW_SOURCE_CODE_MISSING",
        metrics,
        "Code review requires at least one current source_code artifact."
      )
    );
  } else if (meaningfulSourceCodeArtifactIds.length === 0) {
    const hasMeaningfulButCompleted = sourceArtifacts.some((artifact) =>
      isMeaningfulSourceCodeEvidence({
        language: artifact.content?.language,
        code: artifact.content?.code,
      }).ok
    );
    issues.push(
      materialIssue(
        hasMeaningfulButCompleted
          ? "CODE_REVIEW_SOURCE_CODE_NOT_CURRENT_INPUT"
          : "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL",
        metrics,
        hasMeaningfulButCompleted
          ? "Code review source material is labeled as a fixed solution, completed patch or answer key instead of current candidate input."
          : "Code review source_code must have a nonblank language and meaningful, non-placeholder code."
      )
    );
  } else if (referencedRequiredQuestionCount === 0) {
    issues.push(
      materialIssue(
        "CODE_REVIEW_SOURCE_CODE_UNREFERENCED",
        metrics,
        "At least one required question must reference meaningful current source code."
      )
    );
  }
  return { ok: issues.length === 0, issues, metrics };
}

export function validateCompiledEvaluationApproachMaterialContract({
  evaluationApproach,
  materialContract,
  workPack,
}: {
  evaluationApproach: EvaluationApproachSnapshot | null | undefined;
  materialContract: EvaluationApproachMaterialContract | null | undefined;
  workPack: CompiledMaterialWorkPack;
}): EvaluationApproachMaterialValidationResult {
  if (evaluationApproach?.id !== "code_review") {
    return emptyMaterialValidationResult();
  }
  const artifacts = Array.isArray(workPack.artifacts) ? workPack.artifacts : [];
  const observedArtifactTypes = uniqueStrings(
    artifacts.map((artifact) => asNonEmptyString(artifact.type) ?? "unknown")
  );
  const sourceArtifacts = artifacts.filter(
    (artifact) => artifact.type === "code" && artifact.candidateVisible === true
  );
  const sourceCodeArtifactIds = uniqueStrings(
    sourceArtifacts.map((artifact) => asNonEmptyString(artifact.id) ?? "unknown")
  );
  const meaningfulSourceArtifacts = sourceArtifacts.filter((artifact) => {
    const content = asRecord(artifact.content);
    return (
      content?.kind === "source_file" &&
      isMeaningfulSourceCodeEvidence({
        language: content.language,
        code: content.code,
      }).ok &&
      !looksLikeCompletedAnswerArtifact(artifact)
    );
  });
  const meaningfulSourceCodeArtifactIds = uniqueStrings(
    meaningfulSourceArtifacts.map(
      (artifact) => asNonEmptyString(artifact.id) ?? "unknown"
    )
  );
  const meaningfulIdSet = new Set(meaningfulSourceCodeArtifactIds);
  const referencedRequiredQuestionCount = (
    Array.isArray(workPack.answerSections) ? workPack.answerSections : []
  ).filter(
    (section) =>
      section.required === true &&
      asStringArray(section.relevantArtifactIds).some((id) =>
        meaningfulIdSet.has(id)
      )
  ).length;
  const metrics = {
    observedArtifactTypes,
    observedArtifactCount: artifacts.length,
    sourceCodeArtifactIds,
    meaningfulSourceCodeArtifactIds,
    referencedRequiredQuestionCount,
  };
  const issues: EvaluationApproachMaterialIssue[] = [];
  if (!isCanonicalCodeReviewContract(materialContract)) {
    issues.push(
      materialIssue(
        "EVALUATION_APPROACH_MATERIAL_CONTRACT_UNAVAILABLE",
        metrics,
        "The approved code_review approach has no canonical material contract."
      )
    );
  }
  if (sourceArtifacts.length === 0) {
    issues.push(
      materialIssue(
        "CODE_REVIEW_SOURCE_CODE_MISSING",
        metrics,
        "Compiled code review material has no candidate-visible code artifact."
      )
    );
  } else if (meaningfulSourceCodeArtifactIds.length === 0) {
    issues.push(
      materialIssue(
        "CODE_REVIEW_SOURCE_CODE_NOT_MEANINGFUL",
        metrics,
        "Compiled code review material has no meaningful current source file."
      )
    );
  } else if (referencedRequiredQuestionCount === 0) {
    issues.push(
      materialIssue(
        "CODE_REVIEW_SOURCE_CODE_UNREFERENCED",
        metrics,
        "Compiled code review source material is not referenced by a required answer section."
      )
    );
  }
  return { ok: issues.length === 0, issues, metrics };
}

export function formatEvaluationApproachMaterialIssues(
  issues: EvaluationApproachMaterialIssue[]
) {
  return issues
    .map((issue) => `[${issue.code}] ${issue.safeMessage}`)
    .join("; ");
}

function isCanonicalCodeReviewContract(
  value: EvaluationApproachMaterialContract | null | undefined
): value is CodeReviewEvaluationApproachMaterialContract {
  return (
    value?.version === EVALUATION_APPROACH_MATERIAL_CONTRACT_VERSION &&
    value.approachId === "code_review" &&
    value.taskClass === "review_critique_validate" &&
    value.minimumRequiredArtifactCount === 1 &&
    value.requiresRequiredQuestionReference === true &&
    value.requiredRawArtifactTypes.length === 1 &&
    value.requiredRawArtifactTypes[0] === "source_code"
  );
}

function materialIssue(
  code: EvaluationApproachMaterialIssueCode,
  metrics: EvaluationApproachMaterialMetrics,
  safeMessage: string
): EvaluationApproachMaterialIssue {
  return {
    code,
    approachId: "code_review",
    expectedArtifactType: "source_code",
    observedArtifactTypes: metrics.observedArtifactTypes,
    observedArtifactCount: metrics.observedArtifactCount,
    sourceCodeArtifactIds: metrics.sourceCodeArtifactIds,
    meaningfulSourceCodeArtifactIds: metrics.meaningfulSourceCodeArtifactIds,
    referencedRequiredQuestionCount:
      metrics.referencedRequiredQuestionCount,
    safeMessage,
  };
}

function emptyMaterialValidationResult(): EvaluationApproachMaterialValidationResult {
  return {
    ok: true,
    issues: [],
    metrics: {
      observedArtifactTypes: [],
      observedArtifactCount: 0,
      sourceCodeArtifactIds: [],
      meaningfulSourceCodeArtifactIds: [],
      referencedRequiredQuestionCount: 0,
    },
  };
}

function looksLikeCompletedAnswerArtifact(value: {
  subtype?: unknown;
  title?: unknown;
  candidateDescription?: unknown;
  description?: unknown;
  fileName?: unknown;
}) {
  const metadata = [
    value.subtype,
    value.title,
    value.candidateDescription,
    value.description,
    value.fileName,
  ]
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .join(" ");
  return /\b(answer[ _-]?key|corrected[ _-]+(?:implementation|version)|fixed[ _-]+(?:implementation|version)|completed[ _-]+patch|finished[ _-]+solution|reference[ _-]+solution)\b|\b(cevap[ _-]+anahtarı|duzeltilmis[ _-]+surum|düzeltilmiş[ _-]+sürüm|tamamlanmis[ _-]+patch|tamamlanmış[ _-]+patch|bitmis[ _-]+cozum|bitmiş[ _-]+çözüm)\b/i.test(
    metadata
  );
}

function isPlaceholderSourceCode(code: string) {
  if (!code) return true;
  const withoutComments = code
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/^\s*\/\/.*$/gm, " ")
    .replace(/^\s*#.*$/gm, " ")
    .trim();
  const normalized = withoutComments
    .replace(/[{}()[\];,.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return true;
  return /^(?:todo|tbd|placeholder|sample code|code here|implementation here|not implemented|coming soon|pass|\.\.\.)$/i.test(
    normalized
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNonEmptyString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}
