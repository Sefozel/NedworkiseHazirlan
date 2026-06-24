import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { prisma } from "@/lib/prisma";
import {
  normalizeRoleText,
  stableKey,
} from "@/lib/role-intelligence/text";
import type {
  TaxonomyConceptType,
  TaxonomyLabelType,
  TaxonomyProviderName,
  TaxonomyRelationType,
} from "@/lib/role-intelligence/types";

export type TaxonomyImportOptions = {
  provider: Exclude<TaxonomyProviderName, "neda">;
  source: string;
  dryRun?: boolean;
  activate?: boolean;
  version?: string;
};

export type TaxonomyImportConcept = {
  externalId: string;
  conceptType: TaxonomyConceptType;
  preferredLabel: string;
  description?: string;
  locale: string;
  labels: Array<{
    label: string;
    labelType: TaxonomyLabelType;
    locale?: string;
  }>;
  metadata?: Record<string, unknown>;
};

export type TaxonomyImportRelation = {
  sourceExternalId: string;
  targetExternalId: string;
  relationType: TaxonomyRelationType;
  importance?: number;
  level?: number;
  metadata?: Record<string, unknown>;
};

export type ParsedTaxonomyImport = {
  metadata: {
    provider: Exclude<TaxonomyProviderName, "neda">;
    version: string;
    sourceFileNames: string[];
    languageCodes: string[];
    licenseName?: string;
    attributionText?: string;
  };
  concepts: TaxonomyImportConcept[];
  relations: TaxonomyImportRelation[];
  sourceChecksum: string;
};

export type TaxonomyImportResult = {
  provider: string;
  version: string;
  dryRun: boolean;
  activated: boolean;
  conceptCount: number;
  labelCount: number;
  relationCount: number;
  sourceChecksum: string;
  sourceFileNames: string[];
};

export async function importTaxonomyDataset(
  options: TaxonomyImportOptions
): Promise<TaxonomyImportResult> {
  const parsed = parseTaxonomySource(options);
  if (options.dryRun) {
    return resultFor(parsed, true, false);
  }

  const dataset = await prisma.taxonomyDataset.upsert({
    where: {
      provider_version: {
        provider: parsed.metadata.provider,
        version: parsed.metadata.version,
      },
    },
    create: {
      provider: parsed.metadata.provider,
      version: parsed.metadata.version,
      sourceChecksum: parsed.sourceChecksum,
      sourceFileNames: JSON.stringify(parsed.metadata.sourceFileNames),
      languageCodes: JSON.stringify(parsed.metadata.languageCodes),
      licenseName: parsed.metadata.licenseName,
      attributionText: parsed.metadata.attributionText,
      active: false,
      metadataJson: JSON.stringify({ importedBy: "role-intelligence-importer-v1" }),
    },
    update: {
      sourceChecksum: parsed.sourceChecksum,
      sourceFileNames: JSON.stringify(parsed.metadata.sourceFileNames),
      languageCodes: JSON.stringify(parsed.metadata.languageCodes),
      licenseName: parsed.metadata.licenseName,
      attributionText: parsed.metadata.attributionText,
      active: false,
    },
  });
  await prisma.taxonomyConcept.deleteMany({
    where: { datasetId: dataset.id },
  });

  const conceptIds = new Map<string, string>();
  for (const concept of parsed.concepts) {
    const row = await prisma.taxonomyConcept.upsert({
      where: {
        provider_datasetVersion_externalId_locale: {
          provider: parsed.metadata.provider,
          datasetVersion: parsed.metadata.version,
          externalId: concept.externalId,
          locale: concept.locale,
        },
      },
      create: {
        datasetId: dataset.id,
        provider: parsed.metadata.provider,
        datasetVersion: parsed.metadata.version,
        externalId: concept.externalId,
        conceptType: concept.conceptType,
        preferredLabel: concept.preferredLabel,
        description: concept.description,
        locale: concept.locale,
        metadataJson: JSON.stringify(concept.metadata ?? {}),
      },
      update: {
        datasetId: dataset.id,
        conceptType: concept.conceptType,
        preferredLabel: concept.preferredLabel,
        description: concept.description,
        metadataJson: JSON.stringify(concept.metadata ?? {}),
      },
    });
    conceptIds.set(concept.externalId, row.id);
    const labels = normalizeLabels(concept);
    for (const label of labels) {
      await prisma.taxonomyConceptLabel.upsert({
        where: {
          conceptId_locale_labelType_normalizedLabel: {
            conceptId: row.id,
            locale: label.locale,
            labelType: label.labelType,
            normalizedLabel: label.normalizedLabel,
          },
        },
        create: {
          conceptId: row.id,
          locale: label.locale,
          label: label.label,
          labelType: label.labelType,
          normalizedLabel: label.normalizedLabel,
        },
        update: {
          label: label.label,
        },
      });
    }
  }

  for (const relation of parsed.relations) {
    const sourceConceptId = conceptIds.get(relation.sourceExternalId);
    const targetConceptId = conceptIds.get(relation.targetExternalId);
    if (!sourceConceptId || !targetConceptId) continue;
    await prisma.taxonomyRelation.upsert({
      where: {
        sourceConceptId_targetConceptId_relationType: {
          sourceConceptId,
          targetConceptId,
          relationType: relation.relationType,
        },
      },
      create: {
        sourceConceptId,
        targetConceptId,
        relationType: relation.relationType,
        importance: relation.importance,
        level: relation.level,
        metadataJson: JSON.stringify(relation.metadata ?? {}),
      },
      update: {
        importance: relation.importance,
        level: relation.level,
        metadataJson: JSON.stringify(relation.metadata ?? {}),
      },
    });
  }

  if (options.activate) {
    await prisma.$transaction([
      prisma.taxonomyDataset.updateMany({
        where: { provider: parsed.metadata.provider, id: { not: dataset.id } },
        data: { active: false },
      }),
      prisma.taxonomyDataset.update({
        where: { id: dataset.id },
        data: { active: true, importedAt: new Date() },
      }),
    ]);
  }

  return resultFor(parsed, false, Boolean(options.activate));
}

