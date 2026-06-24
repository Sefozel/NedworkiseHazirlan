-- RedefineTables
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SkillAreaScore" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "evaluationId" TEXT NOT NULL,
    "skillAreaId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "confidence" TEXT NOT NULL DEFAULT 'LOW',
    "evidenceNote" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "SkillAreaScore_evaluationId_fkey" FOREIGN KEY ("evaluationId") REFERENCES "Evaluation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SkillAreaScore_skillAreaId_fkey" FOREIGN KEY ("skillAreaId") REFERENCES "SkillArea" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_SkillAreaScore" ("evaluationId", "id", "score", "skillAreaId") SELECT "evaluationId", "id", "score", "skillAreaId" FROM "SkillAreaScore";
DROP TABLE "SkillAreaScore";
ALTER TABLE "new_SkillAreaScore" RENAME TO "SkillAreaScore";
CREATE UNIQUE INDEX "SkillAreaScore_evaluationId_skillAreaId_key" ON "SkillAreaScore"("evaluationId", "skillAreaId");
PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
