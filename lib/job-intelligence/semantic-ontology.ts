export type SemanticMatchMethod =
  | "exact"
  | "alias"
  | "compatible_family_and_specialization"
  | "none";

export type SemanticClassification =
  | "strict_pass"
  | "accepted_equivalent"
  | "true_model_error"
  | "ambiguous"
  | "evaluator_gap";

export type SemanticEvaluationResult = {
  semanticStrictPass: boolean;
  semanticAcceptedPass: boolean;
  role: {
    strictMatch: boolean;
    acceptedMatch: boolean;
    canonicalExpected: string[];
    canonicalActual: string[];
    matchedBy: SemanticMatchMethod;
  };
  seniority: {
    strictMatch: boolean;
    acceptedMatch: boolean;
    reason: string;
  };
  focus: {
    strictMatch: boolean;
    acceptedMatch: boolean;
    requiredConceptGroups: string[][];
    matchedConcepts: string[];
    missingConceptGroups: string[][];
  };
  criticalViolations: string[];
  classification: SemanticClassification;
};

export type SemanticExpectation = {
  roleFamilies?: string[];
  roleLabels?: string[];
  acceptableSeniorityBands?: string[];
  mustIncludeFocus?: string[];
  mustAvoidPrimaryRoles?: string[];
  mustAvoidFocus?: string[];
};

export type SemanticActual = {
  primaryRole?: string;
  roleFamily?: string;
  specialization?: string | null;
  seniority?: string;
  seniorityAlternatives?: string[];
  seniorityEvidenceCount?: number;
  coreSkills?: string[];
  focusAreas?: string[];
  avoidAreas?: string[];
};

type CanonicalRole = {
  family: string;
  specialization?: string;
};

const FAMILY_ALIASES: Array<{ canonical: string; patterns: RegExp[] }> = [
  { canonical: "backend", patterns: [/\bback\s*end\b/i, /\bbackend\b/i] },
  { canonical: "frontend", patterns: [/\bfront\s*end\b/i, /\bfrontend\b/i] },
  { canonical: "full_stack", patterns: [/\bfull[-\s]?stack\b/i, /\bfullstack\b/i] },
  { canonical: "ai_engineering", patterns: [/\bai engineering\b/i, /\bai engineer\b/i, /\bai_engineering\b/i, /\bml engineer/i] },
  { canonical: "data", patterns: [/\bdata\b/i, /\banalytics?\b/i, /\banalyst\b/i] },
  { canonical: "devops_sre", patterns: [/\bdevops\b/i, /\bsre\b/i, /\bplatform\b/i] },
  { canonical: "database_administration", patterns: [/\bdatabase administration\b/i, /\bdba\b/i] },
  { canonical: "qa_test", patterns: [/\bqa\b/i, /\btest automation\b/i] },
  { canonical: "product", patterns: [/\bproduct\b/i] },
  { canonical: "software_engineering", patterns: [/\bsoftware engineering\b/i, /\bsoftware engineer/i] },
  { canonical: "other", patterns: [/\bother\b/i] },
];

const ROLE_SPECIALIZATION_ALIASES: Array<{ specialization: string; family: string; patterns: RegExp[] }> = [
  {
    specialization: "java_backend",
    family: "backend",
    patterns: [/\bjava\b(?!script).*\bbackend\b/i, /\bbackend\b.*\bjava\b(?!script)/i, /\bspring boot\b/i],
  },
  {
    specialization: "javascript_full_stack",
    family: "full_stack",
    patterns: [/\bjavascript\b.*\bfull[-\s]?stack\b/i, /\bfull[-\s]?stack\b.*\bjavascript\b/i, /\breact\b.*\bnode\b/i],
  },
  {
    specialization: "ai_code_evaluation",
    family: "software_engineering",
    patterns: [
      /\bai[-\s]?generated code\b/i,
      /\bcode evaluation\b/i,
      /\bcode review\b.*\btechnical feedback\b/i,
      /\bai training\b.*\bcode evaluation\b/i,
    ],
  },
  {
    specialization: "database_administration",
    family: "database_administration",
    patterns: [/\bdatabase administrator\b/i, /\bpostgresql dba\b/i, /\bdba\b/i],
  },
  {
    specialization: "devops_sre",
    family: "devops_sre",
    patterns: [/\bdevops\b/i, /\bsre\b/i, /\bincident response\b.*\bobservability\b/i],
  },
  {
    specialization: "data_analysis",
    family: "data",
    patterns: [/\bdata analyst\b/i, /\bdashboarding\b/i, /\breporting\b/i],
  },
];

