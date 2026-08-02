import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  CompanyWorkPackBlockedView,
  CompanyWorkPackDegradedView,
  WorkPackDiagnosticsSnapshot,
} from "../lib/work-pack-diagnostics";

const result: CompanyWorkPackDegradedView = {
  status: "DEGRADED_UNREPAIRED",
  workPackBuilt: true,
  candidateSafePreviewBuilt: true,
  candidatePublishable: false,
  automatedEvaluationEnabled: false,
  scenarioPackageReady: false,
  initialAiOutputAvailable: true,
  repairAttempted: true,
  repairResponseAvailable: true,
  repairApplied: true,
  repairProgress: "PARTIAL",
  finalPreviewAvailable: true,
  originalIssueCount: 4,
  resolvedIssueCount: 1,
  remainingIssueCount: 3,
  introducedIssueCount: 0,
  remainingIssueCodes: [
    "EVALUATOR_RUBRIC_CAPABILITY_MISMATCH",
    "EVALUATOR_RUBRIC_CONTRADICTION",
    "EVALUATOR_REPAIR_NO_PROGRESS",
  ],
  issues: [
    {
      originStage: "AI_GENERATION",
      detectedStage: "CANDIDATE_SAFETY_VALIDATION",
      code: "CANDIDATE_ARTIFACT_FIELD_NOT_ALLOWED",
      severity: "fatal",
      message: "Yasak candidate artifact alanı repair ile temizlendi.",
      resolved: true,
      resolutionStage: "AI_REPAIR",
    },
    {
      originStage: "AI_GENERATION",
      detectedStage: "DETERMINISTIC_EVALUATOR_VALIDATION",
      code: "EVALUATOR_RUBRIC_CAPABILITY_MISMATCH",
      severity: "warning",
      message: "Soru ölçüm sözleşmesiyle rubric kriteri uyuşmuyor.",
      resolved: false,
      resolutionStage: null,
    },
    {
      originStage: "VALIDATOR_RULE",
      detectedStage: "DETERMINISTIC_EVALUATOR_VALIDATION",
      code: "EVALUATOR_RUBRIC_CONTRADICTION",
      severity: "warning",
      message: "Evaluator sinyalleri validator tarafından çelişkili bulundu.",
      resolved: false,
      resolutionStage: null,
    },
    {
      originStage: "AI_REPAIR",
      detectedStage: "FINAL_VALIDATION",
      code: "EVALUATOR_REPAIR_NO_PROGRESS",
      severity: "warning",
      message: "Repair hedef sorunlarda ilerleme sağlamadı.",
      resolved: false,
      resolutionStage: null,
    },
  ],
  timeline: [
    {
      stage: "AI_GENERATION",
      status: "completed",
      label: "AI üretimi",
      summary: "İlk AI çıktısı alındı.",
    },
    {
      stage: "DETERMINISTIC_EVALUATOR_VALIDATION",
      status: "warning",
      label: "Evaluator kontrolü",
      summary: "Semantik evaluator sorunları bulundu.",
    },
    {
      stage: "FINAL_VALIDATION",
      status: "warning",
      label: "Final kontrol",
      summary: "Evaluator sorunları devam ediyor.",
    },
    {
      stage: "PREVIEW",
      status: "completed",
      label: "Önizleme sonucu",
      summary: "Candidate-safe önizleme hazır.",
    },
  ],
  preview: {
    version: "work-pack-degraded-preview-v1",
    title: "Rıhtım değişikliği akışında kalıcı doğrulama tasarımı",
    durationMinutes: 45,
    syntheticDataNotice: "Tüm veriler sentetiktir.",
    candidateBrief: {
      problem: "UI bazen eski rıhtım değerini gösteriyor.",
      task: "Kanıtları inceleyerek kalıcı doğrulama yaklaşımı tasarlayın.",
      expectedDeliverables: ["Debug planı"],
    },
    artifacts: [
      {
        id: "artifact_logs_1",
        type: "observability",
        subtype: "logs",
        title: "Akış logları",
        description: "Candidate-safe API ve WebSocket logları.",
        languageOrFormat: "json",
        downloadable: false,
        candidateVisible: true,
        evidenceTier: "core",
        content: { logLines: [{ message: "berth.updated" }] },
      },
    ],
    questions: [
      {
        id: "q3",
        title: "Kalıcı doğrulama",
        prompt: "Hangi olay sinyali assertion için kullanılmalıdır?",
        responseMode: "diagnosis_and_recommendation",
        expectedResponseParts: ["Sinyal", "Gerekçe"],
        relevantArtifactIds: ["artifact_logs_1"],
        required: true,
        estimatedMinutes: 10,
      },
    ],
    ownershipPrompts: [],
  },
};