export function parseTaxonomySource(
  options: TaxonomyImportOptions
): ParsedTaxonomyImport {
  if (!existsSync(options.source)) {
    throw new Error(`Taxonomy source not found: ${options.source}`);
  }
  const sourceStat = statSync(options.source);
  if (sourceStat.isDirectory()) {
    return parseDirectorySource(options);
  }
  const raw = readFileSync(options.source, "utf8");
  const checksum = checksumText(raw);
  if (options.source.endsWith(".json")) {
    const parsed = JSON.parse(raw) as Partial<ParsedTaxonomyImport>;
    return normalizeParsedImport({
      provider: options.provider,
      version: options.version,
      sourceFileNames: [basename(options.source)],
      sourceChecksum: checksum,
      parsed,
    });
  }
  return parseDelimitedSource(options, raw, checksum);
}

async function listActiveDatasets() {
  return prisma.taxonomyDataset.findMany({
    orderBy: [{ provider: "asc" }, { importedAt: "desc" }],
  });
}

export async function taxonomyStatus() {
  const datasets = await listActiveDatasets();
  return Promise.all(
    datasets.map(async (dataset) => ({
      provider: dataset.provider,
      version: dataset.version,
      active: dataset.active,
      importedAt: dataset.importedAt.toISOString(),
      sourceChecksum: dataset.sourceChecksum,
      sourceFileNames: parseJsonArray(dataset.sourceFileNames),
      languageCodes: parseJsonArray(dataset.languageCodes),
      licenseName: dataset.licenseName,
      attributionText: dataset.attributionText,
      conceptCount: await prisma.taxonomyConcept.count({ where: { datasetId: dataset.id } }),
      labelCount: await prisma.taxonomyConceptLabel.count({
        where: { concept: { datasetId: dataset.id } },
      }),
      relationCount: await prisma.taxonomyRelation.count({
        where: { sourceConcept: { datasetId: dataset.id } },
      }),
    }))
  );
}

export async function reindexTaxonomyLabels() {
  const labels = await prisma.taxonomyConceptLabel.findMany({
    select: { id: true, label: true },
  });
  let updated = 0;
  for (const label of labels) {
    const normalizedLabel = normalizeRoleText(label.label);
    await prisma.taxonomyConceptLabel.update({
      where: { id: label.id },
      data: { normalizedLabel },
    });
    updated += 1;
  }
  return { updated };
}

