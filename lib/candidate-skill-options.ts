import {
  CANDIDATE_SKILL_OPTION_BANK,
  MAX_CORE_SKILL_OPTIONS,
  MAX_CORE_SKILL_SELECTIONS,
  MAX_SUPPORTING_SKILL_OPTIONS,
  MAX_SUPPORTING_SKILL_SELECTIONS,
  MIN_CORE_SKILL_OPTIONS,
  MIN_SUPPORTING_SKILL_OPTIONS,
  type PublicCandidateSkillOption,
} from "@/data/mock/candidate-skill-options";

export type CandidateSkillInternalMapping = {
  coreOptionToTestedSkill: Record<string, string | null>;
  supportingOptionIds: string[];
  hiddenTestedSkills: string[];
};

export type CandidateSkillSelectionOptions = {
  coreOptions: PublicCandidateSkillOption[];
  supportingOptions: PublicCandidateSkillOption[];
  internalMapping: CandidateSkillInternalMapping;
};

type CandidateSkillOptionContext = {
  scenarioPackageId?: string;
  roleFamily?: string;
  seniority?: string;
  sector?: string;
  productType?: string;
  jobTitle?: string;
  scenarioTitle?: string;
  scenarioType?: string;
  testedSkills: string[];
  supportingSkills?: string[];
};

type BuildProfileInput = CandidateSkillOptionContext & {
  selectedCoreSkillOptionIds?: string[];
  selectedSupportingSkillOptionIds?: string[];
  selectedSkillOptionIds?: string[];
};

const TESTED_SKILL_OPTION_MAP: Record<string, string[]> = {
  "rest api": ["api_integration", "endpoint_behavior"],
  "api tasarımı": ["reporting_api_design", "api_contract", "api_integration"],
  "api tasarimi": ["reporting_api_design", "api_contract", "api_integration"],
  api: ["api_integration", "endpoint_behavior"],
  endpoint: ["endpoint_behavior", "api_integration"],
  postgresql: ["sql_data_model", "sql"],
  postgres: ["sql_data_model", "sql"],
  sql: ["sql_data_model", "sql"],
  "event tracking": ["event_tracking"],
  event: ["event_tracking"],
  "data validation": ["data_validation"],
  validation: ["data_validation"],
  "metric definition": ["metric_definition"],
  "metric reporting": ["metric_reporting_systems", "reporting_api_design"],
  reporting: ["metric_reporting_systems", "reporting_api_design"],
  report: ["metric_reporting_systems", "reporting_api_design"],
  rapor: ["metric_reporting_systems", "reporting_api_design"],
  metrik: ["metric_definition"],
  metric: ["metric_definition"],
  "funnel analysis": ["funnel_analysis"],
  funnel: ["funnel_analysis"],
  dashboard: ["dashboard_metrics"],
  "mimari standardizasyon": ["architecture_standardization"],
  "mimari standart": ["architecture_standardization"],
  standardizasyon: ["architecture_standardization"],
  architecture: ["architecture_standardization"],
  "full-stack": ["fullstack_product_development"],
  fullstack: ["fullstack_product_development"],
  "teknik iletişim": ["technical_leadership", "technical_communication"],
  "teknik iletisim": ["technical_leadership", "technical_communication"],
  liderlik: ["technical_leadership"],
  "segment cohort": ["segment_cohort_analysis"],
  segment: ["segment_cohort_analysis"],
  cohort: ["segment_cohort_analysis"],
  debugging: ["log_debugging", "error_analysis"],
  debug: ["log_debugging", "error_analysis"],
  "data consistency": ["data_consistency", "data_reconciliation"],
  "veri tutarlılığı": ["data_consistency", "data_reconciliation"],
  react: ["react_components"],
  typescript: ["type_safety"],
  state: ["state_management", "frontend_state_flow"],
  css: ["responsive_ui"],
  html: ["accessibility"],
  "error handling": ["error_analysis", "loading_error_state"],
};

const ROLE_TAXONOMY: Record<
  string,
  { core: string[]; supporting: string[] }
