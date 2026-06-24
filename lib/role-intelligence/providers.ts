import { prisma } from "@/lib/prisma";
import type {
  OccupationBenchmark,
  OccupationCandidate,
  OccupationSearchInput,
  RoleTaxonomyProvider,
  SkillCandidate,
  SkillSearchInput,
  TaxonomyConceptType,
  TaxonomyDatasetMetadata,
  TaxonomyProviderName,
} from "@/lib/role-intelligence/types";
import {
  hasRoleTextMatch,
  normalizeRoleText,
  tokenizeRoleText,
} from "@/lib/role-intelligence/text";
import { NedaTaxonomyProvider } from "@/lib/role-intelligence/internal-taxonomy";

type ConceptWithLabels = {
  id: string;
  provider: string;
  externalId: string;
  conceptType: string;
  preferredLabel: string;
  description: string | null;
  locale: string;
  metadataJson: string;
  labels: Array<{
    label: string;
    labelType: string;
    normalizedLabel: string;
  }>;
};

type ScoredConcept = {
  concept: ConceptWithLabels;
  score: number;
  bestLabel?: string;
  strength: "strong" | "possible" | "weak" | "ignored";
};

export class LocalTaxonomyProvider implements RoleTaxonomyProvider {
  constructor(public provider: Exclude<TaxonomyProviderName, "neda">) {}

  async searchOccupations(input: OccupationSearchInput): Promise<OccupationCandidate[]> {
    const concepts = await this.searchConcepts(input.query, ["occupation"], input.limit ?? 5);
    return concepts.map(({ concept, score, bestLabel, strength }) => ({
      provider: this.provider,
      externalId: concept.externalId,
      conceptId: concept.id,
      preferredLabel: concept.preferredLabel,
      description: concept.description ?? undefined,
      locale: concept.locale,
      score,
      matchedLabel: bestLabel,
      metadata: {
        ...parseJsonObject(concept.metadataJson),
        externalMatchStrength: strength,
      },
    }));
  }

  async searchSkills(input: SkillSearchInput): Promise<SkillCandidate[]> {
    const conceptTypes = input.conceptTypes ?? [
      "skill",
      "knowledge",
      "technology",
      "task",
      "work_activity",
    ];
    const concepts = await this.searchConcepts(input.query, conceptTypes, input.limit ?? 8);
    return concepts.map(({ concept, score, bestLabel, strength }) => ({
      provider: this.provider,
      externalId: concept.externalId,
      conceptId: concept.id,
      preferredLabel: concept.preferredLabel,
      description: concept.description ?? undefined,
      locale: concept.locale,
      score,
      matchedLabel: bestLabel,
      conceptType: concept.conceptType as TaxonomyConceptType,
      metadata: {
        ...parseJsonObject(concept.metadataJson),
        externalMatchStrength: strength,
      },
    }));
  }

  async getOccupationBenchmark(
    externalOccupationId: string
  ): Promise<OccupationBenchmark | null> {
    const dataset = await activeDataset(this.provider);
    if (!dataset) return null;
    const occupation = await prisma.taxonomyConcept.findFirst({
      where: {
        datasetId: dataset.id,
        externalId: externalOccupationId,
        conceptType: "occupation",
      },
      include: {
        outgoingRelations: {
          include: { targetConcept: true },
        },
      },
    });
    if (!occupation) return null;

    const related = occupation.outgoingRelations;
    return {
      provider: this.provider,
      externalOccupationId,
      title: occupation.preferredLabel,
      tasks: relatedLabels(related, "occupation_has_task"),
      skills: relatedLabels(related, "occupation_requires_skill"),
      knowledge: relatedLabels(related, "occupation_optional_skill", ["knowledge"]),
      workActivities: relatedLabels(related, "occupation_has_activity"),
      technologySkills: relatedLabels(related, "occupation_uses_technology"),
      jobZone: String(parseJsonObject(occupation.metadataJson).jobZone ?? ""),
      metadata: parseJsonObject(occupation.metadataJson),
    };
  }

  async getDatasetMetadata(): Promise<TaxonomyDatasetMetadata | null> {
    const dataset = await activeDataset(this.provider);
    if (!dataset) return null;
    return {
      provider: this.provider,
      version: dataset.version,
      importedAt: dataset.importedAt.toISOString(),
      sourceChecksum: dataset.sourceChecksum ?? undefined,
      sourceFileNames: parseJsonArray(dataset.sourceFileNames),
      languageCodes: parseJsonArray(dataset.languageCodes),
      licenseName: dataset.licenseName ?? undefined,
      attributionText: dataset.attributionText ?? undefined,
      active: dataset.active,
    };
  }