function parseDirectorySource(options: TaxonomyImportOptions): ParsedTaxonomyImport {
  const official = parseOfficialDirectorySource(options);
  if (official) return official;

  const metadataPath = join(options.source, "metadata.json");
  const metadata = existsSync(metadataPath)
    ? JSON.parse(readFileSync(metadataPath, "utf8"))
    : {};
  const conceptsPath = firstExisting(options.source, [
    "concepts.json",
    "concepts.csv",
    "occupations.csv",
    "skills.csv",
    "Occupation Data.txt",
  ]);
  if (!conceptsPath) {
    throw new Error("Directory source must contain concepts.json/concepts.csv or known provider files.");
  }
  if (conceptsPath.endsWith(".json")) {
    const raw = readFileSync(conceptsPath, "utf8");
    return normalizeParsedImport({
      provider: options.provider,
      version: options.version,
      sourceFileNames: [basename(conceptsPath), existsSync(metadataPath) ? "metadata.json" : ""].filter(Boolean),
      sourceChecksum: checksumText(raw + JSON.stringify(metadata)),
      parsed: {
        metadata,
        concepts: JSON.parse(raw),
        relations: readOptionalJson(join(options.source, "relations.json")),
      },
    });
  }
  const raw = readFileSync(conceptsPath, "utf8");
  const parsed = parseDelimitedRows(raw);
  return normalizeParsedImport({
    provider: options.provider,
    version: options.version,
    sourceFileNames: [basename(conceptsPath), existsSync(metadataPath) ? "metadata.json" : ""].filter(Boolean),
    sourceChecksum: checksumText(raw + JSON.stringify(metadata)),
    parsed: {
      metadata,
      concepts: parsed.map(rowToConcept(options.provider)),
      relations: readRelationsFromDirectory(options.source),
    },
  });
}

function parseOfficialDirectorySource(
  options: TaxonomyImportOptions
): ParsedTaxonomyImport | null {
  if (options.provider === "esco") return parseEscoDirectorySource(options);
  if (options.provider === "onet") return parseOnetDirectorySource(options);
  return null;
}

function parseEscoDirectorySource(
  options: TaxonomyImportOptions
): ParsedTaxonomyImport | null {
  const files = readdirSync(options.source);
  const occupationFile = findFile(files, /^occupations(?:[_-][a-z]{2})?\.(csv|tsv|txt)$/i);
  const skillsFile = findFile(files, /^skills(?:[_-][a-z]{2})?\.(csv|tsv|txt)$/i);
  if (!occupationFile && !skillsFile) return null;

  const relationFile = findFile(
    files,
    /^occupationSkillRelations(?:[_-][a-z]{2})?\.(csv|tsv|txt)$/i
  );
  const broaderOccFile = findFile(
    files,
    /^broaderRelationsOccPillar(?:[_-][a-z]{2})?\.(csv|tsv|txt)$/i
  );
  const broaderSkillFile = findFile(
    files,
    /^broaderRelationsSkillPillar(?:[_-][a-z]{2})?\.(csv|tsv|txt)$/i
  );
  const sourceFileNames = compactStrings([
    occupationFile,
    skillsFile,
    relationFile,
    broaderOccFile,
    broaderSkillFile,
    existsSync(join(options.source, "metadata.json")) ? "metadata.json" : "",
  ]);
  const rawByFile = sourceFileNames.map((file) =>
    file === "metadata.json" ? readFileSync(join(options.source, file), "utf8") : readFileSync(join(options.source, file), "utf8")
  );
  const metadata = readMetadata(options.source);
  const concepts = [
    ...readDelimitedFile(options.source, occupationFile).map((row) =>
      escoConceptFromRow(row, "occupation")
    ),
    ...readDelimitedFile(options.source, skillsFile).map((row) =>
      escoConceptFromRow(row, escoSkillConceptType(row))
    ),
  ];
  const relations = [
    ...readDelimitedFile(options.source, relationFile).map(escoOccupationSkillRelationFromRow),
    ...readDelimitedFile(options.source, broaderOccFile).map((row) => escoBroaderRelationFromRow(row, "occupation")),
    ...readDelimitedFile(options.source, broaderSkillFile).map((row) => escoBroaderRelationFromRow(row, "skill")),
  ].filter((relation): relation is TaxonomyImportRelation => Boolean(relation?.sourceExternalId && relation.targetExternalId));

  return normalizeParsedImport({
    provider: "esco",
    version: options.version,
    sourceFileNames,
    sourceChecksum: checksumText(rawByFile.join("\n")),
    parsed: {
      metadata: {
        provider: "esco",
        version: metadata.version ?? versionFromPath(options.source) ?? "esco-official-snapshot",
        sourceFileNames,
        languageCodes: metadata.languageCodes ?? languagesFromFiles(sourceFileNames),
        licenseName: metadata.licenseName ?? "ESCO dataset",
        attributionText:
          metadata.attributionText ??
          "European Commission, ESCO (European Skills, Competences, Qualifications and Occupations).",
      },
      concepts,
      relations,
    },
  });
}