> = {
  backend: {
    core: [
      "api_integration",
      "endpoint_behavior",
      "sql_data_model",
      "log_debugging",
      "error_analysis",
      "data_consistency",
      "idempotency",
      "retry_mechanism",
    ],
    supporting: [
      "queue_events",
      "observability",
      "monitoring_alerting",
      "background_jobs",
      "cache_redis",
      "incident_response",
      "message_broker",
      "data_reconciliation",
      "payment_integration",
      "inventory_management",
    ],
  },
  frontend: {
    core: [
      "react_components",
      "state_management",
      "api_data_fetching",
      "type_safety",
      "loading_error_state",
      "responsive_ui",
      "accessibility",
      "component_testing",
    ],
    supporting: [
      "design_system",
      "storybook",
      "ui_performance",
      "form_management",
      "browser_compatibility",
      "animation_interaction",
      "user_flow",
      "testing_library",
      "component_documentation",
      "visual_regression",
    ],
  },
  fullstack: {
    core: [
      "fullstack_product_development",
      "api_contract",
      "reporting_api_design",
      "production_readiness",
      "backend_data_model",
      "architecture_standardization",
      "request_response_debugging",
      "quality_awareness",
      "technical_communication",
    ],
    supporting: [
      "technical_leadership",
      "metric_reporting_systems",
      "reporting_dashboarding",
      "data_reconciliation",
      "monitoring_alerting",
      "documentation",
      "team_communication",
      "product_logic",
      "event_tracking",
      "data_quality_monitoring",
    ],
  },
  qa: {
    core: [
      "test_scenario_design",
      "regression_analysis",
      "bug_reproduction",
      "api_tests",
      "test_data_management",
      "edge_case_analysis",
      "automation_basics",
      "quality_risk_analysis",
    ],
    supporting: [
      "playwright_cypress",
      "exploratory_testing",
      "accessibility_testing",
      "performance_testing",
      "test_reporting",
      "ci_test_pipeline",
      "mock_data",
      "release_validation",
    ],
  },
  devops: {
    core: [
      "ci_cd",
      "monitoring_alerting",
      "incident_response",
      "container_deployment",
      "cloud_infrastructure",
      "log_metric_trace",
      "rollback_strategy",
      "reliability",
    ],
    supporting: [
      "kubernetes",
      "terraform",
      "security_basics",
      "cost_monitoring",
      "slo_sla",
      "backup_restore",
      "queue_infrastructure",
      "secret_management",
    ],
  },
  data: {
    core: [
      "sql_data_model",
      "event_tracking",
      "data_validation",
      "metric_definition",
      "funnel_analysis",
      "dashboard_metrics",
      "segment_cohort_analysis",
      "problem_solving",
    ],
    supporting: [
      "product_analytics_tools",
      "looker_metabase",
      "retention_analysis",
      "data_quality_monitoring",
      "experiment_ab_testing",
      "basic_statistics",
      "data_storytelling",
      "stakeholder_communication",
    ],
  },
  fallback: {
    core: [
      "problem_solving",
      "technical_communication",
      "log_debugging",
      "api_data_flow",
      "data_modeling",
      "quality_awareness",
    ],
    supporting: [
      "documentation",
      "team_communication",
      "test_approach",
      "operational_awareness",
      "product_logic",
      "user_impact",
      "observability",
      "incident_response",
    ],
  },
};

const SECTOR_MODIFIERS: Record<
  string,
  { core?: string[]; supporting: string[] }
