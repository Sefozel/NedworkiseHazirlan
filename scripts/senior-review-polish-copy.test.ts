import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calibrateSeniorShortAnswers } from "../lib/evaluation/senior-short-answer-calibration";

const candidateSource = readFileSync(
  "components/candidate/dynamic-scenario-application.tsx",
  "utf8"
);

function assertSeniorStepperLabels() {
  assert.match(candidateSource, /Kararı Sahiplenme/);
  assert.match(candidateSource, /Teknik Karar Eğilimi/);
  assert.doesNotMatch(candidateSource, /"Liderlik"/);
  assert.doesNotMatch(candidateSource, /"Liderlik Tarzı"/);
}

function assertSeniorChecklistCopy() {
  assert.match(candidateSource, /Problemi kendi cümlelerimle çerçeveledim/);
  assert.match(candidateSource, /Hangi teknik kanıta bakacağımı belirttim/);
  assert.match(candidateSource, /En az bir production riskini açıkladım/);
  assert.match(candidateSource, /Hızlı fix \/ kalıcı çözüm ayrımını yaptım/);
  assert.match(candidateSource, /Ekip standardı veya guardrail önerdim/);

  const seniorChecklistStart = candidateSource.indexOf(
    "Problemi kendi cümlelerimle çerçeveledim"
  );
  const juniorChecklistStart = candidateSource.indexOf(
    "Problemi kendi cümlelerinle anlattın"
  );
  const seniorChecklist = candidateSource.slice(
    seniorChecklistStart,
    juniorChecklistStart
  );
  assert.doesNotMatch(seniorChecklist, /Kod\/pseudo-code opsiyonel olarak eklendi/);
  assert.match(candidateSource, /Kod\/pseudo-code opsiyonel olarak eklendi/);
}

function calibrateContext(
  sector: string,
  roleFamily: string,
  rubricProfile: string,
  text: string
) {
  return calibrateSeniorShortAnswers({
    scenarioMode: "SENIOR_REVIEW_SIMULATION",
    seniority: "Senior",
    sector,
    roleFamily,
    rubricProfile,
    answers: [{ label: "Eksik veya riskli gördüğün noktalar", text }],
  });
}

function assertScenarioAwareFollowUps() {
  const saas = calibrateContext(
    "SaaS",
    "Fullstack",
    "senior-fullstack-review-state-consistency-v1",
    "Cache temizliği iyi olabilir ama frontend ve backend birlikte kontrol edilmeli."
  );
  const saasOptions = JSON.stringify(saas.suggestedMultipleChoiceFollowUps);
  assert.match(saasOptions, /Billing plan state kaydı/);
  assert.match(saasOptions, /Permission endpoint response/);
  assert.match(saasOptions, /Feature flag state/);
  assert.doesNotMatch(saasOptions, /CRM webhook/);

  const logistics = calibrateContext(
    "Logistics",
    "Backend",
    "backend-logistics-shipment-status-debugging-v1",
    "Status elle güncellenebilir ama carrier API ve route event ayrıca kontrol edilmeli."
  );
  const logisticsOptions = JSON.stringify(
    logistics.suggestedMultipleChoiceFollowUps
  );
  assert.match(logisticsOptions, /Carrier API response/);
  assert.match(logisticsOptions, /Internal shipment status kaydı/);
  assert.match(logisticsOptions, /ETA calculation input\/output/);
  assert.doesNotMatch(logisticsOptions, /CRM|subscription|Billing plan/);
}

function assertAnchorDisplayNormalization() {
  const fintech = calibrateContext(
    "Fintech",
    "Backend",
    "senior-backend-review-fintech-transaction-consistency-v1",
    "Payment callback event idempotent işlenmeli; transaction ve ledger state tutarlılığı audit log ile izlenmeli."
  );
  const fintechSignals = JSON.stringify(fintech);
  assert.match(fintechSignals, /payment callback \/ transaction event|transaction \/ ledger state consistency/);
  assert.doesNotMatch(fintechSignals, /subscription state and CRM webhook check/);

  const saas = calibrateContext(
    "SaaS",
    "Fullstack",
    "senior-fullstack-review-state-consistency-v1",
    "Billing plan source of truth olmalı; permission state ve feature flag tutarlı okunmalı."
  );
  const saasSignals = JSON.stringify(saas);
  assert.match(
    saasSignals,
    /billing plan \/ permission state consistency|source of truth for billing-permission state|source of truth \+ billing\/permission state/
  );
  assert.doesNotMatch(saasSignals, /CRM webhook/);
}

assertSeniorStepperLabels();
assertSeniorChecklistCopy();
assertScenarioAwareFollowUps();
assertAnchorDisplayNormalization();

console.log("senior-review-polish-copy: ok");
