import {
  EVALUATION_APPROACH_TASK_CLASSES,
  type EvaluationApproachTaskClass,
} from "@/lib/evaluation-approach-material-contract";

export const ASSESSMENT_WORK_MODE_RESOLVER_VERSION =
  "assessment-work-mode-resolver-v1" as const;

export const ASSESSMENT_WORK_MODE_IDS = [
  "implement",
  "debug",
  "review",
  "design",
  "analyze",
  "diagnose",
  "test",
  "operate_respond",
  "migrate_integrate",
  "plan_prioritize",
  "communicate_explain",
  "research_experiment",
] as const;

export type AssessmentWorkModeId =
  (typeof ASSESSMENT_WORK_MODE_IDS)[number];

export const ASSESSMENT_QUESTION_PHASE_IDS = [
  "diagnosis",
  "analysis",
  "implementation",
  "validation",
  "recommendation",
] as const;

export type AssessmentQuestionPhase =
  (typeof ASSESSMENT_QUESTION_PHASE_IDS)[number];

export type AssessmentWorkModeResolution = {
  primary: AssessmentWorkModeId;
  secondary: AssessmentWorkModeId[];
};

export const ASSESSMENT_WORK_MODE_RESOLUTION_SOURCES = [
  "approved_evaluation_approach",
  "evaluation_task_class",
  "candidate_task",
  "scenario_type",
  "fallback",
] as const;

export type AssessmentWorkModeResolutionSource =
  (typeof ASSESSMENT_WORK_MODE_RESOLUTION_SOURCES)[number];

export type AssessmentWorkModeResolverInput = {
  evaluationApproach?: {
    id?: string | null;
    taskClass?: string | null;
  } | null;
  evaluationTaskClass?: string | null;
  candidateTask?: string | null;
  expectedDeliverables?: readonly (string | null | undefined)[] | null;
  questionPhases?: readonly (string | null | undefined)[] | null;
  scenarioFormat?: string | null;
  scenarioType?: string | null;
  packageTitle?: string | null;
  measuredSkillAreas?: readonly (string | null | undefined)[] | null;
  testedSkills?: readonly (string | null | undefined)[] | null;
  supportingSkills?: readonly (string | null | undefined)[] | null;
};

export const ASSESSMENT_TASK_CLASS_RESOLUTION_SOURCES = [
  "approved_evaluation_approach",
  "selected_scenario_snapshot",
  "shared_work_mode_resolver",
  "legacy_inference",
] as const;

export type AssessmentTaskClassResolutionSource =
  (typeof ASSESSMENT_TASK_CLASS_RESOLUTION_SOURCES)[number];

export type AssessmentTaskClassResolution = {
  taskClass: EvaluationApproachTaskClass;
  source: AssessmentTaskClassResolutionSource;
};

export type AssessmentTaskClassResolverInput =
  AssessmentWorkModeResolverInput & {
    selectedScenarioSnapshot?: unknown;
  };

type ModeDefaults = AssessmentWorkModeResolution;

const APPROACH_DEFAULTS: Readonly<Record<string, ModeDefaults>> = {
  code_review: modeDefaults("review", ["analyze", "diagnose"]),
  debugging_root_cause: modeDefaults("diagnose", ["analyze", "test"]),
  feature_design: modeDefaults("design", ["analyze", "implement"]),
  end_to_end_implementation: modeDefaults("implement", ["design", "test"]),
  sql_data_analysis: modeDefaults("analyze", [
    "review",
    "communicate_explain",
  ]),
  data_quality_pipeline_case: modeDefaults("diagnose", ["analyze", "test"]),
  test_design_automation: modeDefaults("test", ["design", "diagnose"]),
  ai_llm_workflow_evaluation: modeDefaults("review", ["analyze", "test"]),
  system_design_tradeoff: modeDefaults("design", ["analyze", "review"]),
  incident_reliability_analysis: modeDefaults("diagnose", [
    "operate_respond",
    "analyze",
  ]),
  security_threat_assessment: modeDefaults("review", [
    "diagnose",
    "communicate_explain",
  ]),
  integration_implementation_troubleshooting: modeDefaults("diagnose", [
    "migrate_integrate",
    "analyze",
  ]),
  product_technical_case: modeDefaults("design", [
    "analyze",
    "communicate_explain",
  ]),
  live_followup_validation: modeDefaults("review", [
    "test",
    "communicate_explain",
  ]),
};

