ALTER TABLE "ScenarioSuggestion" ADD COLUMN "scenarioMode" TEXT NOT NULL DEFAULT 'STANDARD_SCENARIO';
ALTER TABLE "ScenarioSuggestion" ADD COLUMN "seniorReviewCaseJson" TEXT;

ALTER TABLE "ScenarioPackage" ADD COLUMN "scenarioMode" TEXT NOT NULL DEFAULT 'STANDARD_SCENARIO';
ALTER TABLE "ScenarioPackage" ADD COLUMN "seniorReviewCaseJson" TEXT;