  private async searchConcepts(
    query: string,
    conceptTypes: TaxonomyConceptType[],
    limit: number
  ): Promise<ScoredConcept[]> {
    const dataset = await activeDataset(this.provider);
    if (!dataset) return [];
    const normalized = normalizeRoleText(query);
    const tokens = significantQueryTokens(query).slice(0, 8);
    const labelMatches = await prisma.taxonomyConceptLabel.findMany({
      where: {
        concept: {
          datasetId: dataset.id,
          conceptType: { in: conceptTypes },
        },
        OR: [
          { normalizedLabel: normalized },
          ...tokens.map((token) => ({
            normalizedLabel: token,
          })),
        ],
      },
      include: {
        concept: {
          include: {
            labels: true,
          },
        },
      },
      take: Math.max(60, limit * 10),
    });
    const concepts = new Map<string, ConceptWithLabels>();
    for (const match of labelMatches) {
      concepts.set(match.concept.id, match.concept);
    }
    return [...concepts.values()]
      .map((concept) => scoreConcept(query, concept))
      .filter((item) => item.score >= providerDecisionThreshold(this.provider))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => item);
  }
}

export class EscoTaxonomyProvider extends LocalTaxonomyProvider {
  constructor() {
    super("esco");
  }
}

export class OnetTaxonomyProvider extends LocalTaxonomyProvider {
  constructor() {
    super("onet");
  }
}

export function defaultRoleTaxonomyProviders(): RoleTaxonomyProvider[] {
  return [
    new NedaTaxonomyProvider(),
    new EscoTaxonomyProvider(),
    new OnetTaxonomyProvider(),
  ];
}

async function activeDataset(provider: Exclude<TaxonomyProviderName, "neda">) {
  if (!(await taxonomyTablesAvailable())) return null;
  return prisma.taxonomyDataset.findFirst({
    where: { provider, active: true },
    orderBy: { importedAt: "desc" },
  });
}

let taxonomyTablesAvailableCache: boolean | null = null;

async function taxonomyTablesAvailable() {
  if (taxonomyTablesAvailableCache !== null) return taxonomyTablesAvailableCache;
  try {
    const rows = await prisma.$queryRaw<Array<{ name: string }>>`
      SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'TaxonomyDataset'
    `;
    taxonomyTablesAvailableCache = rows.length > 0;
  } catch {
    taxonomyTablesAvailableCache = false;
  }
  return taxonomyTablesAvailableCache;
}

function scoreConcept(query: string, concept: ConceptWithLabels): ScoredConcept {
  const labels = [concept.preferredLabel, ...concept.labels.map((label) => label.label)];
  let best: Omit<ScoredConcept, "concept"> = {
    score: 0,
    strength: "ignored",
  };
  for (const label of labels) {
    const scored = scoreLabel(query, label);
    if (scored.score > best.score) {
      best = {
        ...scored,
        bestLabel: label,
      };
    }
  }
  return { concept, ...best };
}

function scoreLabel(query: string, label: string): Omit<ScoredConcept, "concept" | "bestLabel"> {
  const normalizedQuery = normalizeRoleText(query);
  const normalizedLabel = normalizeRoleText(label);
  if (!normalizedLabel) return { score: 0, strength: "ignored" };
  if (normalizedLabel === normalizedQuery) return { score: 0.98, strength: "strong" };
  if (hasRoleTextMatch(query, label)) {
    return {
      score: normalizedLabel.includes(" ") ? 0.88 : 0.74,
      strength: normalizedLabel.includes(" ") ? "strong" : "possible",
    };
  }
  const queryTokens = new Set(significantQueryTokens(query));
  const labelTokens = tokenizeRoleText(label).filter(isSignificantExternalToken);
  if (!labelTokens.length) return { score: 0, strength: "ignored" };
  const hits = labelTokens.filter((token) => queryTokens.has(token)).length;
  if (!hits) return { score: 0, strength: "ignored" };
  const labelCoverage = hits / labelTokens.length;
  const queryCoverage = hits / Math.max(1, queryTokens.size);
  if (hits >= 2 && labelCoverage >= 0.5) {
    return {
      score: Math.min(0.72, 0.52 + labelCoverage * 0.16 + queryCoverage * 0.08),
      strength: "possible",
    };
  }
  return {
    score: Math.min(0.49, 0.28 + hits * 0.08),
    strength: "weak",
  };
}

function providerDecisionThreshold(provider: TaxonomyProviderName) {
  return provider === "esco" ? 0.65 : 0.55;
}

function significantQueryTokens(value: string) {
  return tokenizeRoleText(value).filter(isSignificantExternalToken);
}

function isSignificantExternalToken(token: string) {
  if (token.length < 3) return false;
  return !EXTERNAL_STOP_TOKENS.has(token);
}

const EXTERNAL_STOP_TOKENS = new Set([
  "and",
  "or",
  "the",
  "for",
  "with",
  "role",
  "engineer",
  "developer",
  "development",
  "software",
  "technical",
  "technology",
  "technologies",
  "system",
  "systems",
  "data",
  "code",
  "using",
  "use",
  "work",
  "working",
]);

function relatedLabels(
  relations: Array<{
    relationType: string;
    targetConcept: { preferredLabel: string; conceptType: string };
  }>,
  relationType: string,
  conceptTypes?: string[]
) {
  return relations
    .filter(
      (relation) =>
        relation.relationType === relationType &&
        (!conceptTypes || conceptTypes.includes(relation.targetConcept.conceptType))
    )
    .map((relation) => relation.targetConcept.preferredLabel);
}

function parseJsonArray(value: string | null | undefined) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function parseJsonObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