const TASK_CLASS_DEFAULTS: Readonly<Record<string, ModeDefaults>> = {
  review_critique_validate: modeDefaults("review", ["analyze", "diagnose"]),
  diagnose_investigate: modeDefaults("diagnose", ["analyze", "test"]),
  design_implement: modeDefaults("design", ["implement", "test"]),
  transform_edit: modeDefaults("implement", ["review", "test"]),
};

const PHASE_TO_MODE: Readonly<Record<AssessmentQuestionPhase, AssessmentWorkModeId>> = {
  diagnosis: "diagnose",
  analysis: "analyze",
  implementation: "implement",
  validation: "test",
  recommendation: "communicate_explain",
};

const GENERIC_SECONDARY_DEFAULTS: Readonly<
  Record<AssessmentWorkModeId, readonly AssessmentWorkModeId[]>
> = {
  implement: ["test", "analyze"],
  debug: ["diagnose", "test"],
  review: ["analyze", "diagnose"],
  design: ["analyze", "implement"],
  analyze: ["diagnose", "communicate_explain"],
  diagnose: ["analyze", "test"],
  test: ["analyze", "diagnose"],
  operate_respond: ["diagnose", "communicate_explain"],
  migrate_integrate: ["diagnose", "communicate_explain"],
  plan_prioritize: ["analyze", "communicate_explain"],
  communicate_explain: ["analyze", "review"],
  research_experiment: ["analyze", "test"],
};

const STABLE_MODE_ORDER: readonly AssessmentWorkModeId[] = [
  "review",
  "diagnose",
  "debug",
  "design",
  "implement",
  "test",
  "analyze",
  "operate_respond",
  "migrate_integrate",
  "plan_prioritize",
  "research_experiment",
  "communicate_explain",
];

