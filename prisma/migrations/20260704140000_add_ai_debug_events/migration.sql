-- Additive debug-event storage for AI Payload Inspector.
-- This table is intentionally relation-light so debug logging cannot block
-- package publication if related rows are deleted or created in a different step.

CREATE TABLE "AiDebugEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "eventId" TEXT NOT NULL,
  "jobAnalysisId" TEXT,
  "draftAnalysisId" TEXT,
  "scenarioSuggestionId" TEXT,
  "scenarioPackageId" TEXT,
  "generationKey" TEXT,
  "stage" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT,
  "status" TEXT NOT NULL,
  "requestPayloadJson" TEXT,
  "requestMessagesJson" TEXT,
  "responseRawJson" TEXT,
  "responseParsedJson" TEXT,
  "normalizedOutputJson" TEXT,
  "openaiRequestJson" TEXT,
  "openaiResponseJson" TEXT,
  "systemOutputJson" TEXT,
  "errorJson" TEXT,
  "metadataJson" TEXT,
  "eventJson" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" DATETIME,
  "durationMs" INTEGER,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "AiDebugEvent_eventId_key" ON "AiDebugEvent"("eventId");
CREATE INDEX "AiDebugEvent_jobAnalysisId_idx" ON "AiDebugEvent"("jobAnalysisId");
CREATE INDEX "AiDebugEvent_draftAnalysisId_idx" ON "AiDebugEvent"("draftAnalysisId");
CREATE INDEX "AiDebugEvent_scenarioSuggestionId_idx" ON "AiDebugEvent"("scenarioSuggestionId");
CREATE INDEX "AiDebugEvent_scenarioPackageId_idx" ON "AiDebugEvent"("scenarioPackageId");
CREATE INDEX "AiDebugEvent_generationKey_idx" ON "AiDebugEvent"("generationKey");
CREATE INDEX "AiDebugEvent_stage_status_idx" ON "AiDebugEvent"("stage", "status");
CREATE INDEX "AiDebugEvent_createdAt_idx" ON "AiDebugEvent"("createdAt");