function parseOnetDirectorySource(
  options: TaxonomyImportOptions
): ParsedTaxonomyImport | null {
  const files = readdirSync(options.source);
  const occupationFile = findFile(files, /^Occupation Data\.(txt|tsv|csv)$/i);
  if (!occupationFile) return null;

  const fileNames = {
    occupations: occupationFile,
    alternateTitles: findFile(files, /^Alternate Titles\.(txt|tsv|csv)$/i),
    tasks: findFile(files, /^Task Statements\.(txt|tsv|csv)$/i),
    skills: findFile(files, /^Skills\.(txt|tsv|csv)$/i),
    knowledge: findFile(files, /^Knowledge\.(txt|tsv|csv)$/i),
    workActivities: findFile(files, /^Work Activities\.(txt|tsv|csv)$/i),
    detailedWorkActivities: findFile(files, /^Detailed Work Activities\.(txt|tsv|csv)$/i),
    technologySkills: findFile(files, /^Technology Skills\.(txt|tsv|csv)$/i),
    jobZones: findFile(files, /^Job Zones\.(txt|tsv|csv)$/i),
    metadata: existsSync(join(options.source, "metadata.json")) ? "metadata.json" : "",
  };
  const sourceFileNames = compactStrings(Object.values(fileNames));
  const rawByFile = sourceFileNames.map((file) => readFileSync(join(options.source, file), "utf8"));
  const metadata = readMetadata(options.source);
  const jobZones = new Map(
    readDelimitedFile(options.source, fileNames.jobZones).map((row) => [
      row["O*NET-SOC Code"],
      row["Job Zone"],
    ])
  );
  const concepts = readDelimitedFile(options.source, fileNames.occupations).map((row) =>
    onetOccupationConceptFromRow(row, jobZones.get(row["O*NET-SOC Code"]))
  );
  const occupationLabels = readDelimitedFile(options.source, fileNames.alternateTitles);
  const conceptsWithAlternateTitles = mergeAlternateTitles(concepts, occupationLabels);
  const taskConcepts = readDelimitedFile(options.source, fileNames.tasks).map(onetTaskConceptFromRow);
  const skillRows = readDelimitedFile(options.source, fileNames.skills);
  const knowledgeRows = readDelimitedFile(options.source, fileNames.knowledge);
  const workActivityRows = readDelimitedFile(options.source, fileNames.workActivities);
  const detailedWorkActivityRows = readDelimitedFile(options.source, fileNames.detailedWorkActivities);
  const technologyRows = readDelimitedFile(options.source, fileNames.technologySkills);
  const elementConcepts = [
    ...onetElementConcepts(skillRows, "skill"),
    ...onetElementConcepts(knowledgeRows, "knowledge"),
    ...onetElementConcepts(workActivityRows, "work_activity"),
    ...onetDetailedWorkActivityConcepts(detailedWorkActivityRows),
    ...onetTechnologyConcepts(technologyRows),
  ];
  const relations = [
    ...taskConcepts.map((concept) => ({
      sourceExternalId: String(concept.metadata?.occupationCode ?? ""),
      targetExternalId: concept.externalId,
      relationType: "occupation_has_task" as const,
      metadata: concept.metadata,
    })),
    ...onetElementRelations(skillRows, "occupation_requires_skill"),
    ...onetElementRelations(knowledgeRows, "occupation_optional_skill"),
    ...onetElementRelations(workActivityRows, "occupation_has_activity"),
    ...onetDetailedWorkActivityRelations(detailedWorkActivityRows),
    ...onetTechnologyRelations(technologyRows),
  ].filter((relation) => relation.sourceExternalId && relation.targetExternalId);

  return normalizeParsedImport({
    provider: "onet",
    version: options.version,
    sourceFileNames,
    sourceChecksum: checksumText(rawByFile.join("\n")),
    parsed: {
      metadata: {
        provider: "onet",
        version: metadata.version ?? versionFromPath(options.source) ?? "onet-official-snapshot",
        sourceFileNames,
        languageCodes: metadata.languageCodes ?? ["en"],
        licenseName: metadata.licenseName ?? "CC BY 4.0",
        attributionText:
          metadata.attributionText ??
          "This product includes information from the O*NET Database by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). Used under the CC BY 4.0 license. O*NET® is a trademark of USDOL/ETA. NEDA has modified some of this information. USDOL/ETA has not approved, endorsed, or tested these modifications.",
      },
      concepts: [...conceptsWithAlternateTitles, ...taskConcepts, ...elementConcepts],
      relations,
    },
  });
}