const blockedResult: CompanyWorkPackBlockedView = {
  status: "BLOCKED_UNSAFE",
  workPackBuilt: true,
  candidateSafePreviewBuilt: false,
  candidatePublishable: false,
  automatedEvaluationEnabled: false,
  scenarioPackageReady: false,
  initialAiOutputAvailable: true,
  repairAttempted: true,
  repairResponseAvailable: true,
  repairApplied: true,
  repairProgress: "PARTIAL",
  finalPreviewAvailable: false,
  originalIssueCount: 2,
  resolvedIssueCount: 1,
  remainingIssueCount: 1,
  introducedIssueCount: 0,
  remainingIssueCodes: ["CANDIDATE_ARTIFACT_HIDDEN_FINDING_OVERLAP"],
  issues: [result.issues[0], result.issues[1]],
  timeline: result.timeline,
  previewFailureReason:
    "Candidate safety validation sonrasında güvenli projection oluşturulamadı.",
};

const redactedResult: CompanyWorkPackDegradedView = {
  ...result,
  resolvedIssueCount: 4,
  remainingIssueCount: 2,
  previewRedactionCount: 1,
  previewRedactions: [
    {
      artifactId: "art-3",
      field: "candidateDescription",
      reasonCode: "CANDIDATE_ARTIFACT_ANSWER_LEAKAGE",
      artifactTitle: "Sepet API sözleşmesinin mevcut hali",
    },
  ],
  preview: {
    ...result.preview,
    artifacts: [
      {
        id: "art-3",
        type: "api",
        subtype: "api_contract",
        title: "Sepet API sözleşmesinin mevcut hali",
        languageOrFormat: "text/plain",
        downloadable: true,
        candidateVisible: true,
        evidenceTier: "core",
        content: { method: "GET", path: "/api/cart" },
      },
    ],
  },
};

