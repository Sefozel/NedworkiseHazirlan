import type {
  CandidateArtifactPolicyIssue,
  CandidateWorkPackProjectionResult,
} from "./candidate-artifact-policy";
import {
  buildCandidateEvidenceIndex,
  resolveCandidateEvidenceRef,
} from "./evaluator-integrity";

export const QUESTION_EVIDENCE_CLOSURE_VERSION =
  "question-evidence-closure-v1" as const;

export const QUESTION_EVIDENCE_CLOSURE_ISSUE_CODES = [
  "EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE",
  "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND",
  "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH",
] as const;

export type QuestionEvidenceClosureIssueCode =
  (typeof QUESTION_EVIDENCE_CLOSURE_ISSUE_CODES)[number];

export type QuestionEvidenceClosureUnresolvedReason =
  | "artifact_missing"
  | "artifact_not_candidate_visible"
  | "artifact_evaluator_only"
  | "candidate_projection_removed"
  | "candidate_projection_unsafe"
  | "field_not_found"
  | "semantic_type_mismatch";

export type QuestionEvidenceClosureArtifact = {
  id: string;
  type: string;
  assessmentRole?: unknown;
  candidateVisible?: boolean | null;
  content: unknown;
};

export type QuestionEvidenceClosureQuestion = {
  id: string;
  referencedArtifactIds: string[];
  /** A separate business-rule/evidence namespace. Closure never mutates it. */
  referencedEvidenceIds?: string[];
  rubricCriteria: Array<{
    id: string;
    evidenceRefs: Array<{ artifactId: string; fieldId: string }>;
  }>;
};

export type QuestionEvidenceClosureWorkPack = {
  artifacts: QuestionEvidenceClosureArtifact[];
  questions: QuestionEvidenceClosureQuestion[];
};

export type QuestionEvidenceClosureAddition = {
  questionId: string;
  artifactId: string;
  source: "rubric_evidence_ref";
  criterionIds: string[];
  fieldIds: string[];
};

export type QuestionEvidenceClosureUnresolvedIssue = {
  issueCode: QuestionEvidenceClosureIssueCode;
  reason: QuestionEvidenceClosureUnresolvedReason;
  questionId: string;
  criterionId: string;
  artifactId: string;
  fieldId: string;
};

export type QuestionEvidenceClosureResult<TWorkPack> = {
  version: typeof QUESTION_EVIDENCE_CLOSURE_VERSION;
  workPack: TWorkPack;
  applied: boolean;
  canonicalizedQuestionCount: number;
  canonicalizedArtifactMembershipCount: number;
  additions: QuestionEvidenceClosureAddition[];
  unresolvedIssues: QuestionEvidenceClosureUnresolvedIssue[];
  issueCodes: QuestionEvidenceClosureIssueCode[];
};

function stableUnique<T>(values: readonly T[]) {
  return Array.from(new Set(values));
}

