ALTER TABLE "JobAnalysis" ADD COLUMN "englishAssessmentMode" TEXT NOT NULL DEFAULT 'disabled';

ALTER TABLE "ScenarioPackage" ADD COLUMN "scenarioDataPackJson" TEXT;
ALTER TABLE "ScenarioPackage" ADD COLUMN "scenarioDataPackEvaluationJson" TEXT;
ALTER TABLE "ScenarioPackage" ADD COLUMN "scenarioDataPackVersion" TEXT;
ALTER TABLE "ScenarioPackage" ADD COLUMN "scenarioDataPackHash" TEXT;
ALTER TABLE "ScenarioPackage" ADD COLUMN "scenarioDataPackGeneratedAt" DATETIME;
ALTER TABLE "ScenarioPackage" ADD COLUMN "scenarioDataPackSource" TEXT;

CREATE INDEX "ScenarioPackage_scenarioDataPackVersion_idx"
  ON "ScenarioPackage"("scenarioDataPackVersion");
CREATE INDEX "ScenarioPackage_scenarioDataPackHash_idx"
  ON "ScenarioPackage"("scenarioDataPackHash");
