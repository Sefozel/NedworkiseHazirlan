import type { ScenarioWorkPackV1 } from "@/lib/scenario-work-pack";
import { checkDomainLeakage } from "@/lib/work-sample/domain-leakage-guard";
import type { WorkActivityExtraction } from "@/lib/work-sample/work-activity-extractor";

export const WORK_SAMPLE_SOFT_CRITIC_VERSION =
  "work-sample-soft-critic-v1" as const;

export type WorkSampleCriticResult = {
  ok: boolean;
  blockingIssues: string[];
  warnings: string[];
  roleFitScore: number;
  sectorFitScore: number;
  candidateEngagementScore: number;
  artifactFitScore: number;
  leakageScore: number;
  suggestions: string[];
};

export function critiqueWorkSample(input: {
  extraction: WorkActivityExtraction;
  artifactTypes: string[];
  text: string;
  renderable?: boolean;
  solvable?: boolean;
}): WorkSampleCriticResult {
  const leakage = checkDomainLeakage({
    extraction: input.extraction,
    text: input.text,
  });
  const visualCount = input.artifactTypes.filter((type) =>
    [
      "screen_mock",
      "wireframe_cards",
      "flow_map",
      "state_cards",
      "component_audit",
      "accessibility_issue_cards",
      "decision_board",
      "ui_ux",
    ].includes(type)
  ).length;
  const tableOnly =
    input.artifactTypes.length > 0 &&
    input.artifactTypes.every((type) => ["data", "database"].includes(type));
  const roleNeedsVisual =
    input.extraction.roleFamily === "UX_UI_DESIGN" ||
    input.extraction.roleFamily === "UX_RESEARCH" ||
    input.extraction.roleFamily === "PRODUCT_MANAGEMENT";
  const roleFitScore = roleNeedsVisual ? (visualCount > 0 ? 0.9 : 0.45) : 0.8;
  const sectorFitScore = leakage.ok ? 0.85 : 0.25;
  const candidateEngagementScore = roleNeedsVisual
    ? visualCount >= 2
      ? 0.92
      : tableOnly
        ? 0.35
        : 0.62
    : tableOnly
      ? 0.72
      : 0.78;
  const artifactFitScore = roleNeedsVisual
    ? visualCount >= 2
      ? 0.9
      : tableOnly
        ? 0.4
        : 0.65
    : 0.78;
  const blockingIssues = [...leakage.blockingIssues];
  const warnings = [...leakage.warnings];
  const suggestions: string[] = [];

  if (input.renderable === false) {
    blockingIssues.push("Candidate material is not renderable.");
  }
  if (input.solvable === false) {
    blockingIssues.push("Candidate material is not sufficient to solve the task.");
  }
  if (roleNeedsVisual && tableOnly) {
    warnings.push("Visual/product role received spreadsheet-only material.");
    suggestions.push("Add a screen mock, flow map, component audit or state card.");
  }
  if (roleNeedsVisual && visualCount < 2) {
    warnings.push("Visual/product role would benefit from at least two visual/product artifacts.");
  }

  return {
    ok: blockingIssues.length === 0,
    blockingIssues,
    warnings,
    roleFitScore,
    sectorFitScore,
    candidateEngagementScore,
    artifactFitScore,
    leakageScore: leakage.ok ? 1 : 0,
    suggestions,
  };
}

export function critiqueScenarioWorkPack(input: {
  extraction: WorkActivityExtraction;
  pack: ScenarioWorkPackV1;
}): WorkSampleCriticResult {
  return critiqueWorkSample({
    extraction: input.extraction,
    artifactTypes: input.pack.artifacts.map((artifact) => artifact.type),
    text: [
      input.pack.title,
      input.pack.description,
      input.pack.candidateBrief.problem,
      input.pack.candidateBrief.task,
      ...input.pack.artifacts.map((artifact) => JSON.stringify(artifact.content)),
      ...input.pack.answerSections.map((section) => `${section.title} ${section.prompt}`),
    ].join(" "),
    renderable: input.pack.artifacts.length > 0,
    solvable: input.pack.answerSections.length > 0,
  });
}