> = {
  ecommerce: {
    core: ["order_state"],
    supporting: [
      "payment_integration",
      "inventory_management",
      "data_reconciliation",
      "checkout_flow",
      "fraud_basic_risk",
      "refund_return_flow",
      "queue_events",
    ],
  },
  saas: {
    core: ["auth_permission_flow", "feature_flag", "billing_subscription"],
    supporting: [
      "tenant_data",
      "audit_log",
      "admin_dashboard",
      "entitlement_state",
      "observability",
    ],
  },
  gaming: {
    core: ["game_state", "client_server_sync", "session_management"],
    supporting: [
      "matchmaking",
      "latency",
      "telemetry_liveops",
      "in_game_economy",
      "leaderboard",
      "real_time_event_processing",
    ],
  },
  fintech: {
    core: ["transaction_integrity", "ledger_balance_consistency", "idempotency"],
    supporting: [
      "audit_trail",
      "data_reconciliation",
      "fraud_signal",
      "compliance_basics",
      "payment_settlement",
    ],
  },
  telecom: {
    core: ["service_provisioning", "subscriber_state", "network_api_integration"],
    supporting: [
      "sla_uptime",
      "incident_response",
      "high_volume_events",
      "data_reconciliation",
      "operational_dashboard",
      "retry_mechanism",
    ],
  },
  healthcare: {
    core: ["access_control", "patient_record_consistency", "data_privacy"],
    supporting: [
      "audit_trail",
      "integration_reliability",
      "compliance_basics",
      "data_accuracy",
    ],
  },
  edtech: {
    core: ["progress_tracking", "assessment_integrity", "content_delivery"],
    supporting: [
      "accessibility",
      "user_engagement",
      "reporting_dashboarding",
      "data_accuracy",
    ],
  },
  recruitment: {
    core: ["candidate_pipeline", "role_skill_matching", "scorecard_rubric"],
    supporting: [
      "interview_workflow",
      "notification_flow",
      "data_privacy",
      "reporting_dashboarding",
    ],
  },
  default: {
    core: ["product_logic", "operational_awareness", "data_consistency"],
    supporting: ["debugging_data_pipeline", "user_impact", "test_approach"],
  },
};

const DATA_ANALYTICS_BLOCKED_DEFAULT_OPTION_IDS = new Set([
  "auth_permission_flow",
  "feature_flag",
  "billing_subscription",
  "tenant_data",
  "audit_log",
  "admin_dashboard",
  "entitlement_state",
  "observability",
  "container_deployment",
  "cloud_infrastructure",
  "kubernetes",
  "terraform",
  "security_basics",
  "cost_monitoring",
  "slo_sla",
  "backup_restore",
  "queue_infrastructure",
]);

const DATA_ANALYTICS_CANONICAL_CORE_IDS = [
  "sql_data_model",
  "event_tracking",
  "data_validation",
  "metric_definition",
  "funnel_analysis",
  "dashboard_metrics",
  "segment_cohort_analysis",
  "problem_solving",
] as const;

const DATA_ANALYTICS_CANONICAL_SUPPORTING_IDS = [
  "product_analytics_tools",
  "looker_metabase",
  "retention_analysis",
  "data_quality_monitoring",
  "experiment_ab_testing",
  "basic_statistics",
  "data_storytelling",
  "stakeholder_communication",
] as const;

