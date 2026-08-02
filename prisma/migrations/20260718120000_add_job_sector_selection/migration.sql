-- AlterTable
ALTER TABLE "JobAnalysis" ADD COLUMN "sectorCatalogId" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "sectorLabel" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "sectorSource" TEXT;
ALTER TABLE "JobAnalysis" ADD COLUMN "sectorNormalized" TEXT;

-- CreateIndex
CREATE INDEX "JobAnalysis_sectorCatalogId_idx" ON "JobAnalysis"("sectorCatalogId");

-- CreateIndex
CREATE INDEX "JobAnalysis_sectorSource_idx" ON "JobAnalysis"("sectorSource");

-- CreateIndex
CREATE INDEX "JobAnalysis_sectorNormalized_idx" ON "JobAnalysis"("sectorNormalized");