const MODE_PATTERNS: Readonly<Record<AssessmentWorkModeId, readonly RegExp[]>> = {
  implement: [
    /\bimplement(?:ation)?\b/,
    /\bdevelop(?:ment|er|ing)?\b/,
    /\bbuild(?:ing)?\b/,
    /\b(?:source )?code\b/,
    /\bcoding\b/,
    /\bapi\b/,
    /\bui\b/,
    /\bfeature\b/,
    /\brefactor\b/,
    /\bpatch\b/,
    /\bfix\b/,
    /\b(?:uygula|uygulama|gelistir|kodla|olustur)\w*\b/,
  ],
  debug: [/\bdebug(?:ging)?\b/],
  review: [
    /\bcode review\b/,
    /\breview(?:ing)?\b/,
    /\bcritique\b/,
    /\b(?:compare|comparison)\b/,
    /\baudit\b/,
    /\binspect(?:ion)?\b/,
    /\bevaluat(?:e|ion)\b/,
    /\bassess(?:ment)?\b/,
    /\b(?:degerlendir|incele|gozden gecir|elestir|karsilastir|siniflandir)\w*\b/,
  ],
  design: [
    /\bdesign(?:ing)?\b/,
    /\barchitect(?:ure|ural)?\b/,
    /\bpropos(?:e|al)\b/,
    /\btrade[ -]?off\b/,
    /\b(?:tasarla|tasarim|mimari|oner)\w*\b/,
  ],
  analyze: [
    /\banaly(?:ze|sis|tics)\b/,
    /\bsql\b/,
    /\bdata\b/,
    /\bmetric\w*\b/,
    /\bdashboard\b/,
    /\breport(?:ing)?\b/,
    /\b(?:explain|prioritize)\w*\b/,
    /\b(?:kanitlari iliskilendir|analiz|acikla|oncelik|veri|metrik|rapor)\w*\b/,
  ],
  diagnose: [
    /\bdebug(?:ging)?\b/,
    /\bdiagnos(?:e|is|tic)\b/,
    /\broot cause\b/,
    /\binvestigat(?:e|ion)\b/,
    /\btroubleshoot(?:ing)?\b/,
    /\bincident\b/,
    /\blog(?:s|ging)?\b/,
    /\b(?:hata|kok neden|teshis|arastir)\w*\b/,
  ],
  test: [
    /\btest(?:ing|s)?\b/,
    /\bvalidat(?:e|ion)\b/,
    /\bverif(?:y|ication)\b/,
    /\bqa\b/,
    /\bcoverage\b/,
    /\bregression\b/,
    /\bedge[ -]?case\b/,
    /\b(?:dogrula|test et)\w*\b/,
  ],
  operate_respond: [
    /\boperat(?:e|ion|ional)\b/,
    /\bincident response\b/,
    /\brunbook\b/,
    /\bon[ -]?call\b/,
    /\bmonitor(?:ing)?\b/,
    /\bdeploy(?:ment)?\b/,
    /\brollback\b/,
    /\b(?:operasyon|mudahale)\w*\b/,
  ],
  migrate_integrate: [
    /\bmigrat(?:e|ion)\b/,
    /\bintegrat(?:e|ion)\b/,
    /\bonboard(?:ing)?\b/,
    /\b(?:entegrasyon|entegre|tasima)\w*\b/,
  ],
  plan_prioritize: [
    /\bprioriti(?:ze|zation)\b/,
    /\broadmap\b/,
    /\bplanning\b/,
    /\bplan\b/,
    /\bbacklog\b/,
    /\b(?:oncelik|planla)\w*\b/,
  ],
  communicate_explain: [
    /\bcommunicat(?:e|ion)\b/,
    /\bexplain|explanation\b/,
    /\bpresent(?:ation)?\b/,
    /\bdocument(?:ation)?\b/,
    /\bsummary\b/,
    /\brecommendation\b/,
    /\b(?:acikla|raporla|iletisim|oneri)\w*\b/,
  ],
  research_experiment: [
    /\bresearch\b/,
    /\bexperiment(?:ation)?\b/,
    /\bprototype\b/,
    /\bbenchmark\b/,
    /\bhypothesis\b/,
    /\bexplor(?:e|ation)\b/,
    /\b(?:arastirma|deney)\w*\b/,
  ],
};

const CANDIDATE_TASK_WEIGHT = 8;
const DELIVERABLE_WEIGHT = 4;
const SECONDARY_LIMIT = 2;

/**
 * Resolves assessment work modes without reading environment, database, time,
 * locale, or model state. Canonical evaluation semantics are authoritative;
 * generated and presentation text are progressively weaker fallbacks.
 */
export function resolveAssessmentWorkModes(
  input: AssessmentWorkModeResolverInput
): AssessmentWorkModeResolution {
  const approachDefaults = defaultsFor(
    APPROACH_DEFAULTS,
    input.evaluationApproach?.id
  );
  const taskClassDefaults = defaultsFor(
    TASK_CLASS_DEFAULTS,
    input.evaluationTaskClass ?? input.evaluationApproach?.taskClass
  );
  const authoritativeDefaults = approachDefaults ?? taskClassDefaults;

  const candidateScores = emptyScores();
  addTextScores(candidateScores, input.candidateTask, CANDIDATE_TASK_WEIGHT);
  for (const deliverable of input.expectedDeliverables ?? []) {
    addTextScores(candidateScores, deliverable, DELIVERABLE_WEIGHT);
  }

  const phaseScores = emptyScores();
  const phaseModes: AssessmentWorkModeId[] = [];
  for (const phase of input.questionPhases ?? []) {
    const mode = modeForPhase(phase);
    if (!mode) continue;
    phaseScores[mode] += 1;
    phaseModes.push(mode);
  }

  const scenarioScores = emptyScores();
  addTextScores(scenarioScores, input.scenarioFormat, 1);
  addTextScores(scenarioScores, input.scenarioType, 1);
  addTextScores(scenarioScores, input.packageTitle, 1);

  const skillScores = emptyScores();
  for (const skill of [
    ...(input.measuredSkillAreas ?? []),
    ...(input.testedSkills ?? []),
    ...(input.supportingSkills ?? []),
  ]) {
    addTextScores(skillScores, skill, 1);
  }

  const primary =
    authoritativeDefaults?.primary ??
    highestModeByPrecedence(
      candidateScores,
      phaseScores,
      scenarioScores,
      skillScores
    ) ??
    "analyze";

  const rankedEvidenceModes = rankModes(
    candidateScores,
    phaseScores,
    scenarioScores,
    skillScores
  );
  const secondary = uniqueModes([
    ...(authoritativeDefaults?.secondary ?? []),
    ...rankedEvidenceModes,
    ...phaseModes,
    ...GENERIC_SECONDARY_DEFAULTS[primary],
  ])
    .filter((mode) => mode !== primary)
    .slice(0, SECONDARY_LIMIT);

  return { primary, secondary };
}

