export const ROLE_CAPABILITY_TAXONOMY_VERSION =
  "role-capability-taxonomy-v2" as const;
export const LEGACY_ROLE_CAPABILITY_TAXONOMY_VERSION =
  "role-capability-taxonomy-v1" as const;

export const ROLE_CAPABILITY_FAMILY_IDS = [
  "software_application_engineering",
  "ai_ml_intelligent_systems",
  "data_analytics_information",
  "quality_engineering_testing",
  "platform_cloud_devops_sre",
  "cybersecurity_privacy_trust",
  "architecture_systems_design",
  "product_project_delivery",
  "ux_research_design_content",
  "business_analysis_process_transformation",
  "it_operations_network_service_support",
  "solutions_implementation_technical_consulting",
  "enterprise_applications_automation",
  "embedded_firmware_hardware_robotics_iot_ot",
  "game_interactive_media_engineering",
  "computational_science_simulation_quant",
  "technical_documentation_developer_education",
  "engineering_management_technology_leadership",
] as const;

export type RoleCapabilityFamilyId =
  (typeof ROLE_CAPABILITY_FAMILY_IDS)[number];

export const ROLE_CLASSIFICATION_SOURCES = [
  "explicit_role_family",
  "exact_job_title",
  "strong_title_inference",
  "task_context",
  "skill_fallback",
  "default",
] as const;

export type RoleClassificationSource =
  (typeof ROLE_CLASSIFICATION_SOURCES)[number];

export type RoleClassificationEvidence = {
  origin: RoleClassificationSource;
  value: string;
  weight: number;
  quote?: string;
};

export type RoleCapabilityClassification = {
  version: typeof ROLE_CAPABILITY_TAXONOMY_VERSION;
  primaryFamilyId: RoleCapabilityFamilyId;
  source: RoleClassificationSource;
  confidence: number;
  evidence: RoleClassificationEvidence[];
  explicitRoleFamily: string | null;
  titleInferredFamilyId: RoleCapabilityFamilyId | null;
  mismatch: boolean;
  warnings: string[];
};

export type RoleCapabilityResolutionInput = {
  roleFamily?: string | null;
  jobTitle?: string | null;
  candidateTask?: string | null;
  problemContext?: string | null;
  scenarioType?: string | null;
  measuredSkillAreas?: readonly string[];
  testedSkills?: readonly string[];
  supportingSkills?: readonly string[];
};

const SOURCE_CONFIDENCE: Record<RoleClassificationSource, number> = {
  explicit_role_family: 0.98,
  exact_job_title: 0.92,
  strong_title_inference: 0.84,
  task_context: 0.7,
  skill_fallback: 0.56,
  default: 0.38,
};

const SOURCE_WEIGHT: Record<RoleClassificationSource, number> = {
  explicit_role_family: 1,
  exact_job_title: 0.9,
  strong_title_inference: 0.78,
  task_context: 0.62,
  skill_fallback: 0.45,
  default: 0.2,
};

const GENERIC_ROLE_FAMILIES = new Set([
  "",
  "other",
  "unknown",
  "generic",
  "unspecified",
  "not specified",
  "belirtilmedi",
  "diger",
]);

