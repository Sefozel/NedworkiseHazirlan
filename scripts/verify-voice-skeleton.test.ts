import assert from "node:assert/strict";
import { analyzeVerifyVoiceSession } from "../lib/verify-voice/analyzer";
import { generateVerifyVoiceQuestions } from "../lib/verify-voice/question-generator";
import { runVerifyVoiceMockSession } from "../lib/verify-voice/orchestrator";
import type { VerifyVoiceContext, VerifyVoiceTranscriptTurn } from "../lib/verify-voice/types";

function context(overrides: Partial<VerifyVoiceContext>): VerifyVoiceContext {
  return {
    candidateId: "candidate-1",
    applicationId: "application-1",
    seniority: "Senior",
    writtenEvaluationSnapshot: {
      overallFit: 91,
      segment: "A",
      evidenceConfidence: "MEDIUM",
      summary: "Aday yazılı senaryoda güçlü teknik kanıt üretti.",
    },
    ...overrides,
  };
}

function assertQuestionGeneratorFullstackSaas() {
  const questions = generateVerifyVoiceQuestions(
    context({
      roleFamily: "Fullstack",
      sector: "SaaS",
      templateId: "senior-fullstack-review-state-consistency-v1",
    })
  );
  const payload = JSON.stringify(questions);
  assert.equal(questions.length, 3);
  assert.ok(questions.some((question) => question.type === "ownership"));
  assert.ok(questions.some((question) => question.type === "evidence"));
  assert.ok(questions.some((question) => question.type === "tradeoff"));
  assert.match(payload, /billing plan|permission|source of truth/i);
}

function assertQuestionGeneratorBackendFintech() {
  const questions = generateVerifyVoiceQuestions(
    context({
      roleFamily: "Backend",
      sector: "Fintech",
      templateId: "senior-backend-review-fintech-transaction-consistency-v1",
    })
  );
  const payload = JSON.stringify(questions);
  assert.match(payload, /transaction|ledger|idempotency|Duplicate webhook/i);
}

function assertQuestionGeneratorLogistics() {
  const questions = generateVerifyVoiceQuestions(
    context({
      roleFamily: "Backend",
      sector: "Logistics",
      templateId: "backend-logistics-shipment-status-debugging-v1",
    })
  );
  const payload = JSON.stringify(questions);
  assert.match(payload, /Shipment|Carrier API|ETA|route event|event ordering/i);
}

function turn(text: string): VerifyVoiceTranscriptTurn {
  return {
    id: `turn-${text.length}`,
    speaker: "candidate",
    text,
  };
}

function assertAnalyzerWeakGeneric() {
  const verifyContext = context({
    roleFamily: "Fullstack",
    sector: "SaaS",
    templateId: "senior-fullstack-review-state-consistency-v1",
  });
  const questions = generateVerifyVoiceQuestions(verifyContext);
  const { analysis, report } = analyzeVerifyVoiceSession({
    context: verifyContext,
    questions,
    provider: "mock",
    transcript: [
      turn("Genel olarak sistemi test ederim, ekiplerle birlikte kontrol ederim ve daha dikkatli ilerlerim."),
    ],
  });
  assert.ok(["low", "needs_review"].includes(analysis.ownershipConfidence.level));
  assert.ok(analysis.openQuestions.length > 0);
  assert.ok(analysis.recommendedInterviewQuestions.length > 0);
  assert.equal(report.finalRecommendationImpact, "adds_verification_need");
}

function assertAnalyzerStrong() {
  const verifyContext = context({
    roleFamily: "Fullstack",
    sector: "SaaS",
    templateId: "senior-fullstack-review-state-consistency-v1",
  });
  const questions = generateVerifyVoiceQuestions(verifyContext);
  const { analysis, report } = analyzeVerifyVoiceSession({
    context: verifyContext,
    questions,
    provider: "mock",
    transcript: [
      turn(
        "Billing plan state source of truth olmalı. Permission endpoint API contract bunu yansıtmalı; migration/backfill sonrası correlation id ile akış izlenir, risk varsa rollback ve reconciliation çalışır."
      ),
    ],
  });
  assert.ok(["high", "medium"].includes(analysis.ownershipConfidence.level));
  assert.ok(["high", "medium"].includes(analysis.evidenceExplanation.level));
  assert.ok(analysis.verifiedStrengths.length > 0);
  assert.equal(report.status, "completed");
}

async function assertOrchestratorMockSession() {
  const session = await runVerifyVoiceMockSession({
    context: context({
      roleFamily: "Fullstack",
      sector: "SaaS",
      templateId: "senior-fullstack-review-state-consistency-v1",
    }),
    mockCandidateProfile: "strong",
  });
  assert.equal(session.status, "completed");
  assert.equal(session.provider, "mock");
  assert.ok(session.events.some((event) => event.type === "session_started"));
  assert.ok(session.events.some((event) => event.type === "question_asked"));
  assert.ok(session.events.some((event) => event.type === "session_completed"));
  assert.ok(session.transcript.length > 0);
  assert.ok(session.report);
  assert.equal("overallFit" in (session.report as object), false);
}

assertQuestionGeneratorFullstackSaas();
assertQuestionGeneratorBackendFintech();
assertQuestionGeneratorLogistics();
assertAnalyzerWeakGeneric();
assertAnalyzerStrong();
assertOrchestratorMockSession()
  .then(() => {
    console.log("verify-voice-skeleton.test.ts passed");
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