export function resolveAssessmentWorkModeResolutionSource(
  input: AssessmentWorkModeResolverInput
): AssessmentWorkModeResolutionSource {
  if (defaultsFor(APPROACH_DEFAULTS, input.evaluationApproach?.id)) {
    return "approved_evaluation_approach";
  }
  if (
    defaultsFor(
      TASK_CLASS_DEFAULTS,
      input.evaluationTaskClass ?? input.evaluationApproach?.taskClass
    )
  ) {
    return "evaluation_task_class";
  }

  const candidateScores = emptyScores();
  addTextScores(candidateScores, input.candidateTask, CANDIDATE_TASK_WEIGHT);
  for (const deliverable of input.expectedDeliverables ?? []) {
    addTextScores(candidateScores, deliverable, DELIVERABLE_WEIGHT);
  }
  if (rankModes(candidateScores).length > 0) return "candidate_task";

  if ((input.questionPhases ?? []).some((phase) => modeForPhase(phase))) {
    return "candidate_task";
  }

  const scenarioScores = emptyScores();
  addTextScores(scenarioScores, input.scenarioFormat, 1);
  addTextScores(scenarioScores, input.scenarioType, 1);
  addTextScores(scenarioScores, input.packageTitle, 1);
  if (rankModes(scenarioScores).length > 0) return "scenario_type";

  return "fallback";
}

/**
 * Resolves the canonical evaluation task class without introducing a second
 * free-form classifier. Approved/snapshotted typed values win; otherwise the
 * shared work-mode resolver supplies the controlled semantic fallback.
 */
export function resolveAssessmentTaskClass(
  input: AssessmentTaskClassResolverInput
): AssessmentTaskClassResolution {
  const approved = canonicalTaskClass(input.evaluationApproach?.taskClass);
  if (approved) {
    return {
      taskClass: approved,
      source: "approved_evaluation_approach",
    };
  }

  const snapshotted = taskClassFromSelectedScenarioSnapshot(
    input.selectedScenarioSnapshot
  );
  if (snapshotted) {
    return {
      taskClass: snapshotted,
      source: "selected_scenario_snapshot",
    };
  }

  const workModeSource = resolveAssessmentWorkModeResolutionSource(input);
  if (workModeSource !== "fallback") {
    return {
      taskClass: taskClassForWorkMode(
        resolveAssessmentWorkModes(input).primary
      ),
      source: "shared_work_mode_resolver",
    };
  }

  return {
    taskClass: legacyTaskClassInference(input),
    source: "legacy_inference",
  };
}

function canonicalTaskClass(
  value: unknown
): EvaluationApproachTaskClass | null {
  return typeof value === "string" &&
    (EVALUATION_APPROACH_TASK_CLASSES as readonly string[]).includes(value)
    ? (value as EvaluationApproachTaskClass)
    : null;
}

