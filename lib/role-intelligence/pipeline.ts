import type { JobPostImportAnalysis } from "@/lib/job-post-import/analyze-job-post";
import { getRoleIntelligenceMode } from "@/lib/role-intelligence/feature-flags";
import { NEDA_TAXONOMY_VERSION } from "@/lib/role-intelligence/internal-taxonomy";
import { defaultRoleTaxonomyProviders } from "@/lib/role-intelligence/providers";
import {
  buildBenchmarkResult,
  buildClarificationQuestions,
  buildScenarioGuidance,
  buildWarnings,
} from "@/lib/role-intelligence/scenario-guidance";
import { matchRoleCandidates } from "@/lib/role-intelligence/role-matcher";
import { segmentJobPost, textForSection } from "@/lib/role-intelligence/sectioner";
import {
  addBenchmarkOnlySkills,
  extractRoleSkills,
} from "@/lib/role-intelligence/skill-extractor";
import { resolveSeniority } from "@/lib/role-intelligence/seniority";
import { uniqueStrings } from "@/lib/role-intelligence/text";
import type {
  OccupationBenchmark,
  OccupationCandidate,
  RoleSkillAssessment,
  RoleIntelligenceMode,
  RoleIntelligenceSnapshot,
  RoleTaxonomyProvider,
  TaxonomyProviderName,
} from "@/lib/role-intelligence/types";

export type GenerateRoleIntelligenceInput = {
  jobText: string;
  importAnalysis?: JobPostImportAnalysis;
  explicitRoleFamily?: string;
  explicitSeniority?: string;
  mode?: RoleIntelligenceMode;
  providers?: RoleTaxonomyProvider[];
};

export async function generateRoleIntelligenceSnapshot({
  jobText,
  importAnalysis,
  explicitRoleFamily,
  explicitSeniority,
  mode = getRoleIntelligenceMode(),
  providers = defaultRoleTaxonomyProviders(),
}: GenerateRoleIntelligenceInput): Promise<RoleIntelligenceSnapshot | null> {
  if (mode === "off") return null;
  const start = Date.now();
  const sections = segmentJobPost(jobText);
  const title =
    nonEmpty(importAnalysis?.role.title.value) ??
    nonEmpty(textForSection(sections, "title")) ??
    firstNonEmptyLine(jobText) ??
    "";
  const responsibilities = joinedOrFallback(
    importAnalysis?.responsibilities.value,
    textForSection(sections, "responsibilities")
  );
  const required = joinedOrFallback(
    importAnalysis?.requiredQualifications.value,
    textForSection(sections, "required")
  );
  const preferred = joinedOrFallback(
    importAnalysis?.preferredQualifications.value,
    textForSection(sections, "preferred")
  );
  const initialRoleFamily =
    explicitRoleFamily ?? importAnalysis?.role.family.value ?? "Other";

  const providerAvailability: Record<TaxonomyProviderName, boolean> = {
    neda: false,
    esco: false,
    onet: false,
  };
  const occupationCandidates: OccupationCandidate[] = [];
  const benchmarkSkills: string[] = [];
  const taxonomyVersions: RoleIntelligenceSnapshot["taxonomyVersions"] = {
    neda: NEDA_TAXONOMY_VERSION,
  };

  for (const provider of providers) {
    const metadata = await provider.getDatasetMetadata().catch(() => null);
    providerAvailability[provider.provider] = Boolean(metadata);
    if (provider.provider === "esco" && metadata?.version) taxonomyVersions.esco = metadata.version;
    if (provider.provider === "onet" && metadata?.version) taxonomyVersions.onet = metadata.version;
    const occupationResults = await provider
      .searchOccupations({ query: [title, responsibilities, required].join("\n"), limit: 5 })
      .catch(() => []);
    occupationCandidates.push(...occupationResults);
  }

  const preliminarySkills = extractRoleSkills({
    text: jobText,
    sections,
    roleFamily: initialRoleFamily,
  });
  const roleCandidates = matchRoleCandidates({
    text: jobText,
    title,
    responsibilities,
    required,
    preferred,
    skills: preliminarySkills,
    occupationCandidates,
  });
  const selectedRole = roleCandidates[0];
  const roleFamily = selectedRole?.internalRoleFamily ?? initialRoleFamily;
  let skills = extractRoleSkills({ text: jobText, sections, roleFamily });

  const benchmarks = await loadBenchmarks(providers, occupationCandidates.slice(0, 4));
  for (const benchmark of benchmarks) {
    benchmarkSkills.push(
      ...benchmark.skills,
      ...benchmark.technologySkills,
      ...benchmark.knowledge
    );
  }
  skills = addBenchmarkOnlySkills({
    skills,
    benchmarkSkills: uniqueStrings(benchmarkSkills),
  });

  const seniority = resolveSeniority(
    jobText,
    explicitSeniority ?? importAnalysis?.role.seniority.value ?? undefined
  );
  const benchmark = buildBenchmarkResult({
    skills,
    benchmarkSkills: uniqueStrings(benchmarkSkills),
  });
  const scenarioGuidance = buildScenarioGuidance({
    selectedRole,
    skills,
    seniority,
  });
  const warnings = buildWarnings({ roleCandidates, skills, seniority });
  const clarificationQuestions = buildClarificationQuestions({
    selectedRole,
    skills,
    seniority,
  });
  const externalMatchSummary = await buildExternalMatchSummary({
    providers,
    skills,
  });

  return {
    version: "role-intelligence-v1",
    generatedAt: new Date().toISOString(),
    taxonomyVersions,
    roleCandidates,
    selectedRole,
    skills,
    seniority,
    benchmark,
    scenarioGuidance,
    warnings,
    clarificationQuestions,
    mode,
    diagnostics: {
      providerAvailability,
      unmappedSkills: [],
      ambiguousMappings: skills
        .filter((skill) => skill.requiresCompanyApproval)
        .map((skill) => skill.displayLabel),
      externalMatchSummary,
      processingMs: Date.now() - start,
    },
  };
}