const EXPLICIT_ROLE_FAMILY_ALIASES = aliasMap({
  software_application_engineering: [
    "frontend",
    "frontend development",
    "frontend engineering",
    "backend",
    "backend development",
    "backend engineering",
    "full stack",
    "fullstack",
    "full stack development",
    "full stack engineering",
    "mobile",
    "mobile development",
    "mobile engineering",
    "web developer",
    "software engineering",
    "software engineer",
    "application developer",
  ],
  ai_ml_intelligent_systems: [
    "ai engineering",
    "ai evaluation",
    "ai ml",
    "ai ml engineering",
    "ml engineering",
    "machine learning engineering",
    "ai response evaluation",
    "applied ai ml llm",
  ],
  data_analytics_information: [
    "data analytics",
    "data analyst",
    "data engineering",
    "data engineer",
    "data",
    "analytics",
    "business intelligence",
    "bi analytics",
  ],
  quality_engineering_testing: [
    "qa test automation",
    "qa",
    "quality assurance",
    "quality engineering",
    "test automation",
  ],
  platform_cloud_devops_sre: [
    "devops platform",
    "devops sre",
    "devops",
    "sre",
    "site reliability engineering",
    "platform engineering",
    "infrastructure engineering",
    "database administration",
  ],
  cybersecurity_privacy_trust: [
    "cybersecurity",
    "security engineering",
    "privacy engineering",
  ],
  architecture_systems_design: [
    "architecture",
    "systems architecture",
    "system architecture",
  ],
  product_project_delivery: [
    "product management",
    "project delivery",
    "product delivery",
  ],
  ux_research_design_content: [
    "ux",
    "ui design",
    "product designer",
    "ux designer",
    "ui designer",
    "ux ui designer",
    "ux ui design",
    "ux product",
    "digital product designer",
    "user experience designer",
    "interaction designer",
    "ux research design content",
  ],
  business_analysis_process_transformation: [
    "business analysis",
    "process transformation",
  ],
  it_operations_network_service_support: [
    "it operations",
    "technical support",
    "network operations",
    "service support",
  ],
  solutions_implementation_technical_consulting: [
    "solutions implementation",
    "support implementation",
    "implementation consulting",
    "technical consulting",
  ],
  enterprise_applications_automation: [
    "enterprise applications",
    "enterprise automation",
  ],
  embedded_firmware_hardware_robotics_iot_ot: [
    "embedded systems",
    "firmware",
    "hardware robotics iot ot",
  ],
  game_interactive_media_engineering: [
    "game development",
    "game design",
    "game engineering",
    "interactive media engineering",
  ],
  computational_science_simulation_quant: [
    "computational science",
    "simulation engineering",
    "quant engineering",
  ],
  technical_documentation_developer_education: [
    "technical documentation",
    "developer education",
  ],
  engineering_management_technology_leadership: [
    "engineering management",
    "technology leadership",
  ],
});

const EXACT_JOB_TITLE_ALIASES = aliasMap({
  software_application_engineering: [
    "frontend developer",
    "frontend engineer",
    "front end developer",
    "front end engineer",
    "backend developer",
    "backend engineer",
    "back end developer",
    "back end engineer",
    "full stack developer",
    "full stack engineer",
    "fullstack developer",
    "fullstack engineer",
    "mobile developer",
    "mobile engineer",
    "ios developer",
    "ios engineer",
    "android developer",
    "android engineer",
    "web developer",
    "web application developer",
    "software engineer",
    "software developer",
    "application developer",
    "application engineer",
  ],
  ux_research_design_content: [
    "product designer",
    "ux designer",
    "ui designer",
    "ux ui designer",
    "digital product designer",
    "user experience designer",
    "interaction designer",
  ],
  ai_ml_intelligent_systems: [
    "ai engineer",
    "ai ml engineer",
    "ml engineer",
    "machine learning engineer",
    "artificial intelligence engineer",
    "llm engineer",
  ],
  data_analytics_information: [
    "data analyst",
    "data engineer",
    "analytics engineer",
    "business intelligence analyst",
    "bi analyst",
    "data scientist",
  ],
  platform_cloud_devops_sre: [
    "devops engineer",
    "site reliability engineer",
    "sre engineer",
    "platform engineer",
    "infrastructure engineer",
    "cloud engineer",
  ],
  quality_engineering_testing: [
    "qa engineer",
    "quality assurance engineer",
    "quality engineer",
    "test automation engineer",
    "software test engineer",
    "sdet",
  ],
  cybersecurity_privacy_trust: [
    "security engineer",
    "cybersecurity engineer",
    "cybersecurity analyst",
    "privacy engineer",
  ],
  architecture_systems_design: [
    "software architect",
    "system architect",
    "solutions architect",
  ],
  product_project_delivery: [
    "product manager",
    "product owner",
    "technical product manager",
    "project manager",
  ],
  business_analysis_process_transformation: [
    "business analyst",
    "process analyst",
  ],
  it_operations_network_service_support: [
    "technical support engineer",
    "support engineer",
    "network engineer",
    "service desk engineer",
  ],
  solutions_implementation_technical_consulting: [
    "solutions engineer",
    "implementation consultant",
    "technical consultant",
  ],
  enterprise_applications_automation: [
    "enterprise application engineer",
    "automation consultant",
  ],
  embedded_firmware_hardware_robotics_iot_ot: [
    "embedded software engineer",
    "firmware engineer",
    "robotics engineer",
    "iot engineer",
  ],
  game_interactive_media_engineering: [
    "game developer",
    "game engineer",
    "gameplay engineer",
  ],
  computational_science_simulation_quant: [
    "simulation engineer",
    "quant developer",
    "quantitative developer",
  ],
  technical_documentation_developer_education: [
    "technical writer",
    "developer educator",
  ],
  engineering_management_technology_leadership: [
    "engineering manager",
    "technology director",
    "vp engineering",
    "chief technology officer",
  ],
});