function parseDelimitedSource(
  options: TaxonomyImportOptions,
  raw: string,
  checksum: string
): ParsedTaxonomyImport {
  return normalizeParsedImport({
    provider: options.provider,
    version: options.version,
    sourceFileNames: [basename(options.source)],
    sourceChecksum: checksum,
    parsed: {
      concepts: parseDelimitedRows(raw).map(rowToConcept(options.provider)),
      relations: [],
    },
  });
}

function normalizeParsedImport({
  provider,
  version,
  sourceFileNames,
  sourceChecksum,
  parsed,
}: {
  provider: Exclude<TaxonomyProviderName, "neda">;
  version?: string;
  sourceFileNames: string[];
  sourceChecksum: string;
  parsed: Partial<ParsedTaxonomyImport>;
}): ParsedTaxonomyImport {
  const metadata = parsed.metadata ?? {};
  const concepts = (parsed.concepts ?? []).map((concept) => normalizeConcept(provider, concept as TaxonomyImportConcept));
  const relations = (parsed.relations ?? []).map((relation) => relation as TaxonomyImportRelation);
  return {
    metadata: {
      provider,
      version:
        version ??
        String((metadata as Record<string, unknown>).version ?? parsed.metadata?.version ?? "fixture"),
      sourceFileNames:
        (metadata as Record<string, unknown>).sourceFileNames as string[] | undefined ??
        sourceFileNames,
      languageCodes:
        (metadata as Record<string, unknown>).languageCodes as string[] | undefined ??
        unique(concepts.map((concept) => concept.locale)),
      licenseName:
        String((metadata as Record<string, unknown>).licenseName ?? "") || undefined,
      attributionText:
        String((metadata as Record<string, unknown>).attributionText ?? "") || undefined,
    },
    concepts,
    relations,
    sourceChecksum,
  };
}

function normalizeConcept(
  provider: Exclude<TaxonomyProviderName, "neda">,
  concept: TaxonomyImportConcept
): TaxonomyImportConcept {
  const preferredLabel = concept.preferredLabel || concept.externalId;
  return {
    externalId: String(concept.externalId || stableKey(preferredLabel)),
    conceptType: concept.conceptType ?? "skill",
    preferredLabel,
    description: concept.description,
    locale: concept.locale ?? "en",
    labels: concept.labels?.length
      ? concept.labels
      : [{ label: preferredLabel, labelType: "preferred", locale: concept.locale ?? "en" }],
    metadata: { provider, ...(concept.metadata ?? {}) },
  };
}

function normalizeLabels(concept: TaxonomyImportConcept) {
  return [
    { label: concept.preferredLabel, labelType: "preferred" as const, locale: concept.locale },
    ...concept.labels,
  ].map((label) => ({
    label: label.label,
    labelType: label.labelType,
    locale: label.locale ?? concept.locale,
    normalizedLabel: normalizeRoleText(label.label),
  }));
}