export function isRoleIntelligenceAssist(
  snapshot?: RoleIntelligenceSnapshot | null
) {
  return snapshot?.mode === "assist";
}

async function loadBenchmarks(
  providers: RoleTaxonomyProvider[],
  candidates: OccupationCandidate[]
): Promise<OccupationBenchmark[]> {
  const results: OccupationBenchmark[] = [];
  for (const candidate of candidates) {
    const provider = providers.find((item) => item.provider === candidate.provider);
    if (!provider) continue;
    const benchmark = await provider
      .getOccupationBenchmark(candidate.externalId)
      .catch(() => null);
    if (benchmark) results.push(benchmark);
  }
  return results;
}

async function buildExternalMatchSummary({
  providers,
  skills,
}: {
  providers: RoleTaxonomyProvider[];
  skills: RoleSkillAssessment[];
}): Promise<RoleIntelligenceSnapshot["diagnostics"]["externalMatchSummary"]> {
  const esco = providers.find((provider) => provider.provider === "esco");
  if (!esco) {
    return {
      escoStrongMatchCount: 0,
      escoWeakMatchCount: 0,
      ignoredExternalMatchCount: 0,
      nedaOverEscoOverrideCount: 0,
      lowConfidenceExternalHitExamples: [],
      ignoredEscoHitExamples: [],
      topAmbiguousMappings: [],
    };
  }
  let escoStrongMatchCount = 0;
  let escoWeakMatchCount = 0;
  let ignoredExternalMatchCount = 0;
  const lowConfidenceExternalHitExamples: string[] = [];
  const ignoredEscoHitExamples: string[] = [];
  const explicitSkills = skills
    .filter((skill) => skill.evidenceStatus === "explicit")
    .filter((skill) => skill.roleRelevance === "core" || skill.roleRelevance === "preferred")
    .slice(0, 2);
  for (const skill of explicitSkills) {
    const matches = await cachedEscoSkillSearch(esco, skill.displayLabel);
    const strong = matches.filter((match) => match.score >= 0.85);
    const weak = matches.filter((match) => match.score >= 0.65 && match.score < 0.85);
    escoStrongMatchCount += strong.length;
    escoWeakMatchCount += weak.length;
    if (!strong.length) {
      ignoredExternalMatchCount += 1;
      ignoredEscoHitExamples.push(
        matches[0]
          ? `${skill.displayLabel} -> ${matches[0].preferredLabel} (${matches[0].score.toFixed(2)})`
          : `${skill.displayLabel} -> no ESCO support`
      );
    }
    for (const match of weak) {
      lowConfidenceExternalHitExamples.push(
        `${skill.displayLabel} -> ${match.preferredLabel} (${match.score.toFixed(2)})`
      );
    }
  }
  return {
    escoStrongMatchCount,
    escoWeakMatchCount,
    ignoredExternalMatchCount,
    nedaOverEscoOverrideCount: ignoredExternalMatchCount,
    lowConfidenceExternalHitExamples: uniqueStrings(lowConfidenceExternalHitExamples).slice(0, 10),
    ignoredEscoHitExamples: uniqueStrings(ignoredEscoHitExamples).slice(0, 10),
    topAmbiguousMappings: skills
      .filter((skill) => skill.requiresCompanyApproval)
      .map((skill) => skill.displayLabel)
      .slice(0, 10),
  };
}

const escoSkillSearchCache = new Map<
  string,
  Awaited<ReturnType<RoleTaxonomyProvider["searchSkills"]>>
>();

async function cachedEscoSkillSearch(provider: RoleTaxonomyProvider, query: string) {
  const key = query.toLocaleLowerCase("tr-TR");
  const cached = escoSkillSearchCache.get(key);
  if (cached) return cached;
  const result = await provider.searchSkills({ query, limit: 3 }).catch(() => []);
  escoSkillSearchCache.set(key, result);
  return result;
}

function firstNonEmptyLine(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
}

function joinedOrFallback(
  values: string[] | null | undefined,
  fallback: string
) {
  const joined = values?.map((item) => item.trim()).filter(Boolean).join("\n") ?? "";
  return joined.trim() || fallback;
}

function nonEmpty(value: string | null | undefined) {
  return value?.trim() || undefined;
}