type SemanticSignal = {
  familyId: RoleCapabilityFamilyId;
  patterns: RegExp[];
};

const TASK_CONTEXT_SIGNALS: SemanticSignal[] = [
  signal("software_application_engineering", [
    /\b(frontend|front end|backend|back end|full stack|mobile app|web app)\b/,
    /\b(source code|codebase|api endpoint|component state|application flow)\b/,
    /\b(kod tabani|kaynak kod|uygulama akisi|bilesen state)\b/,
  ]),
  signal("ux_research_design_content", [
    /\b(user experience|ux research|usability study|interaction design|wireframe|prototype)\b/,
    /\b(kullanici deneyimi|kullanilabilirlik arastirmasi|etkilesim tasarimi)\b/,
  ]),
  signal("ai_ml_intelligent_systems", [
    /\b(machine learning model|llm workflow|rag pipeline|model evaluation|prompt evaluation)\b/,
    /\b(yapay zeka modeli|model degerlendirme)\b/,
  ]),
  signal("data_analytics_information", [
    /\b(sql query|analytics dashboard|data pipeline|data model|business intelligence)\b/,
    /\b(veri analizi|veri hatti|analitik dashboard)\b/,
  ]),
  signal("quality_engineering_testing", [
    /\b(test automation|quality assurance|regression suite|test plan|coverage report)\b/,
    /\b(test otomasyonu|kalite guvencesi|regresyon paketi)\b/,
  ]),
  signal("platform_cloud_devops_sre", [
    /\b(ci cd|kubernetes cluster|cloud infrastructure|deployment pipeline|site reliability)\b/,
    /\b(incident response|on call|observability stack)\b/,
  ]),
  signal("cybersecurity_privacy_trust", [
    /\b(threat model|security assessment|vulnerability review|privacy risk)\b/,
  ]),
  signal("product_project_delivery", [
    /\b(product roadmap|product decision|stakeholder prioritization|user story)\b/,
  ]),
  signal("it_operations_network_service_support", [
    /\b(service desk|support ticket|network outage|sla breach)\b/,
  ]),
  signal("embedded_firmware_hardware_robotics_iot_ot", [
    /\b(embedded device|firmware update|sensor protocol|robot controller)\b/,
  ]),
  signal("game_interactive_media_engineering", [
    /\b(gameplay system|unity project|unreal project|game engine)\b/,
  ]),
];

const SKILL_SIGNALS: SemanticSignal[] = [
  signal("software_application_engineering", [
    /\b(frontend development|backend development|full stack development|mobile development)\b/,
    /\b(react|next js|node js|spring boot|api response handling|state management)\b/,
  ]),
  signal("ux_research_design_content", [
    /\b(ux research|ui design|interaction design|usability|accessibility|design systems|responsive design)\b/,
  ]),
  signal("ai_ml_intelligent_systems", [
    /\b(machine learning|llm|rag|prompt engineering|model evaluation)\b/,
  ]),
  signal("data_analytics_information", [
    /\b(sql|data visualization|analytics|business intelligence|data engineering)\b/,
  ]),
  signal("quality_engineering_testing", [
    /\b(qa|test automation|frontend testing|backend testing|regression testing)\b/,
  ]),
  signal("platform_cloud_devops_sre", [
    /\b(devops|sre|kubernetes|docker|ci cd|observability)\b/,
  ]),
  signal("cybersecurity_privacy_trust", [
    /\b(cybersecurity|threat modeling|application security|privacy engineering)\b/,
  ]),
];

