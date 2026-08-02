import type {
  WorkActivityExtraction,
  WorkSampleRoleFamily,
} from "@/lib/work-sample/work-activity-extractor";

export const WORK_SAMPLE_FORMAT_MATRIX_VERSION =
  "work-sample-format-matrix-v2" as const;

export type CreativeArtifactType =
  | "screen_mock"
  | "wireframe_cards"
  | "flow_map"
  | "state_cards"
  | "component_audit"
  | "accessibility_issue_cards"
  | "decision_board"
  | "data"
  | "database"
  | "code"
  | "api"
  | "observability"
  | "infrastructure"
  | "ui_ux"
  | "repro_observation"
  | "architecture"
  | "product_research"
  | "security"
  | "ai_ml"
  | "device_system"
  | "document";

export type WorkSampleFormatRecommendation = {
  version: typeof WORK_SAMPLE_FORMAT_MATRIX_VERSION;
  strategy: "visual_first" | "technical_artifact" | "data_first" | "decision_first" | "text_first" | "mixed";
  preferredScenarioFormats: string[];
  preferredArtifactTypes: CreativeArtifactType[];
  secondaryArtifactTypes: CreativeArtifactType[];
  avoidArtifactTypes: CreativeArtifactType[];
  rationale: string[];
};

type RoleMatrixEntry = {
  strategy: WorkSampleFormatRecommendation["strategy"];
  preferredArtifactTypes: CreativeArtifactType[];
  secondaryArtifactTypes: CreativeArtifactType[];
  preferredScenarioFormats: string[];
};

const ROLE_MATRIX: Record<WorkSampleRoleFamily, RoleMatrixEntry> = {
  UX_UI_DESIGN: {
    strategy: "visual_first",
    preferredArtifactTypes: [
      "screen_mock",
      "flow_map",
      "component_audit",
      "accessibility_issue_cards",
    ],
    secondaryArtifactTypes: ["wireframe_cards", "state_cards", "decision_board"],
    preferredScenarioFormats: ["visual_design_work_sample", "flow_state_design_review"],
  },
  UX_RESEARCH: {
    strategy: "visual_first",
    preferredArtifactTypes: ["flow_map", "state_cards", "decision_board"],
    secondaryArtifactTypes: ["product_research", "document"],
    preferredScenarioFormats: ["research_synthesis_case"],
  },
  BACKEND_ENGINEERING: {
    strategy: "technical_artifact",
    preferredArtifactTypes: ["api", "code", "database", "repro_observation"],
    secondaryArtifactTypes: ["architecture", "observability", "document"],
    preferredScenarioFormats: ["feature_implementation", "api_data_flow_design"],
  },
  FRONTEND_ENGINEERING: {
    strategy: "mixed",
    preferredArtifactTypes: ["screen_mock", "state_cards", "component_audit", "code"],
    secondaryArtifactTypes: ["repro_observation", "api", "document"],
    preferredScenarioFormats: ["frontend_feature_implementation"],
  },
  FULL_STACK_ENGINEERING: {
    strategy: "mixed",
    preferredArtifactTypes: ["code", "api", "database", "ui_ux", "repro_observation"],
    secondaryArtifactTypes: ["screen_mock", "state_cards", "architecture"],
    preferredScenarioFormats: ["internal_tool_implementation", "feature_implementation"],
  },
  DATA_ANALYTICS: {
    strategy: "data_first",
    preferredArtifactTypes: ["data", "document", "decision_board"],
    secondaryArtifactTypes: ["database", "product_research"],
    preferredScenarioFormats: ["metric_analysis_case"],
  },
  DATA_SCIENCE_ML: {
    strategy: "data_first",
    preferredArtifactTypes: ["data", "ai_ml", "document"],
    secondaryArtifactTypes: ["code", "repro_observation"],
    preferredScenarioFormats: ["model_data_evaluation_case"],
  },
  PRODUCT_MANAGEMENT: {
    strategy: "decision_first",
    preferredArtifactTypes: ["decision_board", "product_research", "flow_map"],
    secondaryArtifactTypes: ["document", "state_cards"],
    preferredScenarioFormats: ["product_decision_case"],
  },
  AI_EVALUATION: {
    strategy: "text_first",
    preferredArtifactTypes: ["ai_ml", "document"],
    secondaryArtifactTypes: [],
    preferredScenarioFormats: ["ai_evaluation_case"],
  },
  CUSTOMER_SUPPORT: {
    strategy: "text_first",
    preferredArtifactTypes: ["document", "observability"],
    secondaryArtifactTypes: ["api"],
    preferredScenarioFormats: ["customer_support_troubleshooting"],
  },
  DEVOPS_SRE: {
    strategy: "technical_artifact",
    preferredArtifactTypes: ["observability", "infrastructure", "document"],
    secondaryArtifactTypes: ["architecture"],
    preferredScenarioFormats: ["incident_diagnosis", "reliability_response_case"],
  },
  QA_TEST: {
    strategy: "technical_artifact",
    preferredArtifactTypes: ["repro_observation", "document", "code"],
    secondaryArtifactTypes: ["api", "screen_mock"],
    preferredScenarioFormats: ["test_design_case"],
  },
  SALES_ACCOUNT: {
    strategy: "decision_first",
    preferredArtifactTypes: ["document", "decision_board"],
    secondaryArtifactTypes: ["product_research"],
    preferredScenarioFormats: ["customer_fit_case"],
  },
  UNKNOWN: {
    strategy: "mixed",
    preferredArtifactTypes: ["document", "decision_board"],
    secondaryArtifactTypes: [],
    preferredScenarioFormats: ["role_aware_work_sample"],
  },
};