function rowToConcept(provider: Exclude<TaxonomyProviderName, "neda">) {
  return (row: Record<string, string>): TaxonomyImportConcept => {
    const preferredLabel =
      row.preferredLabel ??
      row.preferred_label ??
      row.Title ??
      row.title ??
      row["O*NET-SOC Title"] ??
      row["Occupation Title"] ??
      row.label ??
      "";
    const externalId =
      row.externalId ??
      row.external_id ??
      row.conceptUri ??
      row.uri ??
      row["O*NET-SOC Code"] ??
      stableKey(preferredLabel);
    const type =
      row.conceptType ??
      row.concept_type ??
      (row["O*NET-SOC Code"] ? "occupation" : undefined) ??
      (provider === "onet" ? "occupation" : "skill");
    const altLabels = [
      row.altLabels,
      row.alternativeLabels,
      row.alternative_label,
      row["Alternate Title"],
    ]
      .filter(Boolean)
      .flatMap((value) => String(value).split(/[|;,]/))
      .map((label) => label.trim())
      .filter(Boolean);
    return {
      externalId,
      conceptType: type as TaxonomyConceptType,
      preferredLabel,
      description: row.description ?? row.Description ?? row["Description"],
      locale: row.locale ?? row.language ?? "en",
      labels: altLabels.map((label) => ({
        label,
        labelType: "alternative",
        locale: row.locale ?? row.language ?? "en",
      })),
      metadata: row,
    };
  };
}

function readRelationsFromDirectory(source: string): TaxonomyImportRelation[] {
  const jsonPath = join(source, "relations.json");
  if (existsSync(jsonPath)) return readOptionalJson(jsonPath);
  const csvPath = firstExisting(source, ["relations.csv", "relations.tsv"]);
  if (!csvPath) return [];
  return parseDelimitedRows(readFileSync(csvPath, "utf8")).map((row) => ({
    sourceExternalId: row.sourceExternalId ?? row.source ?? row.sourceId,
    targetExternalId: row.targetExternalId ?? row.target ?? row.targetId,
    relationType: (row.relationType ?? row.relation_type ?? "related") as TaxonomyRelationType,
    importance: parseOptionalNumber(row.importance),
    level: parseOptionalNumber(row.level),
    metadata: row,
  }));
}

function escoConceptFromRow(
  row: Record<string, string>,
  conceptType: TaxonomyConceptType
): TaxonomyImportConcept {
  const preferredLabel = valueFrom(row, [
    "preferredLabel",
    "preferred_label",
    "preferredTerm",
    "preferred term",
    "title",
  ]);
  const externalId = valueFrom(row, ["conceptUri", "conceptURI", "uri", "URI", "externalId"]);
  const locale = valueFrom(row, ["language", "locale", "lang"]) || localeFromUri(externalId) || "en";
  const altLabels = valueFrom(row, [
    "altLabels",
    "alternativeLabels",
    "alternativeLabel",
    "nonPreferredTerms",
    "hiddenLabels",
  ])
    .split(/\n|;|\|/)
    .map((label) => label.trim())
    .filter(Boolean);
  return {
    externalId,
    conceptType,
    preferredLabel,
    description: valueFrom(row, ["description", "Description", "scopeNote"]),
    locale,
    labels: altLabels.map((label) => ({
      label,
      labelType: "alternative",
      locale,
    })),
    metadata: row,
  };
}

function escoSkillConceptType(row: Record<string, string>): TaxonomyConceptType {
  const raw = valueFrom(row, ["skillType", "skillTypeLabel", "reuseLevel", "conceptType"]);
  if (/knowledge/i.test(raw)) return "knowledge";
  return "skill";
}

function escoOccupationSkillRelationFromRow(
  row: Record<string, string>
): TaxonomyImportRelation | null {
  const relation = valueFrom(row, ["relationType", "relation_type", "relationshipType"]);
  return {
    sourceExternalId: valueFrom(row, ["occupationUri", "occupationURI", "sourceUri", "source"]),
    targetExternalId: valueFrom(row, ["skillUri", "skillURI", "targetUri", "target"]),
    relationType: /optional/i.test(relation)
      ? "occupation_optional_skill"
      : "occupation_requires_skill",
    metadata: row,
  };
}

function escoBroaderRelationFromRow(
  row: Record<string, string>,
  _pillar: "occupation" | "skill"
): TaxonomyImportRelation | null {
  return {
    sourceExternalId: valueFrom(row, ["conceptUri", "conceptURI", "sourceUri", "source"]),
    targetExternalId: valueFrom(row, ["broaderUri", "broaderURI", "targetUri", "target"]),
    relationType: "broader",
    metadata: row,
  };
}