const FOCUS_CONCEPTS: Array<{ concept: string; patterns: RegExp[] }> = [
  { concept: "frontend_ui", patterns: [/\breact\b/i, /\bnext\.?js\b/i, /\bui\b/i, /\bcomponent/i, /\bfrontend\b/i, /\bresponsive\b/i] },
  { concept: "frontend_state", patterns: [/\bstate\b/i, /\bcomponent state\b/i] },
  { concept: "backend_service", patterns: [/\bbackend\b/i, /\bnode\.?js\b/i, /\bnest\.?js\b/i, /\bspring boot\b/i, /\bservice\b/i] },
  { concept: "api_design", patterns: [/\brest(?:ful)?\b/i, /\bapi\b/i, /\bendpoint\b/i] },
  { concept: "api_integration", patterns: [/\bintegration\b/i, /\bthird[-\s]?party\b/i, /\bapi integration\b/i] },
  { concept: "relational_data_access", patterns: [/\bmssql\b/i, /\bsql server\b/i, /\bsql\b/i, /\bjpa\b/i, /\bdata access\b/i, /\brelational\b/i] },
  { concept: "database_querying", patterns: [/\bquery\b/i, /\bdatabase\b/i] },
  { concept: "full_stack_delivery", patterns: [/\bfull[-\s]?stack\b/i, /\bend[-\s]?to[-\s]?end\b/i, /\bfrontend and backend\b/i] },
  { concept: "ai_feature_integration", patterns: [/\bai[-\s]?powered\b/i, /\bllm\b/i, /\brag\b/i, /\bembedding/i, /\bvector db\b/i, /\bai feature\b/i] },
  { concept: "code_evaluation", patterns: [/\bcode evaluation\b/i, /\bevaluate\b.*\bcode\b/i, /\bai[-\s]?generated code\b/i] },
  { concept: "code_review", patterns: [/\bcode review\b/i, /\breview\b.*\bcode\b/i] },
  { concept: "debugging", patterns: [/\bdebug/i, /\bfailure mode/i] },
  { concept: "edge_case_reasoning", patterns: [/\bedge[-\s]?case\b/i, /\bfailure mode/i] },
  { concept: "test_reasoning", patterns: [/\btest(?:ing)?\b/i, /\bvalidation\b/i, /\btestability\b/i] },
  { concept: "technical_feedback", patterns: [/\btechnical feedback\b/i, /\bfeedback writing\b/i, /\bfeedback\b/i] },
  { concept: "incident_response", patterns: [/\bincident\b/i, /\bon[-\s]?call\b/i, /\bescalation\b/i] },
  { concept: "observability", patterns: [/\bobservability\b/i, /\bmonitoring\b/i, /\bgrafana\b/i, /\blogs?\b/i] },
  { concept: "deployment_reliability", patterns: [/\bdeployment\b/i, /\bci\/?cd\b/i, /\brollback\b/i, /\breliability\b/i] },
  { concept: "backup_recovery", patterns: [/\bbackup\b/i, /\brecovery\b/i, /\breplication\b/i] },
  { concept: "data_analysis", patterns: [/\banalysis\b/i, /\banalyst\b/i, /\bdashboarding\b/i, /\breporting\b/i, /\bbi\b/i] },
];

export function evaluateSemanticEquivalence(
  expectation: SemanticExpectation,
  actual: SemanticActual,
  strictChecks: { roleFamily: boolean; roleLabel: boolean; seniority: boolean; focus: boolean; forbiddenRoles: boolean; forbiddenFocus: boolean }
): SemanticEvaluationResult {
  const expectedRoles = canonicalizeExpectedRoles(expectation);
  const actualRole = canonicalizeActualRole(actual);
  const role = evaluateRole(expectedRoles, actualRole, strictChecks);
  const seniority = evaluateSeniority(expectation, actual, strictChecks.seniority);
  const focus = evaluateFocus(expectation.mustIncludeFocus ?? [], actual, strictChecks.focus);
  const criticalViolations = [
    ...(strictChecks.forbiddenRoles ? [] : ["forbidden_primary_role"]),
    ...(strictChecks.forbiddenFocus ? [] : ["forbidden_focus"]),
    ...detectFalseEquivalenceGuards(expectedRoles, actualRole),
  ];
  const semanticStrictPass =
    strictChecks.roleFamily &&
    strictChecks.roleLabel &&
    strictChecks.seniority &&
    strictChecks.focus &&
    strictChecks.forbiddenRoles &&
    strictChecks.forbiddenFocus;
  const semanticAcceptedPass =
    role.acceptedMatch &&
    seniority.acceptedMatch &&
    focus.acceptedMatch &&
    criticalViolations.length === 0;

  return {
    semanticStrictPass,
    semanticAcceptedPass,
    role,
    seniority,
    focus,
    criticalViolations,
    classification: classifySemanticResult({
      semanticStrictPass,
      semanticAcceptedPass,
      criticalViolations,
      role,
      seniority,
      focus,
    }),
  };
}

