import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import {
  dataAnalystJobPost,
  infonalJavaBackendJobPost,
  juniorDbaJobPost,
  legacyFrontendDemoJobPost,
  unityGameDeveloperJobPost,
} from "./neda-job-post-import-fixtures";

function joinedReviewFields(raw: string) {
  return analyzeJobPostText(raw).warnings.reviewFields.join(" | ");
}

const dbaReview = joinedReviewFields(juniorDbaJobPost);
assert.match(dbaReview, /Patroni\/HA/i, "DBA review should ask HA/Patroni only when relevant");
assert.match(dbaReview, /veritabanı operasyon problemi/i);

const gameReview = joinedReviewFields(unityGameDeveloperJobPost);
assert.doesNotMatch(gameReview, /Patroni|HA zorunlu|operasyon problemi/i);
assert.match(gameReview, /gameplay debugging|mobil performans/i);

const backendReview = joinedReviewFields(infonalJavaBackendJobPost);
assert.doesNotMatch(backendReview, /Patroni|HA zorunlu|operasyon problemi/i);
assert.match(backendReview, /API\/veri erişimi|hata yönetimi/i);

const frontendReview = joinedReviewFields(legacyFrontendDemoJobPost);
assert.doesNotMatch(frontendReview, /Patroni|HA zorunlu|operasyon problemi/i);
assert.match(frontendReview, /UI\/veri akışı|component state/i);

const dataReview = joinedReviewFields(dataAnalystJobPost);
assert.doesNotMatch(dataReview, /Patroni|HA zorunlu|component state|operasyon problemi/i);
assert.match(dataReview, /metrik doğrulama|veri kalitesi/i);

const wizardSource = readFileSync(
  "components/company/job-analysis/job-analysis-wizard.tsx",
  "utf8"
);
assert.match(
  wizardSource,
  /shouldAskHaRequirement\(analysis\)/,
  "HA clarification card should be guarded by current analysis"
);
assert.match(
  wizardSource,
  /scenarioFocusQuestionCopy\(analysis\)/,
  "Scenario focus question should be generated from current analysis"
);
assert.match(
  wizardSource,
  /setImportReviewAnswers\(emptyImportReviewAnswerState\(\)\)/,
  "New raw import text should reset previous clarification answers"
);

console.log("neda-job-post-import-clarification-state regression passed");