function onetOccupationConceptFromRow(
  row: Record<string, string>,
  jobZone?: string
): TaxonomyImportConcept {
  return {
    externalId: row["O*NET-SOC Code"],
    conceptType: "occupation",
    preferredLabel: row.Title || row["O*NET-SOC Title"] || row["Occupation Title"],
    description: row.Description,
    locale: "en",
    labels: [],
    metadata: { ...row, jobZone },
  };
}

function mergeAlternateTitles(
  concepts: TaxonomyImportConcept[],
  rows: Array<Record<string, string>>
) {
  const labelsByOccupation = new Map<string, TaxonomyImportConcept["labels"]>();
  for (const row of rows) {
    const code = row["O*NET-SOC Code"];
    const label = row["Alternate Title"] || row.Title;
    if (!code || !label) continue;
    const labels = labelsByOccupation.get(code) ?? [];
    labels.push({ label, labelType: "reported_title", locale: "en" });
    labelsByOccupation.set(code, labels);
  }
  return concepts.map((concept) => ({
    ...concept,
    labels: [...concept.labels, ...(labelsByOccupation.get(concept.externalId) ?? [])],
  }));
}

function onetTaskConceptFromRow(row: Record<string, string>): TaxonomyImportConcept {
  const taskId = row["Task ID"] || stableKey(row.Task);
  return {
    externalId: `task:${taskId}`,
    conceptType: "task",
    preferredLabel: row.Task,
    locale: "en",
    labels: [],
    metadata: { ...row, occupationCode: row["O*NET-SOC Code"] },
  };
}

function onetElementConcepts(
  rows: Array<Record<string, string>>,
  conceptType: Extract<TaxonomyConceptType, "skill" | "knowledge" | "work_activity">
): TaxonomyImportConcept[] {
  return uniqueRowsBy(rows, (row) => row["Element ID"] || row["Element Name"]).map((row) => ({
    externalId: `${conceptType}:${row["Element ID"] || stableKey(row["Element Name"])}`,
    conceptType,
    preferredLabel: row["Element Name"],
    locale: "en",
    labels: [],
    metadata: row,
  }));
}

function onetDetailedWorkActivityConcepts(
  rows: Array<Record<string, string>>
): TaxonomyImportConcept[] {
  return uniqueRowsBy(rows, (row) => row["DWA ID"] || row["DWA Title"]).map((row) => ({
    externalId: `dwa:${row["DWA ID"] || stableKey(row["DWA Title"])}`,
    conceptType: "work_activity",
    preferredLabel: row["DWA Title"] || row["Detailed Work Activity"],
    locale: "en",
    labels: [],
    metadata: row,
  }));
}

function onetTechnologyConcepts(rows: Array<Record<string, string>>): TaxonomyImportConcept[] {
  return uniqueRowsBy(rows, (row) => row["Commodity Code"] || row.Example).map((row) => ({
    externalId: `technology:${row["Commodity Code"] || stableKey(row.Example)}`,
    conceptType: "technology",
    preferredLabel: row.Example || row["Commodity Title"],
    locale: "en",
    labels: row["Commodity Title"]
      ? [{ label: row["Commodity Title"], labelType: "alternative", locale: "en" }]
      : [],
    metadata: row,
  }));
}

function onetElementRelations(
  rows: Array<Record<string, string>>,
  relationType: TaxonomyRelationType
): TaxonomyImportRelation[] {
  return rows.map((row) => ({
    sourceExternalId: row["O*NET-SOC Code"],
    targetExternalId: `${conceptTypePrefixForRelation(relationType)}:${row["Element ID"] || stableKey(row["Element Name"])}`,
    relationType,
    importance: parseOptionalNumber(row["Data Value"]),
    metadata: row,
  }));
}

function onetDetailedWorkActivityRelations(
  rows: Array<Record<string, string>>
): TaxonomyImportRelation[] {
  return rows.map((row) => ({
    sourceExternalId: row["O*NET-SOC Code"],
    targetExternalId: `dwa:${row["DWA ID"] || stableKey(row["DWA Title"])}`,
    relationType: "occupation_has_activity",
    metadata: row,
  }));
}