async function main() {
  (globalThis as typeof globalThis & { React: typeof React }).React = React;
  const { WorkPackDegradedPreviewPanel } = await import(
    "../components/company/job-analysis/scenario-suggestions-section"
  );
  const { AdminWorkPackDiagnosticsSummary } = await import(
    "../components/admin/ai-payload-inspector"
  );
  const html = renderToStaticMarkup(
    <WorkPackDegradedPreviewPanel result={result} />
  );

  assert.match(html, /Final status: DEGRADED_UNREPAIRED/);
  assert.match(html, /Problem origin:/);
  assert.match(html, /AI üretimi/);
  assert.match(html, /Validator kuralı/);
  assert.match(html, /Detected step:/);
  assert.match(html, /AI repair 1 sorunu düzeltti/);
  assert.match(html, /3 sorun kaldı/);
  assert.match(html, /Repair progress/);
  assert.match(html, /PARTIAL/);
  assert.match(html, /Düzeltilen issue/);
  assert.match(html, /1 resolved \/ 3 unresolved/);
  assert.match(html, /Önizleme kullanılabilir/);
  assert.match(html, /Candidate-safe materyal önizlemesi/);
  assert.match(html, /Akış logları/);
  assert.match(html, /Kalıcı doğrulama/);
  assert.doesNotMatch(html, /questions\[q3\]|hiddenEvaluator|expectedFindings/);

  const blockedHtml = renderToStaticMarkup(
    <WorkPackDegradedPreviewPanel result={blockedResult} />
  );
  assert.match(blockedHtml, /Final status: BLOCKED_UNSAFE/);
  assert.match(blockedHtml, /1 sorun düzeltildi; 1 hard sorun kaldı/);
  assert.match(blockedHtml, /Candidate safety validation/);
  assert.match(blockedHtml, /PARTIAL/);
  assert.doesNotMatch(blockedHtml, /Candidate-safe materyal önizlemesi/);

  const redactedHtml = renderToStaticMarkup(
    <WorkPackDegradedPreviewPanel result={redactedResult} />
  );
  assert.match(redactedHtml, /güvenli ham içerik önizlemesi hazırlandı/);
  assert.match(redactedHtml, /1 materyal açıklamasındaki/);
  assert.match(redactedHtml, /Gizlenen açıklama/);
  assert.match(redactedHtml, /Sepet API sözleşmesinin mevcut hali/);
  assert.match(
    redactedHtml,
    /Materyal açıklaması güvenlik kontrolü nedeniyle bu önizlemede gizlendi/
  );
  assert.match(redactedHtml, /Aday yayını ve otomatik değerlendirme kapalı/);
  assert.doesNotMatch(
    redactedHtml,
    /artifacts\[art-3\]|Sözleşme doğru veriyi nasıl döndürdüğünü/
  );

  const adminDiagnostics = {
    outcome: "DEGRADED_UNREPAIRED",
    issues: [
      {
        originStage: "AI_GENERATION",
        detectedStage: "FINAL_VALIDATION",
        code: "CANDIDATE_ARTIFACT_ANSWER_LEAKAGE",
        severity: "fatal",
        target: "artifacts[art-3].candidateDescription",
        message: "Candidate artifact supplies an answer class.",
        resolved: false,
        resolutionStage: null,
        resolutionSummary: null,
        previewRedacted: true,
      },
    ],
    originalIssues: [],
    resolvedIssues: [],
    remainingIssues: [],
    introducedIssues: [],
    timeline: [],
    initialOutputAvailable: true,
    repairAttempted: true,
    repairResponseAvailable: true,
    repairApplied: false,
    repairProgress: "PARTIAL",
    finalPreviewAvailable: true,
    originalIssueCount: 6,
    resolvedIssueCount: 4,
    remainingIssueCount: 2,
    introducedIssueCount: 0,
    remainingIssueCodes: ["CANDIDATE_ARTIFACT_ANSWER_LEAKAGE"],
    candidateSafePreviewBuilt: true,
    candidatePublishable: false,
    automatedEvaluationEnabled: false,
    scenarioPackageReady: false,
    previewRedactionCount: 1,
    previewRedactions: redactedResult.previewRedactions ?? [],
    presentationRepairAttempts: [
      {
        artifactId: "art-3",
        field: "candidateDescription",
        expectedOriginalTextHash: "before-hash",
        actualOriginalTextHash: "before-hash",
        replacementTextHash: "after-hash",
        initialText:
          "Sözleşme doğru veriyi nasıl döndürdüğünü gösterir; çözüm önermez.",
        repairReplacement: "Aynı yönlendirici metin",
        validationResult: "REJECTED",
        repairApplied: false,
        rejectionReason: "Replacement failed the answer-leakage gate.",
        redactedInCompanyPreview: true,
      },
    ],
    previewFailureReason: null,
    stages: { finalUsedPreviewOutput: redactedResult.preview },
  } satisfies WorkPackDiagnosticsSnapshot;
  const adminHtml = renderToStaticMarkup(
    <AdminWorkPackDiagnosticsSummary diagnostics={adminDiagnostics} />
  );
  assert.match(adminHtml, /art-3/);
  assert.match(adminHtml, /candidateDescription/);
  assert.match(adminHtml, /Sözleşme doğru veriyi nasıl döndürdüğünü/);
  assert.match(adminHtml, /Aynı yönlendirici metin/);
  assert.match(adminHtml, /REJECTED/);
  assert.match(adminHtml, /Redaction: yes/);
  assert.match(adminHtml, /CANDIDATE_ARTIFACT_ANSWER_LEAKAGE/);

  console.log("Degraded Work-pack company warning UI test passed");
}

void main();