export function buildCandidateSkillSelectionOptions(
  context: CandidateSkillOptionContext
): CandidateSkillSelectionOptions {
  const testedSkills = dedupeStrings(context.testedSkills);
  const role = roleKeyForContext(context);
  if (role === "data") {
    return buildDataAnalyticsCandidateSkillSelectionOptions(context, testedSkills);
  }

  const byId = optionBankById();
  const coreOptionToTestedSkill: Record<string, string | null> = {};
  const coreIds: string[] = [];

  for (const testedSkill of testedSkills) {
    const ids = optionIdsForTestedSkill(testedSkill);
    const id = ids.find((candidateId) => !coreIds.includes(candidateId));
    if (!id) continue;
    if (!byId.has(id)) continue;
    coreIds.push(id);
    coreOptionToTestedSkill[id] = testedSkill;
  }

  const roleProfile = ROLE_TAXONOMY[role] ?? ROLE_TAXONOMY.fallback;
  const sectorProfile = sectorModifierForContext(context);
  const blockedDefaultOptionIds = new Set<string>();
  const corePool = dedupeStrings(
    role === "fullstack"
      ? [
          ...coreIds,
          ...roleProfile.core,
          ...(sectorProfile.core ?? []),
          ...ROLE_TAXONOMY.fallback.core,
        ]
      : [
          ...coreIds,
          ...(sectorProfile.core ?? []),
          ...roleProfile.core,
          ...ROLE_TAXONOMY.fallback.core,
        ]
  );

  for (const id of corePool) {
    if (coreIds.length >= MAX_CORE_SKILL_OPTIONS) break;
    if (!byId.has(id) || coreIds.includes(id)) continue;
    coreIds.push(id);
    coreOptionToTestedSkill[id] = null;
  }

  for (const option of CANDIDATE_SKILL_OPTION_BANK) {
    if (coreIds.length >= MIN_CORE_SKILL_OPTIONS) break;
    if (coreIds.includes(option.id)) continue;
    coreIds.push(option.id);
    coreOptionToTestedSkill[option.id] = null;
  }

  const supportingIds: string[] = [];
  const supportPool = dedupeStrings([
    ...sectorProfile.supporting,
    ...roleProfile.supporting,
    ...(context.supportingSkills ?? []).map((skill) => optionForSkill(skill)?.id ?? ""),
    ...ROLE_TAXONOMY.fallback.supporting,
  ]);
  for (const id of supportPool) {
    if (supportingIds.length >= MAX_SUPPORTING_SKILL_OPTIONS) break;
    if (blockedDefaultOptionIds.has(id)) continue;
    if (!byId.has(id) || coreIds.includes(id) || supportingIds.includes(id)) {
      continue;
    }
    supportingIds.push(id);
  }

  for (const option of CANDIDATE_SKILL_OPTION_BANK) {
    if (supportingIds.length >= MIN_SUPPORTING_SKILL_OPTIONS) break;
    if (blockedDefaultOptionIds.has(option.id)) continue;
    if (coreIds.includes(option.id) || supportingIds.includes(option.id)) continue;
    supportingIds.push(option.id);
  }

  const seed = contextSeed(context, testedSkills);
  const coreOptions = dedupeOptions(
    stableShuffle(
    coreIds.map((id) => optionByIdStrict(id)),
    `${seed}:core`
    )
  );
  const supportingOptions = dedupeOptions(
    stableShuffle(
    supportingIds.map((id) => optionByIdStrict(id)),
    `${seed}:supporting`
    )
  );

  return {
    coreOptions,
    supportingOptions,
    internalMapping: {
      coreOptionToTestedSkill,
      supportingOptionIds: supportingOptions.map((option) => option.id),
      hiddenTestedSkills: testedSkills,
    },
  };
}

function buildDataAnalyticsCandidateSkillSelectionOptions(
  context: CandidateSkillOptionContext,
  testedSkills: string[]
): CandidateSkillSelectionOptions {
  const byId = optionBankById();
  const coreOptionToTestedSkill: Record<string, string | null> = {};
  const coreIds = [...DATA_ANALYTICS_CANONICAL_CORE_IDS];
  const explicitSupportingIds = explicitDataAnalyticsContextOptionIds(context);
  const supportingIds = dedupeStrings([
    ...DATA_ANALYTICS_CANONICAL_SUPPORTING_IDS,
    ...explicitSupportingIds,
  ])
    .filter((id) => byId.has(id))
    .filter((id) => !coreIds.includes(id as typeof coreIds[number]))
    .slice(0, MAX_SUPPORTING_SKILL_OPTIONS);

  for (const id of coreIds) {
    coreOptionToTestedSkill[id] = dataAnalyticsTestedSkillForOption(id, testedSkills);
  }

  return {
    coreOptions: coreIds.map((id) => optionByIdStrict(id)),
    supportingOptions: supportingIds.map((id) => optionByIdStrict(id)),
    internalMapping: {
      coreOptionToTestedSkill,
      supportingOptionIds: supportingIds,
      hiddenTestedSkills: testedSkills,
    },
  };
}

