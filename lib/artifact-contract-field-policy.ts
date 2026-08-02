import { getCandidateArtifactFieldPolicyView } from "./candidate-artifact-content-contract";
import type { ArtifactContractType } from "./artifact-contract-types";

/**
 * Neutral mechanical field-policy primitives consumed by
 * ArtifactContractRegistry. Production projection consumers must read the
 * assembled policy through the registry rather than importing this module.
 */
export const ARTIFACT_CANDIDATE_FIELD_CLASSES = [
  "raw_evidence",
  "observed_fact",
  "neutral_context",
  "interpreted_issue",
  "inferred_impact",
  "severity_priority",
  "recommendation_solution",
  "design_decision",
  "evaluator_only",
] as const;

export type ArtifactCandidateFieldClass =
  (typeof ARTIFACT_CANDIDATE_FIELD_CLASSES)[number];

export type ArtifactCandidateFieldPolicy = Readonly<
  Record<string, ArtifactCandidateFieldClass>
>;

function typedContentFieldPolicy(
  artifactType: string
): ArtifactCandidateFieldPolicy {
  const policy = getCandidateArtifactFieldPolicyView(artifactType);
  if (!policy) {
    throw new Error(
      `Candidate artifact content contract is missing for ${artifactType}.`
    );
  }
  return policy;
}

const BASE_FIELD_POLICY: ArtifactCandidateFieldPolicy = {
  kind: "neutral_context",
};

const SCREEN_POLICY: ArtifactCandidateFieldPolicy = {
  ...BASE_FIELD_POLICY,
  device: "neutral_context",
  screenName: "neutral_context",
  context: "neutral_context",
  visibleElements: "observed_fact",
  states: "observed_fact",
  "states.*.state": "observed_fact",
  "states.*.behavior": "observed_fact",
  "states.*.trigger": "observed_fact",
  layoutBlocks: "observed_fact",
  breakpoints: "observed_fact",
  platformDifferences: "observed_fact",
  microcopyNotes: "observed_fact",
  annotations: "observed_fact",
  problems: "interpreted_issue",
  accessibilityNotes: "interpreted_issue",
  hierarchyNotes: "design_decision",
  frictionPoints: "interpreted_issue",
  proposedFocusAreas: "recommendation_solution",
};

const FLOW_POLICY: ArtifactCandidateFieldPolicy = {
  ...BASE_FIELD_POLICY,
  steps: "observed_fact",
  flowSteps: "observed_fact",
  edges: "observed_fact",
  flowEdges: "observed_fact",
  branchStates: "observed_fact",
  breakpoints: "observed_fact",
  platformDifferences: "observed_fact",
};

const STATE_CARDS_POLICY: ArtifactCandidateFieldPolicy = {
  ...BASE_FIELD_POLICY,
  "cards.*.stateName": "observed_fact",
  "cards.*.platform": "observed_fact",
  "cards.*.currentBehavior": "observed_fact",
  "cards.*.issue": "interpreted_issue",
  "cards.*.userImpact": "inferred_impact",
  "cards.*.designDecisionNeeded": "design_decision",
  "stateCards.*.stateName": "observed_fact",
  "stateCards.*.platform": "observed_fact",
  "stateCards.*.currentBehavior": "observed_fact",
  "stateCards.*.issue": "interpreted_issue",
  "stateCards.*.userImpact": "inferred_impact",
  "stateCards.*.designDecisionNeeded": "design_decision",
};

const COMPONENT_AUDIT_POLICY: ArtifactCandidateFieldPolicy = {
  ...BASE_FIELD_POLICY,
  componentName: "neutral_context",
  currentVariants: "observed_fact",
  "componentAudits.*.componentName": "neutral_context",
  "componentAudits.*.currentVariants": "observed_fact",
  inconsistency: "interpreted_issue",
  designSystemDecision: "design_decision",
  accessibilityImpact: "inferred_impact",
  reuseRule: "design_decision",
  "componentAudits.*.inconsistency": "interpreted_issue",
  "componentAudits.*.designSystemDecision": "design_decision",
  "componentAudits.*.accessibilityImpact": "inferred_impact",
  "componentAudits.*.reuseRule": "design_decision",
};