function onetTechnologyRelations(rows: Array<Record<string, string>>): TaxonomyImportRelation[] {
  return rows.map((row) => ({
    sourceExternalId: row["O*NET-SOC Code"],
    targetExternalId: `technology:${row["Commodity Code"] || stableKey(row.Example)}`,
    relationType: "occupation_uses_technology",
    metadata: row,
  }));
}

function conceptTypePrefixForRelation(relationType: TaxonomyRelationType) {
  if (relationType === "occupation_optional_skill") return "knowledge";
  if (relationType === "occupation_has_activity") return "work_activity";
  return "skill";
}

function readDelimitedFile(source: string, file: string | undefined) {
  if (!file) return [];
  return parseDelimitedRows(readFileSync(join(source, file), "utf8"));
}

function findFile(files: string[], pattern: RegExp) {
  return files.find((file) => pattern.test(file));
}

function readMetadata(source: string): Record<string, any> {
  const metadataPath = join(source, "metadata.json");
  return existsSync(metadataPath) ? JSON.parse(readFileSync(metadataPath, "utf8")) : {};
}

function versionFromPath(source: string) {
  return source.match(/v?(\d+\.\d+(?:\.\d+)?)/i)?.[1];
}

function languagesFromFiles(files: string[]) {
  const values = files
    .map((file) => file.match(/[_-]([a-z]{2})(?:\.(?:csv|tsv|txt))$/i)?.[1]?.toLowerCase())
    .filter((value): value is string => Boolean(value));
  return values.length ? unique(values) : ["en"];
}

function localeFromUri(value: string) {
  return value.match(/\/([a-z]{2})(?:\/|$)/i)?.[1]?.toLowerCase();
}

function valueFrom(row: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value) return value;
  }
  return "";
}

function uniqueRowsBy(rows: Array<Record<string, string>>, keyFor: (row: Record<string, string>) => string) {
  const seen = new Set<string>();
  const result: Array<Record<string, string>> = [];
  for (const row of rows) {
    const key = keyFor(row);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(row);
  }
  return result;
}

function compactStrings(values: Array<string | undefined>) {
  return values.filter((value): value is string => Boolean(value));
}

function parseDelimitedRows(raw: string) {
  const delimiter = raw.includes("\t") ? "\t" : ",";
  const rows = splitDelimitedRecords(raw, delimiter).filter((row) =>
    row.some((value) => value.trim())
  );
  const headers = rows.shift() ?? [];
  return rows.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]))
  );
}

function splitDelimitedRecords(raw: string, delimiter: string) {
  const records: string[][] = [];
  let row: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    if (char === '"') {
      if (quoted && raw[index + 1] === '"') {
        current += '"';
        index += 1;
        continue;
      }
      quoted = !quoted;
      continue;
    }
    if (char === delimiter && !quoted) {
      row.push(current);
      current = "";
      continue;
    }
    if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && raw[index + 1] === "\n") index += 1;
      row.push(current);
      records.push(row.map((value) => value.trim()));
      row = [];
      current = "";
      continue;
    }
    current += char;
  }
  if (current || row.length) {
    row.push(current);
    records.push(row.map((value) => value.trim()));
  }
  return records;
}

function resultFor(
  parsed: ParsedTaxonomyImport,
  dryRun: boolean,
  activated: boolean
): TaxonomyImportResult {
  return {
    provider: parsed.metadata.provider,
    version: parsed.metadata.version,
    dryRun,
    activated,
    conceptCount: parsed.concepts.length,
    labelCount: parsed.concepts.reduce((sum, concept) => sum + normalizeLabels(concept).length, 0),
    relationCount: parsed.relations.length,
    sourceChecksum: parsed.sourceChecksum,
    sourceFileNames: parsed.metadata.sourceFileNames,
  };
}

function checksumText(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function firstExisting(source: string, names: string[]) {
  return names.map((name) => join(source, name)).find((path) => existsSync(path));
}

function readOptionalJson(path: string) {
  if (!existsSync(path)) return [];
  return JSON.parse(readFileSync(path, "utf8"));
}

function parseOptionalNumber(value: string | undefined) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function parseJsonArray(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
