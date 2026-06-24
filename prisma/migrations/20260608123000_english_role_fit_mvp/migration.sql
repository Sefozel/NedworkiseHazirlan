-- English Role Fit MVP configuration and candidate evidence storage.
ALTER TABLE "JobAnalysis" ADD COLUMN "englishModuleEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "JobAnalysis" ADD COLUMN "englishModuleUseCases" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "JobAnalysis" ADD COLUMN "englishModuleIntensity" TEXT NOT NULL DEFAULT 'SHORT';
ALTER TABLE "JobAnalysis" ADD COLUMN "englishScoreImpact" TEXT NOT NULL DEFAULT 'REPORT_ONLY';
ALTER TABLE "JobAnalysis" ADD COLUMN "voiceInterviewLanguageMode" TEXT NOT NULL DEFAULT 'TURKISH';

ALTER TABLE "CandidateApplication" ADD COLUMN "englishQuestionSetJson" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "CandidateApplication" ADD COLUMN "englishAnswersJson" TEXT NOT NULL DEFAULT '[]';

ALTER TABLE "Evaluation" ADD COLUMN "englishEvaluationJson" TEXT;
