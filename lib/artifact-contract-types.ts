/**
 * Dependency-neutral canonical artifact type vocabulary.
 *
 * Keep this module free of scenario compilation, projection, evaluator and
 * presentation imports so ArtifactContractRegistry can be consumed by those
 * production modules without creating an import cycle.
 */
export const ARTIFACT_TYPES = [
  "screen_mock",
  "wireframe_cards",
  "flow_map",
  "state_cards",
  "component_audit",
  "accessibility_issue_cards",
  "decision_board",
  "data",
  "database",
  "code",
  "api",
  "observability",
  "infrastructure",
  "ui_ux",
  "repro_observation",
  "existing_test_case",
  "testing",
  "architecture",
  "product_research",
  "security",
  "ai_ml",
  "device_system",
  "document",
] as const;

export type ArtifactContractType = (typeof ARTIFACT_TYPES)[number];