export function normalizeRoleIdentity(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/[\\/]+/g, " ")
    .replace(/[-_]+/g, " ")
    .replace(/[^a-z0-9+#. ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveRoleCapabilityClassification(
  input: RoleCapabilityResolutionInput
): RoleCapabilityClassification {
  const explicitValue = cleanOriginal(input.roleFamily);
  const normalizedRoleFamily = normalizeRoleIdentity(explicitValue);
  const explicitFamily = GENERIC_ROLE_FAMILIES.has(normalizedRoleFamily)
    ? null
    : EXPLICIT_ROLE_FAMILY_ALIASES.get(normalizedRoleFamily) ?? null;
  const titleDecision = resolveTitle(input.jobTitle);

  if (explicitFamily) {
    return decision({
      familyId: explicitFamily,
      source: "explicit_role_family",
      value: explicitValue || normalizedRoleFamily,
      explicitRoleFamily: explicitValue,
      titleInferredFamilyId: titleDecision?.familyId ?? null,
    });
  }

  if (titleDecision) {
    return decision({
      familyId: titleDecision.familyId,
      source: titleDecision.source,
      value: cleanOriginal(input.jobTitle) || normalizeRoleIdentity(input.jobTitle),
      explicitRoleFamily: explicitValue,
      titleInferredFamilyId: titleDecision.familyId,
    });
  }

  const taskDecision = resolveSemanticSignals(
    [
      { origin: "candidate_task", value: input.candidateTask, weight: 4 },
      { origin: "problem_context", value: input.problemContext, weight: 2 },
      { origin: "scenario_type", value: input.scenarioType, weight: 0.75 },
    ],
    TASK_CONTEXT_SIGNALS
  );
  if (taskDecision) {
    return decision({
      familyId: taskDecision,
      source: "task_context",
      value: taskDecision,
      explicitRoleFamily: explicitValue,
      titleInferredFamilyId: null,
    });
  }

  const skillDecision = resolveSemanticSignals(
    [
      ...(input.measuredSkillAreas ?? []).map((value) => ({
        origin: "measured_skill",
        value,
        weight: 2,
      })),
      ...(input.testedSkills ?? []).map((value) => ({
        origin: "tested_skill",
        value,
        weight: 1.5,
      })),
      ...(input.supportingSkills ?? []).map((value) => ({
        origin: "supporting_skill",
        value,
        weight: 0.75,
      })),
    ],
    SKILL_SIGNALS
  );
  if (skillDecision) {
    return decision({
      familyId: skillDecision,
      source: "skill_fallback",
      value: skillDecision,
      explicitRoleFamily: explicitValue,
      titleInferredFamilyId: null,
    });
  }

  return decision({
    familyId: "software_application_engineering",
    source: "default",
    value: "software_application_engineering",
    explicitRoleFamily: explicitValue,
    titleInferredFamilyId: null,
  });
}

function resolveTitle(value: unknown): {
  familyId: RoleCapabilityFamilyId;
  source: "exact_job_title" | "strong_title_inference";
} | null {
  const normalized = normalizeRoleIdentity(value);
  if (!normalized) return null;
  const core = stripControlledTitleModifiers(normalized);
  const exact = EXACT_JOB_TITLE_ALIASES.get(core);
  if (exact) return { familyId: exact, source: "exact_job_title" };

  const tokens = new Set(core.split(" ").filter(Boolean));
  const has = (...values: string[]) => values.every((item) => tokens.has(item));
  const hasAny = (...values: string[]) => values.some((item) => tokens.has(item));

  if (has("game", "designer")) {
    return {
      familyId: "game_interactive_media_engineering",
      source: "strong_title_inference",
    };
  }
  if (
    (hasAny("frontend", "backend", "fullstack", "mobile") &&
      hasAny("developer", "engineer")) ||
    (has("front", "end") && hasAny("developer", "engineer")) ||
    (has("back", "end") && hasAny("developer", "engineer")) ||
    (has("full", "stack") && hasAny("developer", "engineer"))
  ) {
    return {
      familyId: "software_application_engineering",
      source: "strong_title_inference",
    };
  }
  if (
    (hasAny("ux", "ui") && hasAny("designer", "researcher")) ||
    has("product", "designer") ||
    has("interaction", "designer") ||
    has("experience", "designer")
  ) {
    return {
      familyId: "ux_research_design_content",
      source: "strong_title_inference",
    };
  }
  if (
    (hasAny("ai", "ml", "llm") && hasAny("engineer", "developer")) ||
    (has("machine", "learning") && hasAny("engineer", "developer"))
  ) {
    return {
      familyId: "ai_ml_intelligent_systems",
      source: "strong_title_inference",
    };
  }
  if (
    hasAny("data", "analytics", "bi") &&
    hasAny("analyst", "engineer", "scientist", "developer")
  ) {
    return {
      familyId: "data_analytics_information",
      source: "strong_title_inference",
    };
  }
  if (
    (hasAny("devops", "sre", "platform", "infrastructure", "cloud") &&
      hasAny("engineer", "developer", "architect")) ||
    has("site", "reliability", "engineer")
  ) {
    return {
      familyId: "platform_cloud_devops_sre",
      source: "strong_title_inference",
    };
  }
  if (
    (hasAny("qa", "quality", "test") && hasAny("engineer", "automation")) ||
    hasAny("sdet")
  ) {
    return {
      familyId: "quality_engineering_testing",
      source: "strong_title_inference",
    };
  }
  return null;
}

function stripControlledTitleModifiers(value: string) {
  const modifiers = new Set([
    "junior",
    "jr",
    "mid",
    "middle",
    "senior",
    "sr",
    "staff",
    "principal",
    "lead",
    "kidemli",
    "uzman",
  ]);
  const tokens = value.split(" ").filter(Boolean);
  while (tokens.length && modifiers.has(tokens[0] ?? "")) tokens.shift();
  while (tokens.length && modifiers.has(tokens[tokens.length - 1] ?? "")) {
    tokens.pop();
  }
  return tokens.join(" ");
}

function resolveSemanticSignals(
  fields: Array<{ origin: string; value: unknown; weight: number }>,
  signals: SemanticSignal[]
): RoleCapabilityFamilyId | null {
  const scores = new Map<RoleCapabilityFamilyId, number>();
  for (const field of fields) {
    const normalized = normalizeRoleIdentity(field.value);
    if (!normalized) continue;
    for (const semanticSignal of signals) {
      const hits = semanticSignal.patterns.filter((pattern) =>
        pattern.test(normalized)
      ).length;
      if (!hits) continue;
      scores.set(
        semanticSignal.familyId,
        (scores.get(semanticSignal.familyId) ?? 0) + hits * field.weight
      );
    }
  }
  return [...scores.entries()].sort((left, right) => {
    if (right[1] !== left[1]) return right[1] - left[1];
    return (
      ROLE_CAPABILITY_FAMILY_IDS.indexOf(left[0]) -
      ROLE_CAPABILITY_FAMILY_IDS.indexOf(right[0])
    );
  })[0]?.[0] ?? null;
}

function decision({
  familyId,
  source,
  value,
  explicitRoleFamily,
  titleInferredFamilyId,
}: {
  familyId: RoleCapabilityFamilyId;
  source: RoleClassificationSource;
  value: string;
  explicitRoleFamily: string | null;
  titleInferredFamilyId: RoleCapabilityFamilyId | null;
}): RoleCapabilityClassification {
  const mismatch =
    source === "explicit_role_family" &&
    titleInferredFamilyId !== null &&
    titleInferredFamilyId !== familyId;
  return {
    version: ROLE_CAPABILITY_TAXONOMY_VERSION,
    primaryFamilyId: familyId,
    source,
    confidence: SOURCE_CONFIDENCE[source],
    evidence: [
      {
        origin: source,
        value,
        weight: SOURCE_WEIGHT[source],
      },
    ],
    explicitRoleFamily,
    titleInferredFamilyId,
    mismatch,
    warnings: mismatch
      ? [
          `Explicit role family remains authoritative; the controlled job-title classification resolves to ${titleInferredFamilyId}.`,
        ]
      : [],
  };
}

function aliasMap(
  aliases: Partial<Record<RoleCapabilityFamilyId, readonly string[]>>
) {
  const result = new Map<string, RoleCapabilityFamilyId>();
  for (const familyId of ROLE_CAPABILITY_FAMILY_IDS) {
    result.set(normalizeRoleIdentity(familyId), familyId);
    for (const alias of aliases[familyId] ?? []) {
      result.set(normalizeRoleIdentity(alias), familyId);
    }
  }
  return result;
}

function signal(
  familyId: RoleCapabilityFamilyId,
  patterns: RegExp[]
): SemanticSignal {
  return { familyId, patterns };
}

function cleanOriginal(value: unknown) {
  return typeof value === "string" && value.normalize("NFKC").trim()
    ? value.normalize("NFKC").trim()
    : null;
}