const ACCESSIBILITY_AUDIT_POLICY: ArtifactCandidateFieldPolicy = {
  ...BASE_FIELD_POLICY,
  "issues.*.issue": "interpreted_issue",
  "issues.*.affectedScreen": "observed_fact",
  "issues.*.evidence": "raw_evidence",
  "issues.*.userImpact": "inferred_impact",
  "issues.*.proposedFix": "recommendation_solution",
  "issues.*.severity": "severity_priority",
  "accessibilityIssues.*.issue": "interpreted_issue",
  "accessibilityIssues.*.affectedScreen": "observed_fact",
  "accessibilityIssues.*.evidence": "raw_evidence",
  "accessibilityIssues.*.userImpact": "inferred_impact",
  "accessibilityIssues.*.proposedFix": "recommendation_solution",
  "accessibilityIssues.*.severity": "severity_priority",
};

const DECISION_BOARD_POLICY: ArtifactCandidateFieldPolicy = {
  ...BASE_FIELD_POLICY,
  decision: "design_decision",
  options: "design_decision",
  tradeOffs: "design_decision",
  recommendedDirection: "recommendation_solution",
  rationale: "design_decision",
  "decisionBoards.*.decision": "design_decision",
  "decisionBoards.*.options": "design_decision",
  "decisionBoards.*.tradeOffs": "design_decision",
  "decisionBoards.*.recommendedDirection": "recommendation_solution",
  "decisionBoards.*.rationale": "design_decision",
};

export const LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY: ArtifactCandidateFieldPolicy =
  Object.freeze({
    ...BASE_FIELD_POLICY,
    tables: "raw_evidence",
    relationships: "raw_evidence",
    component: "neutral_context",
    states: "raw_evidence",
    "states.*.state": "observed_fact",
    "states.*.behavior": "observed_fact",
    "states.*.trigger": "observed_fact",
    fields: "raw_evidence",
    requirements: "neutral_context",
    testCases: "raw_evidence",
    "testCases.*.id": "raw_evidence",
    "testCases.*.input": "raw_evidence",
    "testCases.*.expected": "raw_evidence",
    "testCases.*.notes": "neutral_context",
    configurationEntries: "raw_evidence",
    "configurationEntries.*.key": "raw_evidence",
    "configurationEntries.*.value": "raw_evidence",
    "configurationEntries.*.description": "neutral_context",
    architectureComponents: "neutral_context",
    "architectureComponents.*.name": "neutral_context",
    "architectureComponents.*.responsibility": "neutral_context",
    "architectureComponents.*.dependencies": "neutral_context",
    documentSections: "neutral_context",
    "documentSections.*.heading": "neutral_context",
    "documentSections.*.body": "neutral_context",
    aiMlExamples: "raw_evidence",
    turns: "raw_evidence",
    responses: "raw_evidence",
    notes: "neutral_context",
  });

const SOURCE_CODE_POLICY = typedContentFieldPolicy("code");
const DATA_POLICY = typedContentFieldPolicy("data");
const LOG_POLICY = typedContentFieldPolicy("observability");
const API_POLICY = typedContentFieldPolicy("api");
const REPRO_OBSERVATION_POLICY =
  typedContentFieldPolicy("repro_observation");
const EXISTING_TEST_CASE_POLICY =
  typedContentFieldPolicy("existing_test_case");

