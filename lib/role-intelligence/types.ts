export type TaxonomyProviderName = "neda" | "esco" | "onet";

export type RoleIntelligenceMode = "off" | "shadow" | "assist";

export type TaxonomyDatasetMetadata = {
  provider: TaxonomyProviderName;
  version: string;
  importedAt: string;
  sourceChecksum?: string;
  sourceFileNames: string[];
  languageCodes: string[];
  licenseName?: string;
  attributionText?: string;
  active: boolean;
};

export type TaxonomyConceptType =
  | "occupation"
  | "skill"
  | "knowledge"
  | "task"
  | "work_activity"
  | "technology";

export type TaxonomyLabelType =
  | "preferred"
  | "alternative"
  | "hidden"
  | "reported_title"
  | "neda_alias";

export type TaxonomyRelationType =
  | "occupation_requires_skill"
  | "occupation_optional_skill"
  | "occupation_has_task"
  | "occupation_has_activity"
  | "occupation_uses_technology"
  | "broader"
  | "narrower"
  | "related"
  | "crosswalk";

export type OccupationSearchInput = {
  query: string;
  locale?: string;
  limit?: number;
};

export type SkillSearchInput = OccupationSearchInput & {
  conceptTypes?: TaxonomyConceptType[];
};

export type OccupationCandidate = {
  provider: TaxonomyProviderName;
  externalId: string;
  conceptId?: string;
  preferredLabel: string;
  description?: string;
  locale: string;
  score: number;
  matchedLabel?: string;
  metadata?: Record<string, unknown>;
};

export type SkillCandidate = OccupationCandidate & {
  conceptType: TaxonomyConceptType;
};

export type OccupationBenchmark = {
  provider: TaxonomyProviderName;
  externalOccupationId: string;
  title: string;
  tasks: string[];
  skills: string[];
  knowledge: string[];
  workActivities: string[];
  technologySkills: string[];
  jobZone?: string;
  metadata?: Record<string, unknown>;
};

export type RoleTaxonomyProvider = {
  provider: TaxonomyProviderName;
  searchOccupations(query: OccupationSearchInput): Promise<OccupationCandidate[]>;
  searchSkills(query: SkillSearchInput): Promise<SkillCandidate[]>;
  getOccupationBenchmark(
    externalOccupationId: string
  ): Promise<OccupationBenchmark | null>;
  getDatasetMetadata(): Promise<TaxonomyDatasetMetadata | null>;
};

export type EvidenceItem = {
  origin:
    | "job_title"
    | "job_responsibility"
    | "job_required_skill"
    | "job_preferred_skill"
    | "company_profile"
    | "neda_taxonomy"
    | "esco_benchmark"
    | "onet_benchmark";
  value: string;
  weight: number;
  quote?: string;
  conceptId?: string;
};

export type RoleCandidateMatch = {
  internalRoleFamily: string;
  internalSpecialization?: string;
  displayTitle: string;
  confidence: number;
  status: "matched" | "ambiguous" | "conflicting" | "insufficient_evidence";
  evidence: EvidenceItem[];
  escoOccupationIds: string[];
  onetOccupationCodes: string[];
  scoreBreakdown: {
    title: number;
    responsibilities: number;
    requiredSkills: number;
    preferredSkills: number;
    benchmarkAgreement: number;
    negativeEvidence: number;
  };
};

export type RoleSkillAssessment = {
  id: string;
  sourceText: string;
  displayLabel: string;
  normalizedKey: string;
  sourceSection:
    | "title"
    | "company_description"
    | "role_summary"
    | "responsibilities"
    | "required"
    | "preferred"
    | "culture"
    | "unknown";
  evidenceStatus: "explicit" | "inferred" | "benchmark_only" | "conflicting";
  requirementType:
    | "required"
    | "preferred"
    | "alternative"
    | "at_least_one"
    | "awareness"
    | "willingness"
    | "mentioned";
  roleRelevance:
    | "core"
    | "supporting"
    | "preferred"
    | "not_assessment_critical";
  confidence: number;
  groupId?: string;
  alternatives?: string[];
  escoSkillIds: string[];
  onetElementIds: string[];
  shouldDriveScenario: boolean;
  canBeFollowUp: boolean;
  requiresCompanyApproval: boolean;
  sourceSpans: Array<{
    quote: string;
    section: string;
  }>;
};

export type SeniorityAssessment = {
  suggestedBand:
    | "intern"
    | "junior"
    | "junior_plus"
    | "mid"
    | "mid_plus"
    | "senior"
    | "lead"
    | "unknown";
  confidence: number;
  alternatives: Array<{ band: string; confidence: number }>;
  evidence: Array<{
    type:
      | "title_marker"
      | "years_experience"
      | "ownership"
      | "architecture"
      | "mentoring"
      | "leadership"
      | "autonomy"
      | "stakeholder_scope"
      | "production_responsibility"
      | "learning_language";
    value: string;
    quote?: string;
  }>;
  requiresCompanyApproval: boolean;
};

export type ScenarioGuidance = {
  canonicalRole: string;
  approvedCoreSkills: string[];
  supportingSkills: string[];
  preferredSkills: string[];
  focusAreas: string[];
  avoidAreas: string[];
  recommendedScenarioTypes: Array<{
    type: string;
    reason: string;
    targetSkills: string[];
  }>;
  artifactSuggestions: string[];
  complexity: {
    suggested: "short" | "medium" | "long";
    confidence: number;
    rationale: string;
  };
  clarificationRequired: boolean;
  readiness: "READY" | "DRAFT_ALLOWED" | "BLOCKED";
};

export type RoleBenchmarkResult = {
  alignedWithJobPost: string[];
  jobPostSpecificOrSupporting: string[];
  benchmarkSuggestions: string[];
};

export type RoleIntelligenceWarning = {
  code: string;
  severity: "info" | "warning" | "blocking";
  message: string;
};

export type ClarificationQuestion = {
  id: string;
  topic: string;
  question: string;
  options?: string[];
  required: boolean;
};

export type RoleIntelligenceSnapshot = {
  version: string;
  generatedAt: string;
  taxonomyVersions: {
    neda: string;
    esco?: string;
    onet?: string;
  };
  roleCandidates: RoleCandidateMatch[];
  selectedRole?: RoleCandidateMatch;
  skills: RoleSkillAssessment[];
  seniority: SeniorityAssessment;
  benchmark: RoleBenchmarkResult;
  scenarioGuidance: ScenarioGuidance;
  warnings: RoleIntelligenceWarning[];
  clarificationQuestions: ClarificationQuestion[];
  mode: Exclude<RoleIntelligenceMode, "off">;
  diagnostics: {
    providerAvailability: Record<TaxonomyProviderName, boolean>;
    unmappedSkills: string[];
    ambiguousMappings: string[];
    externalMatchSummary?: {
      escoStrongMatchCount: number;
      escoWeakMatchCount: number;
      ignoredExternalMatchCount: number;
      nedaOverEscoOverrideCount: number;
      lowConfidenceExternalHitExamples: string[];
      ignoredEscoHitExamples: string[];
      topAmbiguousMappings: string[];
    };
    processingMs: number;
  };
};
