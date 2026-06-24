import assert from "node:assert/strict";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import {
  infonalJavaBackendJobPost,
  juniorDbaJobPost,
  unityGameDeveloperJobPost,
} from "./neda-job-post-import-fixtures";

function normalize(value: string) {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr-TR");
}

function allEvidence(analysis: ReturnType<typeof analyzeJobPostText>) {
  return [
    ...analysis.nedaSuggestionEvidence.measuredAreas,
    ...analysis.nedaSuggestionEvidence.scenarioDomains,
    ...analysis.nedaSuggestionEvidence.scenarioTypes,
    ...analysis.nedaSuggestionEvidence.interviewFocus,
  ];
}

function findEvidence(
  analysis: ReturnType<typeof analyzeJobPostText>,
  pattern: RegExp
) {
  const item = allEvidence(analysis).find((entry) => pattern.test(entry.label));
  assert.ok(item, `Expected evidence item matching ${pattern}`);
  return item;
}

function assertSnippetFromRaw(raw: string, snippet: string | null | undefined) {
  if (!snippet) return;
  assert.ok(
    normalize(raw).includes(normalize(snippet.replace(/\.\.\.$/, ""))),
    `sourceSnippet should come from raw job post: ${snippet}`
  );
}

function assertSnippetMatches(
  raw: string,
  snippet: string | null | undefined,
  pattern: RegExp,
  message: string
) {
  assertSnippetFromRaw(raw, snippet);
  assert.ok(snippet && pattern.test(snippet), message);
}

const game = analyzeJobPostText(unityGameDeveloperJobPost);
const gameEvidence = allEvidence(game);
for (const item of gameEvidence) {
  assertSnippetFromRaw(unityGameDeveloperJobPost, item.sourceSnippet);
  assert.doesNotMatch(item.sourceSnippet ?? "", /PLEASE IMPLEMENT|Kısa yazmak yeterli|İlan metniyle hızlı başla/i);
}

assertSnippetMatches(
  unityGameDeveloperJobPost,
  findEvidence(game, /Unity gameplay/i).sourceSnippet,
  /Unity|hybrid-casual mobile games/i,
  "Unity gameplay suggestion should bind to Unity responsibility"
);
assertSnippetMatches(
  unityGameDeveloperJobPost,
  findEvidence(game, /C# kod/i).sourceSnippet,
  /C#|software architecture/i,
  "C# architecture suggestion should bind to C# requirement"
);
assertSnippetMatches(
  unityGameDeveloperJobPost,
  findEvidence(game, /CPU\/GPU\/memory|Mobil performans/i).sourceSnippet,
  /CPU, GPU, and memory|profile|performance/i,
  "Performance suggestion should bind to profiling/performance evidence"
);
assertSnippetMatches(
  unityGameDeveloperJobPost,
  findEvidence(game, /Feature ownership/i).sourceSnippet,
  /Own features|implementation to release/i,
  "Feature ownership suggestion should bind to release ownership evidence"
);

const gitSourceCount = gameEvidence.filter((item) =>
  /Git|branching/.test(item.sourceSnippet ?? "")
).length;
assert.equal(gitSourceCount, 0, "Git/branching should not be copied as every suggestion source");
assert.equal(game.technologyGroups.supportingTools.sourceSnippet, "- Experience with Git and modern branching workflows.");

const backend = analyzeJobPostText(infonalJavaBackendJobPost);
assertSnippetMatches(
  infonalJavaBackendJobPost,
  findEvidence(backend, /Spring Boot/i).sourceSnippet,
  /Spring Boot|Spring Data JPA|REST API/i,
  "Backend scenario domain should bind to Spring/JPA/REST evidence"
);
assertSnippetMatches(
  infonalJavaBackendJobPost,
  findEvidence(backend, /SQL|NoSQL/i).sourceSnippet,
  /SQL|NoSQL|PostgreSQL|MySQL|MongoDB/i,
  "Backend data-access domain should bind to DB evidence"
);
assert.doesNotMatch(
  backend.nedaSuggestions.scenarioDomains.sourceSnippet ?? "",
  /React|Angular|Vue/i,
  "Backend field-level scenario source should not bind to adjacent frontend technologies"
);

const dba = analyzeJobPostText(juniorDbaJobPost);
assertSnippetMatches(
  juniorDbaJobPost,
  findEvidence(dba, /Patroni|Replication/i).sourceSnippet,
  /Patroni|replication|high availability/i,
  "DBA Patroni/replication suggestion should bind to DBA evidence"
);

console.log("neda-job-post-import-evidence-binding regression passed");