function equalStringArrays(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function unresolved(input: Omit<QuestionEvidenceClosureUnresolvedIssue, "issueCode">) {
  const issueCode: QuestionEvidenceClosureIssueCode =
    input.reason === "field_not_found"
      ? "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND"
      : input.reason === "semantic_type_mismatch"
        ? "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH"
        : "EVALUATOR_EVIDENCE_ARTIFACT_NOT_VISIBLE";
  return { ...input, issueCode };
}

/**
 * Closes only rubric-backed, candidate-safe question membership edges. It is
 * deliberately not a blind artifact union: every edge must resolve against
 * the server-produced candidate projection and its logical evidence index.
 */
export function closeQuestionRubricEvidenceMembership<
  TWorkPack extends QuestionEvidenceClosureWorkPack,
>(input: {
  workPack: TWorkPack;
  candidateProjection: CandidateWorkPackProjectionResult;
  candidateSafetyIssues?: readonly CandidateArtifactPolicyIssue[];
}): QuestionEvidenceClosureResult<TWorkPack> {
  const rawArtifactById = new Map(
    input.workPack.artifacts.map((artifact) => [artifact.id, artifact])
  );
  const projectedArtifactById = new Map(
    input.candidateProjection.artifacts.map((artifact) => [artifact.id, artifact])
  );
  const candidateEvidenceIndex = buildCandidateEvidenceIndex({
    artifacts: input.candidateProjection.artifacts,
    questions: input.candidateProjection.questions,
  });
  const projectionIssuesByArtifactId = new Map<
    string,
    CandidateArtifactPolicyIssue[]
  >();
  for (const issue of [
    ...input.candidateProjection.issues,
    ...(input.candidateSafetyIssues ?? []),
  ]) {
    if (!issue.artifactId) continue;
    const issues = projectionIssuesByArtifactId.get(issue.artifactId) ?? [];
    issues.push(issue);
    projectionIssuesByArtifactId.set(issue.artifactId, issues);
  }
  const artifactOrder = new Map(
    input.workPack.artifacts.map((artifact, index) => [artifact.id, index])
  );
  const additions: QuestionEvidenceClosureAddition[] = [];
  const unresolvedIssues: QuestionEvidenceClosureUnresolvedIssue[] = [];
  let canonicalizedQuestionCount = 0;

  const questions = input.workPack.questions.map((question) => {
    const existingMembership = stableUnique(question.referencedArtifactIds);
    const additionsByArtifactId = new Map<
      string,
      { criterionIds: Set<string>; fieldIds: Set<string> }
    >();

    for (const criterion of question.rubricCriteria) {
      for (const ref of criterion.evidenceRefs) {
        const rawArtifact = rawArtifactById.get(ref.artifactId);
        if (!rawArtifact) {
          unresolvedIssues.push(
            unresolved({
              reason: "artifact_missing",
              questionId: question.id,
              criterionId: criterion.id,
              artifactId: ref.artifactId,
              fieldId: ref.fieldId,
            })
          );
          continue;
        }
        if (rawArtifact.candidateVisible === false) {
          unresolvedIssues.push(
            unresolved({
              reason: "artifact_not_candidate_visible",
              questionId: question.id,
              criterionId: criterion.id,
              artifactId: ref.artifactId,
              fieldId: ref.fieldId,
            })
          );
          continue;
        }
        if (rawArtifact.assessmentRole === "evaluator_only") {
          unresolvedIssues.push(
            unresolved({
              reason: "artifact_evaluator_only",
              questionId: question.id,
              criterionId: criterion.id,
              artifactId: ref.artifactId,
              fieldId: ref.fieldId,
            })
          );
          continue;
        }
        const projectedArtifact = projectedArtifactById.get(ref.artifactId);
        if (!projectedArtifact) {
          unresolvedIssues.push(
            unresolved({
              reason: "candidate_projection_removed",
              questionId: question.id,
              criterionId: criterion.id,
              artifactId: ref.artifactId,
              fieldId: ref.fieldId,
            })
          );
          continue;
        }
        if ((projectionIssuesByArtifactId.get(ref.artifactId) ?? []).length > 0) {
          unresolvedIssues.push(
            unresolved({
              reason: "candidate_projection_unsafe",
              questionId: question.id,
              criterionId: criterion.id,
              artifactId: ref.artifactId,
              fieldId: ref.fieldId,
            })
          );
          continue;
        }
        const fieldResolution = resolveCandidateEvidenceRef(
          candidateEvidenceIndex,
          ref
        );
        if (!fieldResolution.ok) {
          unresolvedIssues.push(
            unresolved({
              reason:
                fieldResolution.issue.code ===
                "EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH"
                  ? "semantic_type_mismatch"
                  : fieldResolution.issue.code ===
                      "EVALUATOR_EVIDENCE_FIELD_NOT_FOUND"
                    ? "field_not_found"
                    : "candidate_projection_removed",
              questionId: question.id,
              criterionId: criterion.id,
              artifactId: ref.artifactId,
              fieldId: ref.fieldId,
            })
          );
          continue;
        }
        if (existingMembership.includes(ref.artifactId)) continue;
        const addition = additionsByArtifactId.get(ref.artifactId) ?? {
          criterionIds: new Set<string>(),
          fieldIds: new Set<string>(),
        };
        addition.criterionIds.add(criterion.id);
        addition.fieldIds.add(ref.fieldId);
        additionsByArtifactId.set(ref.artifactId, addition);
      }
    }

    for (const [artifactId, addition] of additionsByArtifactId) {
      additions.push({
        questionId: question.id,
        artifactId,
        source: "rubric_evidence_ref",
        criterionIds: Array.from(addition.criterionIds),
        fieldIds: Array.from(addition.fieldIds),
      });
    }
    const membership = stableUnique([
      ...existingMembership,
      ...additionsByArtifactId.keys(),
    ]).sort((left, right) => {
      const leftOrder = artifactOrder.get(left);
      const rightOrder = artifactOrder.get(right);
      if (leftOrder === undefined && rightOrder === undefined) return 0;
      if (leftOrder === undefined) return 1;
      if (rightOrder === undefined) return -1;
      return leftOrder - rightOrder;
    });
    if (!equalStringArrays(question.referencedArtifactIds, membership)) {
      canonicalizedQuestionCount += 1;
      return { ...question, referencedArtifactIds: membership };
    }
    return question;
  });

  const workPack = {
    ...input.workPack,
    questions,
  } as TWorkPack;
  return {
    version: QUESTION_EVIDENCE_CLOSURE_VERSION,
    workPack,
    applied: canonicalizedQuestionCount > 0,
    canonicalizedQuestionCount,
    canonicalizedArtifactMembershipCount: additions.length,
    additions,
    unresolvedIssues,
    issueCodes: stableUnique(unresolvedIssues.map((issue) => issue.issueCode)),
  };
}