function dataAnalyticsTestedSkillForOption(
  optionId: string,
  testedSkills: string[]
) {
  const normalized = testedSkills.map((skill) => ({
    original: skill,
    value: normalize(skill),
  }));
  const find = (...patterns: RegExp[]) =>
    normalized.find(({ value }) => patterns.some((pattern) => pattern.test(value)))
      ?.original ?? null;

  switch (optionId) {
    case "sql_data_model":
      return find(/\bsql\b/, /veri model/, /data model/);
    case "event_tracking":
      return find(/event tracking/, /\bevent\b/);
    case "data_validation":
      return find(/data validation/, /veri dogrul/, /veri doğrul/, /validation/);
    case "metric_definition":
      return find(/metric definition/, /metrik/, /metric/);
    case "funnel_analysis":
      return find(/funnel analysis/, /funnel/, /conversion/, /donusum/, /dönüşüm/);
    case "dashboard_metrics":
      return (
        find(/metric definition/, /metrik/, /metric/) ??
        find(/data validation/, /validation/, /veri dogrul/, /veri doğrul/)
      );
    case "segment_cohort_analysis":
      return (
        find(/funnel analysis/, /funnel/) ??
        find(/data validation/, /validation/, /veri dogrul/, /veri doğrul/)
      );
    default:
      return null;
  }
}