function taskClassFromSelectedScenarioSnapshot(
  value: unknown
): EvaluationApproachTaskClass | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const snapshot = value as Record<string, unknown>;
  const direct = canonicalTaskClass(
    snapshot.evaluationTaskClass ?? snapshot.taskClass
  );
  if (direct) return direct;
  const approach = snapshot.evaluationApproach;
  if (!approach || typeof approach !== "object" || Array.isArray(approach)) {
    return null;
  }
  return canonicalTaskClass(
    (approach as Record<string, unknown>).taskClass
  );
}

function taskClassForWorkMode(
  mode: AssessmentWorkModeId
): EvaluationApproachTaskClass {
  if (mode === "review" || mode === "test") {
    return "review_critique_validate";
  }
  if (
    mode === "diagnose" ||
    mode === "debug" ||
    mode === "analyze" ||
    mode === "operate_respond" ||
    mode === "research_experiment"
  ) {
    return "diagnose_investigate";
  }
  if (mode === "communicate_explain") return "transform_edit";
  return "design_implement";
}

function legacyTaskClassInference(
  input: AssessmentTaskClassResolverInput
): EvaluationApproachTaskClass {
  const text = normalizeSignalText(
    [
      input.candidateTask,
      ...(input.expectedDeliverables ?? []),
      input.scenarioFormat,
      input.scenarioType,
      input.packageTitle,
    ]
      .filter((value): value is string => typeof value === "string")
      .join(" ")
  );
  if (/\b(rewrite|edit|transform|revise|yeniden yaz|duzenle|donustur)\w*\b/.test(text)) {
    return "transform_edit";
  }
  return "design_implement";
}

function modeDefaults(
  primary: AssessmentWorkModeId,
  secondary: AssessmentWorkModeId[]
): ModeDefaults {
  return { primary, secondary };
}

function defaultsFor(
  registry: Readonly<Record<string, ModeDefaults>>,
  value: string | null | undefined
) {
  const key = normalizeIdentifier(value);
  return key ? registry[key] : undefined;
}

function normalizeIdentifier(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function modeForPhase(value: unknown): AssessmentWorkModeId | null {
  const phase = normalizeIdentifier(value) as AssessmentQuestionPhase;
  return PHASE_TO_MODE[phase] ?? null;
}

type ModeScores = Record<AssessmentWorkModeId, number>;

function emptyScores(): ModeScores {
  return Object.fromEntries(
    ASSESSMENT_WORK_MODE_IDS.map((mode) => [mode, 0])
  ) as ModeScores;
}

function addTextScores(
  scores: ModeScores,
  value: unknown,
  weight: number
) {
  const text = normalizeSignalText(value);
  if (!text) return;
  for (const mode of ASSESSMENT_WORK_MODE_IDS) {
    if (MODE_PATTERNS[mode].some((pattern) => pattern.test(text))) {
      scores[mode] += weight;
    }
  }
}

function normalizeSignalText(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function highestModeByPrecedence(...scoreSets: ModeScores[]) {
  let candidates = [...STABLE_MODE_ORDER];
  for (const scores of scoreSets) {
    const highestScore = Math.max(...candidates.map((mode) => scores[mode]));
    if (highestScore <= 0) continue;
    candidates = candidates.filter((mode) => scores[mode] === highestScore);
    if (candidates.length === 1) return candidates[0];
  }
  return candidates.length < STABLE_MODE_ORDER.length
    ? candidates[0]
    : undefined;
}

function rankModes(...scoreSets: ModeScores[]): AssessmentWorkModeId[] {
  return [...STABLE_MODE_ORDER]
    .filter((mode) => scoreSets.some((scores) => scores[mode] > 0))
    .sort((left, right) => {
      for (const scores of scoreSets) {
        const difference = scores[right] - scores[left];
        if (difference !== 0) return difference;
      }
      return STABLE_MODE_ORDER.indexOf(left) - STABLE_MODE_ORDER.indexOf(right);
    });
}

function uniqueModes(values: readonly AssessmentWorkModeId[]) {
  const seen = new Set<AssessmentWorkModeId>();
  const result: AssessmentWorkModeId[] = [];
  for (const value of values) {
    if (seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}