export function canonicalizeActualRole(actual: SemanticActual): CanonicalRole {
  const text = `${actual.primaryRole ?? ""} ${actual.roleFamily ?? ""} ${actual.specialization ?? ""}`;
  const specialization = detectSpecialization(text);
  return {
    family: canonicalFamily(actual.roleFamily ?? "") || specialization?.family || canonicalFamily(actual.primaryRole ?? "") || "unknown",
    specialization: specialization?.specialization,
  };
}

function canonicalizeExpectedRoles(expectation: SemanticExpectation): CanonicalRole[] {
  const roles = [
    ...(expectation.roleLabels ?? []).map((label) => canonicalizeRoleText(label)),
    ...(expectation.roleFamilies ?? []).map((family) => canonicalizeRoleText(family)),
  ].filter((role) => role.family !== "unknown" || role.specialization);
  return dedupeRoles(roles.length ? roles : [{ family: "unknown" }]);
}

function canonicalizeRoleText(value: string): CanonicalRole {
  const specialization = detectSpecialization(value);
  return {
    family: specialization?.family ?? (canonicalFamily(value) || "unknown"),
    specialization: specialization?.specialization,
  };
}

function evaluateRole(
  expectedRoles: CanonicalRole[],
  actualRole: CanonicalRole,
  strictChecks: { roleFamily: boolean; roleLabel: boolean }
): SemanticEvaluationResult["role"] {
  const strictMatch = strictChecks.roleFamily && strictChecks.roleLabel;
  const guardedFalseEquivalence = detectFalseEquivalenceGuards(expectedRoles, actualRole).length > 0;
  const exact = expectedRoles.some(
    (expected) =>
      expected.family === actualRole.family &&
      (!expected.specialization || expected.specialization === actualRole.specialization)
  );
  const compatible = !guardedFalseEquivalence && expectedRoles.some((expected) => rolesAreCompatible(expected, actualRole));
  const acceptedMatch = !guardedFalseEquivalence && (strictMatch || exact || compatible);
  return {
    strictMatch,
    acceptedMatch,
    canonicalExpected: expectedRoles.map(formatRole),
    canonicalActual: [formatRole(actualRole)],
    matchedBy: strictMatch ? "exact" : exact ? "alias" : compatible ? "compatible_family_and_specialization" : "none",
  };
}

function evaluateSeniority(
  expectation: SemanticExpectation,
  actual: SemanticActual,
  strictMatch: boolean
): SemanticEvaluationResult["seniority"] {
  const expectedBands = expectation.acceptableSeniorityBands ?? [];
  if (!expectedBands.length) {
    return { strictMatch: true, acceptedMatch: true, reason: "No explicit seniority expectation." };
  }
  if (strictMatch) {
    return { strictMatch: true, acceptedMatch: true, reason: "Suggested band matched expected seniority." };
  }
  const alternatives = actual.seniorityAlternatives ?? [];
  const hasAcceptedAlternative = alternatives.some((band) => expectedBands.includes(band));
  const evidenceCount = actual.seniorityEvidenceCount ?? 0;
  if (actual.seniority === "unknown" && hasAcceptedAlternative && evidenceCount > 0) {
    return {
      strictMatch: false,
      acceptedMatch: true,
      reason: "Unknown seniority retained with evidence and acceptable alternatives.",
    };
  }
  return {
    strictMatch: false,
    acceptedMatch: false,
    reason: "Seniority did not match and no evidence-backed acceptable alternative was present.",
  };
}

function evaluateFocus(
  expectedFocus: string[],
  actual: SemanticActual,
  strictMatch: boolean
): SemanticEvaluationResult["focus"] {
  const requiredConceptGroups = expectedFocus.flatMap(focusRequirementGroups);
  const actualConcepts = detectFocusConcepts([
    ...(actual.focusAreas ?? []),
    ...(actual.coreSkills ?? []),
    actual.primaryRole ?? "",
    actual.roleFamily ?? "",
  ]);
  const missingConceptGroups = requiredConceptGroups.filter(
    (group) => !group.some((concept) => actualConcepts.includes(concept))
  );
  return {
    strictMatch,
    acceptedMatch: strictMatch || missingConceptGroups.length === 0,
    requiredConceptGroups,
    matchedConcepts: actualConcepts,
    missingConceptGroups,
  };
}