export function recommendWorkSampleFormats(
  extraction: WorkActivityExtraction
): WorkSampleFormatRecommendation {
  const roleEntry = ROLE_MATRIX[extraction.roleFamily] ?? ROLE_MATRIX.UNKNOWN;
  const sectorArtifacts = sectorSpecificArtifacts(extraction);
  const preferred = unique([
    ...sectorArtifacts.preferred,
    ...roleEntry.preferredArtifactTypes,
  ]);
  const secondary = unique([
    ...roleEntry.secondaryArtifactTypes,
    ...sectorArtifacts.secondary,
  ]).filter((item) => !preferred.includes(item));
  const avoid = unique([
    ...sectorArtifacts.avoid,
    ...extraction.forbiddenArtifactTypes,
  ]) as CreativeArtifactType[];
  return {
    version: WORK_SAMPLE_FORMAT_MATRIX_VERSION,
    strategy: sectorArtifacts.strategy ?? roleEntry.strategy,
    preferredScenarioFormats: unique([
      ...extraction.preferredScenarioFormats,
      ...roleEntry.preferredScenarioFormats,
      ...sectorArtifacts.formats,
    ]),
    preferredArtifactTypes: preferred.slice(0, 7),
    secondaryArtifactTypes: secondary.slice(0, 5),
    avoidArtifactTypes: avoid,
    rationale: [
      `${extraction.roleFamily} roles need ${roleEntry.strategy.replace(/_/g, " ")} work samples.`,
      `${extraction.sector}/${extraction.subSector} adds ${sectorArtifacts.formats.join(", ") || "no extra"} context.`,
      "Matrix is guidance; explicit job evidence and selected scenario remain stronger.",
    ],
  };
}

function sectorSpecificArtifacts(extraction: WorkActivityExtraction): {
  strategy?: WorkSampleFormatRecommendation["strategy"];
  preferred: CreativeArtifactType[];
  secondary: CreativeArtifactType[];
  avoid: CreativeArtifactType[];
  formats: string[];
} {
  if (
    extraction.roleFamily === "UX_UI_DESIGN" &&
    extraction.sector === "Finance" &&
    extraction.subSector === "Digital Banking"
  ) {
    return {
      strategy: "visual_first",
      preferred: ["screen_mock", "flow_map", "component_audit", "accessibility_issue_cards"],
      secondary: ["state_cards", "wireframe_cards", "decision_board"],
      avoid: ["observability", "infrastructure", "database"],
      formats: ["digital_banking_flow_design_review"],
    };
  }
  if (extraction.sector === "Logistics" && ["DATA_ANALYTICS", "BACKEND_ENGINEERING", "FULL_STACK_ENGINEERING"].includes(extraction.roleFamily)) {
    return {
      preferred: ["data", "database"],
      secondary: ["api", "code"],
      avoid: [],
      formats: ["fleet_operations_data_case"],
    };
  }
  if (extraction.sector === "Gaming") {
    return {
      preferred: extraction.roleFamily === "BACKEND_ENGINEERING" ? ["api", "data", "code"] : ["data", "decision_board"],
      secondary: ["observability", "repro_observation"],
      avoid: [],
      formats: ["game_live_ops_work_sample"],
    };
  }
  if (extraction.roleFamily === "UX_UI_DESIGN" && extraction.subSector === "Patient Portal") {
    return {
      strategy: "visual_first",
      preferred: ["screen_mock", "flow_map", "accessibility_issue_cards"],
      secondary: ["state_cards", "component_audit"],
      avoid: ["observability", "infrastructure"],
      formats: ["patient_portal_flow_review"],
    };
  }
  if (extraction.roleFamily === "UX_UI_DESIGN" && extraction.subSector === "Checkout/Catalog") {
    return {
      strategy: "visual_first",
      preferred: ["screen_mock", "flow_map", "state_cards"],
      secondary: ["component_audit", "decision_board"],
      avoid: ["observability", "infrastructure"],
      formats: ["checkout_flow_design_review"],
    };
  }
  if (extraction.roleFamily === "UX_UI_DESIGN" && extraction.subSector === "B2B Admin Platform") {
    return {
      strategy: "visual_first",
      preferred: ["screen_mock", "wireframe_cards", "state_cards"],
      secondary: ["component_audit", "accessibility_issue_cards"],
      avoid: ["observability", "infrastructure"],
      formats: ["admin_panel_design_review"],
    };
  }
  return { preferred: [], secondary: [], avoid: [], formats: [] };
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items.filter(Boolean)));
}
