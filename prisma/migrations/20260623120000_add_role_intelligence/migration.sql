-- Add Role Intelligence snapshot fields to job analyses.
ALTER TABLE "JobAnalysis" ADD COLUMN "roleIntelligenceSnapshotJson" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "roleIntelligenceMode" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "roleIntelligenceVersion" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "roleIntelligenceGeneratedAt" DATETIME;

CREATE INDEX "JobAnalysis_roleIntelligenceMode_idx" ON "JobAnalysis"("roleIntelligenceMode");

-- Local taxonomy datasets and indexes for offline-first ESCO/O*NET/NEDA lookup.
CREATE TABLE "TaxonomyDataset" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "provider" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sourceChecksum" TEXT,
  "sourceFileNames" TEXT NOT NULL DEFAULT '[]',
  "languageCodes" TEXT NOT NULL DEFAULT '[]',
  "licenseName" TEXT,
  "attributionText" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "metadataJson" TEXT NOT NULL DEFAULT '{}',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "TaxonomyDataset_provider_version_key" ON "TaxonomyDataset"("provider", "version");
CREATE INDEX "TaxonomyDataset_provider_active_idx" ON "TaxonomyDataset"("provider", "active");
CREATE INDEX "TaxonomyDataset_provider_importedAt_idx" ON "TaxonomyDataset"("provider", "importedAt");

CREATE TABLE "TaxonomyConcept" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "datasetId" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "datasetVersion" TEXT NOT NULL,
  "externalId" TEXT NOT NULL,
  "conceptType" TEXT NOT NULL,
  "preferredLabel" TEXT NOT NULL,
  "description" TEXT,
  "locale" TEXT NOT NULL,
  "metadataJson" TEXT NOT NULL DEFAULT '{}',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TaxonomyConcept_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "TaxonomyDataset" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "TaxonomyConcept_provider_datasetVersion_externalId_locale_key" ON "TaxonomyConcept"("provider", "datasetVersion", "externalId", "locale");
CREATE INDEX "TaxonomyConcept_provider_datasetVersion_conceptType_idx" ON "TaxonomyConcept"("provider", "datasetVersion", "conceptType");
CREATE INDEX "TaxonomyConcept_provider_externalId_idx" ON "TaxonomyConcept"("provider", "externalId");
CREATE INDEX "TaxonomyConcept_datasetId_conceptType_idx" ON "TaxonomyConcept"("datasetId", "conceptType");

CREATE TABLE "TaxonomyConceptLabel" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "conceptId" TEXT NOT NULL,
  "locale" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "labelType" TEXT NOT NULL,
  "normalizedLabel" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TaxonomyConceptLabel_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "TaxonomyConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "TaxonomyConceptLabel_conceptId_locale_labelType_normalizedLabel_key" ON "TaxonomyConceptLabel"("conceptId", "locale", "labelType", "normalizedLabel");
CREATE INDEX "TaxonomyConceptLabel_normalizedLabel_idx" ON "TaxonomyConceptLabel"("normalizedLabel");
CREATE INDEX "TaxonomyConceptLabel_locale_normalizedLabel_idx" ON "TaxonomyConceptLabel"("locale", "normalizedLabel");
CREATE INDEX "TaxonomyConceptLabel_labelType_idx" ON "TaxonomyConceptLabel"("labelType");

CREATE TABLE "TaxonomyRelation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "sourceConceptId" TEXT NOT NULL,
  "targetConceptId" TEXT NOT NULL,
  "relationType" TEXT NOT NULL,
  "importance" REAL,
  "level" REAL,
  "metadataJson" TEXT NOT NULL DEFAULT '{}',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TaxonomyRelation_sourceConceptId_fkey" FOREIGN KEY ("sourceConceptId") REFERENCES "TaxonomyConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TaxonomyRelation_targetConceptId_fkey" FOREIGN KEY ("targetConceptId") REFERENCES "TaxonomyConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "TaxonomyRelation_sourceConceptId_targetConceptId_relationType_key" ON "TaxonomyRelation"("sourceConceptId", "targetConceptId", "relationType");
CREATE INDEX "TaxonomyRelation_sourceConceptId_relationType_idx" ON "TaxonomyRelation"("sourceConceptId", "relationType");
CREATE INDEX "TaxonomyRelation_targetConceptId_relationType_idx" ON "TaxonomyRelation"("targetConceptId", "relationType");
CREATE INDEX "TaxonomyRelation_relationType_idx" ON "TaxonomyRelation"("relationType");