function focusRequirementGroups(value: string): string[][] {
  const normalized = normalize(value);
  if (/full stack|fullstack/.test(normalized)) {
    return [
      ["frontend_ui", "frontend_state"],
      ["backend_service", "api_design"],
      ["relational_data_access", "api_integration", "database_querying", "full_stack_delivery"],
    ];
  }
  if (/code review|code evaluation|ai code/.test(normalized)) {
    return [
      ["code_evaluation", "code_review"],
      ["debugging", "edge_case_reasoning"],
      ["technical_feedback", "test_reasoning"],
    ];
  }
  if (/rest|api/.test(normalized)) return [["api_design", "api_integration"]];
  if (/front end|frontend|ui/.test(normalized)) return [["frontend_ui", "frontend_state"]];
  if (/back end|backend/.test(normalized)) return [["backend_service", "api_design"]];
  if (/ai/.test(normalized)) return [["ai_feature_integration", "code_evaluation"]];
  if (/analysis|analytics|data/.test(normalized)) return [["data_analysis"]];
  if (/backup|recovery|replication/.test(normalized)) return [["backup_recovery"]];
  if (/deployment|deploy/.test(normalized)) return [["deployment_reliability"]];
  return [[normalized.replace(/\s+/g, "_")]];
}

function detectFalseEquivalenceGuards(expectedRoles: CanonicalRole[], actualRole: CanonicalRole) {
  const expectedFamilies = expectedRoles.map((role) => role.family);
  const violations = [];
  if (expectedFamilies.includes("backend") && actualRole.family === "full_stack") {
    violations.push("backend_expected_but_full_stack_primary");
  }
  if (expectedFamilies.includes("data") && actualRole.family === "database_administration") {
    violations.push("data_expected_but_dba_primary");
  }
  if (expectedFamilies.includes("ai_engineering") && actualRole.family === "frontend") {
    violations.push("ai_expected_but_frontend_primary");
  }
  return violations;
}

function classifySemanticResult(input: {
  semanticStrictPass: boolean;
  semanticAcceptedPass: boolean;
  criticalViolations: string[];
  role: SemanticEvaluationResult["role"];
  seniority: SemanticEvaluationResult["seniority"];
  focus: SemanticEvaluationResult["focus"];
}): SemanticClassification {
  if (input.semanticStrictPass) return "strict_pass";
  if (input.criticalViolations.length) return "true_model_error";
  if (
    input.semanticAcceptedPass &&
    input.role.strictMatch &&
    input.seniority.strictMatch &&
    !input.focus.strictMatch &&
    input.focus.acceptedMatch
  ) {
    return "evaluator_gap";
  }
  if (input.semanticAcceptedPass) return "accepted_equivalent";
  if (!input.role.strictMatch && input.role.acceptedMatch) return "accepted_equivalent";
  if (!input.role.acceptedMatch) return "true_model_error";
  return "ambiguous";
}

function rolesAreCompatible(expected: CanonicalRole, actual: CanonicalRole) {
  if (expected.specialization && expected.specialization === actual.specialization) {
    if (expected.specialization === "ai_code_evaluation") {
      return ["software_engineering", "ai_engineering", "other"].includes(actual.family);
    }
    return true;
  }
  if (expected.family === actual.family) return true;
  if (
    expected.family === "other" &&
    actual.specialization === "ai_code_evaluation" &&
    ["software_engineering", "ai_engineering", "other"].includes(actual.family)
  ) {
    return true;
  }
  if (expected.specialization === "ai_code_evaluation" && ["software_engineering", "ai_engineering"].includes(actual.family)) return true;
  return false;
}

function detectFocusConcepts(values: string[]) {
  const concepts = new Set<string>();
  const text = values.join(" \n ");
  for (const entry of FOCUS_CONCEPTS) {
    if (entry.patterns.some((pattern) => pattern.test(text))) concepts.add(entry.concept);
  }
  return Array.from(concepts).sort();
}

function detectSpecialization(value: string) {
  for (const entry of ROLE_SPECIALIZATION_ALIASES) {
    if (entry.patterns.some((pattern) => pattern.test(value))) {
      return { specialization: entry.specialization, family: entry.family };
    }
  }
  return null;
}

function canonicalFamily(value: string) {
  const normalized = normalize(value);
  for (const entry of FAMILY_ALIASES) {
    if (entry.patterns.some((pattern) => pattern.test(normalized))) return entry.canonical;
  }
  return "";
}

function formatRole(role: CanonicalRole) {
  return role.specialization ? `${role.family}:${role.specialization}` : role.family;
}

function dedupeRoles(roles: CanonicalRole[]) {
  const seen = new Set<string>();
  return roles.filter((role) => {
    const key = formatRole(role);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[_/]+/g, " ")
    .replace(/[^a-z0-9çğıöşü+#.]+/gi, " ")
    .trim();
}