const CANONICAL_FIELD_POLICY = Object.freeze({
  screen_mock: SCREEN_POLICY,
  wireframe_cards: SCREEN_POLICY,
  flow_map: FLOW_POLICY,
  state_cards: STATE_CARDS_POLICY,
  component_audit: COMPONENT_AUDIT_POLICY,
  accessibility_issue_cards: ACCESSIBILITY_AUDIT_POLICY,
  decision_board: DECISION_BOARD_POLICY,
  data: DATA_POLICY,
  database: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  code: SOURCE_CODE_POLICY,
  api: API_POLICY,
  observability: LOG_POLICY,
  infrastructure: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  ui_ux: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  repro_observation: REPRO_OBSERVATION_POLICY,
  existing_test_case: EXISTING_TEST_CASE_POLICY,
  testing: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  architecture: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  product_research: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  security: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  ai_ml: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  device_system: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
  document: LEGACY_STRUCTURED_ARTIFACT_FIELD_POLICY,
} satisfies Record<ArtifactContractType, ArtifactCandidateFieldPolicy>);

export function candidateFieldPolicyForCanonicalArtifactType(
  artifactType: ArtifactContractType
) {
  return CANONICAL_FIELD_POLICY[artifactType];
}

export const ARTIFACT_EVALUATOR_ONLY_FIELD_NAMES = Object.freeze([
  "answer key",
  "acceptable alternatives",
  "disqualifying errors",
  "evaluator comments",
  "evaluator only",
  "expected finding",
  "expected findings",
  "failure modes",
  "hidden anomalies",
  "hidden evaluator",
  "scoring guidance",
  "strong signals",
  "weak signals",
] as const);

export const ARTIFACT_KNOWN_LEAF_FIELD_CLASSES: ArtifactCandidateFieldPolicy =
  Object.freeze({
    severity: "severity_priority",
    "severity level": "severity_priority",
    priority: "severity_priority",
    "priority level": "severity_priority",
    "risk level": "severity_priority",
    risklevel: "severity_priority",
    "visibility gap": "severity_priority",
    visibilitygap: "severity_priority",
    kritiklik: "severity_priority",
    oncelik: "severity_priority",
    "oncelik seviyesi": "severity_priority",
    "risk seviyesi": "severity_priority",
    issue: "interpreted_issue",
    problem: "interpreted_issue",
    inconsistency: "interpreted_issue",
    "root cause": "interpreted_issue",
    rootcause: "interpreted_issue",
    sorun: "interpreted_issue",
    tutarsizlik: "interpreted_issue",
    "kok neden": "interpreted_issue",
    impact: "inferred_impact",
    "user impact": "inferred_impact",
    userimpact: "inferred_impact",
    "business impact": "inferred_impact",
    "operational impact": "inferred_impact",
    etki: "inferred_impact",
    "kullanici etkisi": "inferred_impact",
    recommendation: "recommendation_solution",
    solution: "recommendation_solution",
    "proposed fix": "recommendation_solution",
    proposedfix: "recommendation_solution",
    "recommended direction": "recommendation_solution",
    recommendeddirection: "recommendation_solution",
    oneri: "recommendation_solution",
    cozum: "recommendation_solution",
    "cozum onerisi": "recommendation_solution",
    "design decision": "design_decision",
    "design system decision": "design_decision",
    "reuse rule": "design_decision",
    "target rule": "design_decision",
    "ideal state": "design_decision",
    "trade off": "design_decision",
    "trade offs": "design_decision",
    designdecision: "design_decision",
    reuserule: "design_decision",
    karar: "design_decision",
    ...Object.fromEntries(
      ARTIFACT_EVALUATOR_ONLY_FIELD_NAMES.map((name) => [
        name,
        "evaluator_only" as const,
      ])
    ),
  });

function foldTurkish(value: string) {
  return value
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
}

export function normalizeArtifactContractPolicyText(value: string) {
  return foldTurkish(
    value
      .normalize("NFKC")
      .replace(/([a-z\d])([A-Z])/g, "$1 $2")
      .toLocaleLowerCase("tr-TR")
  )
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}