function explicitDataAnalyticsContextOptionIds(context: CandidateSkillOptionContext) {
  const explicitText = [
    context.jobTitle,
    context.scenarioTitle,
    context.scenarioType,
    context.testedSkills.join(" "),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replaceAll("ı", "i");
  const ids: string[] = [];
  if (/billing|subscription|abonelik|plan/.test(explicitText)) {
    ids.push("billing_subscription");
  }
  if (/feature flag|rollout|deney bayragi/.test(explicitText)) {
    ids.push("feature_flag");
  }
  if (/auth|permission|yetki|access/.test(explicitText)) {
    ids.push("auth_permission_flow");
  }
  if (/entitlement|hak/.test(explicitText)) ids.push("entitlement_state");
  if (/slo|sla/.test(explicitText)) ids.push("slo_sla");
  return ids;
}

export function buildPublicCandidateSkillOptions(
  context: CandidateSkillOptionContext
): PublicCandidateSkillOption[] {
  const { coreOptions, supportingOptions } =
    buildCandidateSkillSelectionOptions(context);
  return [...coreOptions, ...supportingOptions];
}

export function buildCandidateSkillProfileFromOptionIds({
  selectedCoreSkillOptionIds,
  selectedSupportingSkillOptionIds,
  selectedSkillOptionIds,
  ...context
}: BuildProfileInput) {
  const selection = buildCandidateSkillSelectionOptions(context);
  const allowedCoreIds = new Set(selection.coreOptions.map((option) => option.id));
  const allowedSupportingIds = new Set(
    selection.supportingOptions.map((option) => option.id)
  );
  const legacySelectedIds = dedupeStrings(selectedSkillOptionIds ?? []);
  const coreSelected = dedupeStrings(
    selectedCoreSkillOptionIds?.length
      ? selectedCoreSkillOptionIds
      : legacySelectedIds.filter((id) => allowedCoreIds.has(id))
  )
    .filter((id) => allowedCoreIds.has(id))
    .slice(0, MAX_CORE_SKILL_SELECTIONS);
  const supportingSelected = dedupeStrings(
    selectedSupportingSkillOptionIds?.length
      ? selectedSupportingSkillOptionIds
      : legacySelectedIds.filter((id) => !allowedCoreIds.has(id))
  )
    .filter((id) => allowedSupportingIds.has(id))
    .slice(0, MAX_SUPPORTING_SKILL_SELECTIONS);

  const testedSkills = selection.internalMapping.hiddenTestedSkills;
  const mappedSet = new Set(
    coreSelected
      .map((id) => selection.internalMapping.coreOptionToTestedSkill[id])
      .filter((skill): skill is string => Boolean(skill))
      .map(normalize)
  );
  const selectedMappedTestedSkills = testedSkills.filter((testedSkill) =>
    mappedSet.has(normalize(testedSkill))
  );
  const ratio = testedSkills.length
    ? selectedMappedTestedSkills.length / testedSkills.length
    : null;
  const selectedSupportingSkills = supportingSelected
    .map((id) => selection.supportingOptions.find((option) => option.id === id))
    .filter((option): option is PublicCandidateSkillOption => Boolean(option))
    .map((option) => option.label);
  const combinedSelectedIds = [...coreSelected, ...supportingSelected];

  return {
    displayedCoreSkillOptions: selection.coreOptions.map(toSnapshotOption),
    displayedSupportingSkillOptions:
      selection.supportingOptions.map(toSnapshotOption),
    displayedSkillOptions: [
      ...selection.coreOptions,
      ...selection.supportingOptions,
    ].map(toSnapshotOption),
    selectedCoreSkillOptionIds: coreSelected,
    selectedSupportingSkillOptionIds: supportingSelected,
    selectedSkillOptionIds: combinedSelectedIds,
    selectedCandidateSkillOptionIds: combinedSelectedIds,
    testedSkills,
    selectedMappedTestedSkills,
    selectedTestedSkills: selectedMappedTestedSkills,
    coreSkillMatchRatio: ratio,
    coreSkillMatchScore: ratio === null ? null : Math.round(ratio * 100),
    testedSkillMatchRatio: ratio,
    requiredSkillMatchScore: ratio === null ? null : Math.round(ratio * 100),
    selectedSupportingSkills,
    supportingSkills: selectedSupportingSkills,
    supportingSkillsScored: false as const,
  };
}

export function candidateSkillOptionIds(
  options: readonly PublicCandidateSkillOption[]
) {
  return options.map((option) => option.id);
}

function optionIdsForTestedSkill(skill: string) {
  const normalized = normalize(skill);
  for (const [key, ids] of Object.entries(TESTED_SKILL_OPTION_MAP)) {
    if (normalized.includes(key)) return ids;
  }
  if (/api|endpoint|request|response/.test(normalized)) {
    return ["api_integration", "endpoint_behavior"];
  }
  if (/sql|db|database|veri model/.test(normalized)) {
    return ["sql_data_model", "sql"];
  }
  if (/event|tracking/.test(normalized)) return ["event_tracking"];
  if (/dashboard|report|rapor/.test(normalized)) {
    return ["reporting_api_design", "metric_reporting_systems", "dashboard_metrics"];
  }
  if (/mimari|architecture|standard|standart/.test(normalized)) {
    return ["architecture_standardization", "api_contract"];
  }
  if (/full.?stack|fullstack|ürün geliştirme|urun gelistirme/.test(normalized)) {
    return ["fullstack_product_development"];
  }
  if (/liderlik|iletişim|iletisim|review|mentorluk/.test(normalized)) {
    return ["technical_leadership", "technical_communication"];
  }
  if (/production|operasyon|reliability|güvenilir|guvenilir/.test(normalized)) {
    return ["production_readiness", "operational_awareness"];
  }
  if (/metric|metrik/.test(normalized)) return ["metric_definition"];
  if (/validation|dogrul|doğrul|quality|kalite/.test(normalized)) {
    return ["data_validation"];
  }
  if (/funnel|conversion|dönüşüm|donusum/.test(normalized)) {
    return ["funnel_analysis"];
  }
  if (/segment|cohort/.test(normalized)) return ["segment_cohort_analysis"];
  if (/debug|log|hata/.test(normalized)) {
    return ["log_debugging", "error_analysis"];
  }
  if (/consistency|tutarl/.test(normalized)) {
    return ["data_consistency", "data_reconciliation"];
  }
  return ["problem_solving"];
}

function roleKeyForContext(context: CandidateSkillOptionContext) {
  const text = contextText(context);
  const roleText = [
    context.roleFamily,
    context.jobTitle,
    context.scenarioTitle,
    context.scenarioType,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replaceAll("ı", "i");
  if (/full.?stack|fullstack/.test(text)) return "fullstack";
  if (
    /data\s*\/?\s*analytics|data analyst|product data|analytics|analyst|bi\b|etl|warehouse|metric|metrik|dashboard|funnel/.test(
      roleText
    )
  ) {
    return "data";
  }
  if (/frontend|front.?end|react|ui|product frontend/.test(text)) {
    return "frontend";
  }
  if (/backend|back.?end|api|service|servis/.test(text)) return "backend";
  if (/\bqa\b|quality|test engineer/.test(text)) return "qa";
  if (/devops|sre|platform|infrastructure/.test(text)) return "devops";
  return "fallback";
}

function sectorModifierForContext(context: CandidateSkillOptionContext) {
  const text = contextText(context);
  if (/e-?commerce|marketplace|retail|payment|inventory|sipariş|stok/.test(text)) {
    return SECTOR_MODIFIERS.ecommerce;
  }
  if (/saas|subscription|billing|tenant|permission|coreops/.test(text)) {
    return SECTOR_MODIFIERS.saas;
  }
  if (/gaming|game|matchmaking|liveops|latency/.test(text)) {
    return SECTOR_MODIFIERS.gaming;
  }
  if (/fintech|bank|transaction|ledger|settlement/.test(text)) {
    return SECTOR_MODIFIERS.fintech;
  }
  if (/telecom|telco|subscriber|network|provisioning/.test(text)) {
    return SECTOR_MODIFIERS.telecom;
  }
  if (/health|patient|medical/.test(text)) return SECTOR_MODIFIERS.healthcare;
  if (/edtech|education|learning/.test(text)) return SECTOR_MODIFIERS.edtech;
  if (/recruit|hr|candidate|talent/.test(text)) {
    return SECTOR_MODIFIERS.recruitment;
  }
  return SECTOR_MODIFIERS.default;
}

function optionForSkill(skill: string) {
  const normalized = normalize(skill);
  return CANDIDATE_SKILL_OPTION_BANK.find((option) => {
    const optionText = normalize(`${option.id} ${option.label}`);
    return optionText.includes(normalized) || normalized.includes(option.id);
  });
}

function optionByIdStrict(id: string): PublicCandidateSkillOption {
  const option = optionBankById().get(id);
  if (!option) throw new Error(`Unknown candidate skill option: ${id}`);
  return option;
}

function optionBankById() {
  return new Map<string, PublicCandidateSkillOption>(
    CANDIDATE_SKILL_OPTION_BANK.map((option) => [option.id, option])
  );
}

function toSnapshotOption({ id, label }: PublicCandidateSkillOption) {
  return { id, label };
}

function contextSeed(
  context: CandidateSkillOptionContext,
  testedSkills: string[]
) {
  return [
    context.scenarioPackageId,
    context.roleFamily,
    context.seniority,
    context.sector,
    context.productType,
    context.jobTitle,
    context.scenarioTitle,
    context.scenarioType,
    testedSkills.join("|"),
  ]
    .filter(Boolean)
    .join("|");
}

function contextText(context: CandidateSkillOptionContext) {
  return [
    context.roleFamily,
    context.seniority,
    context.sector,
    context.productType,
    context.jobTitle,
    context.scenarioTitle,
    context.scenarioType,
    context.supportingSkills?.join(" "),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replaceAll("ı", "i");
}

function stableShuffle<T extends { id: string }>(items: T[], seed: string) {
  return [...items].sort(
    (left, right) =>
      stableHash(`${seed}:${left.id}`) - stableHash(`${seed}:${right.id}`)
  );
}

function dedupeOptions<T extends { id: string; label: string }>(items: T[]) {
  const seenIds = new Set<string>();
  const seenLabels = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const labelKey = normalize(item.label);
    if (seenIds.has(item.id) || seenLabels.has(labelKey)) continue;
    seenIds.add(item.id);
    seenLabels.add(labelKey);
    result.push(item);
  }
  return result;
}

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function dedupeStrings(values: readonly string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const clean = value.trim();
    const key = normalize(clean);
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

function normalize(value: string) {
  return value.toLowerCase().replaceAll("ı", "i").trim();
}
