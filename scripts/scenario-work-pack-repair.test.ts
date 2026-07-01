import assert from "node:assert/strict";
import {
  compileAiWorkPackOutput,
  generateScenarioDataPackWithRetry,
  isScenarioWorkPackGenerationFailedError,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

function genericFrontendInput() {
  return buildAiWorkPackTestInput({
    jobAnalysisId: "job_internal_dashboard_frontend",
    selectedScenarioId: "scenario_internal_dashboard_frontend",
    generationKey: "job_internal_dashboard_frontend:selected",
    roleFamily: "Frontend",
    scenarioType: "internal_tool_implementation",
    jobTitle: "Frontend Developer",
    companyContext:
      "Internal operations platform with admin dashboard screens and reusable frontend components.",
    problemContext:
      "Operations users need clearer table filters, detail panels, loading states and responsive layout behavior.",
    candidateTask:
      "React/TypeScript dashboardunda component, state, erişilebilirlik ve responsive davranış kararlarını açıklayın.",
    measuredSkillAreas: [
      "Frontend architecture",
      "Accessibility",
      "Responsive UI",
    ],
    testedSkills: [
      "React",
      "TypeScript",
      "HTML",
      "CSS",
      "Component state",
    ],
    supportingSkills: ["Design system", "Accessibility", "Form validation"],
    seniority: "Mid",
  });
}

function visualRepairOutput(): AiWorkPackOutput {
  return {
    packageTitle: "Internal dashboard frontend çalışma paketi",
    scenarioFormat: "internal_tool_implementation",
    durationMinutes: 45,
    syntheticDataNotice:
      "Tüm ekran, kullanıcı ve operasyon verileri sentetiktir.",
    candidateBrief: {
      problem:
        "Operasyon kullanıcıları filtreli liste, detay paneli ve responsive dashboard state'lerinde anlaşılabilirlik sorunu yaşıyor.",
      task:
        "Adaydan dashboard ekranı, component kararları, accessibility ve responsive state yaklaşımını materyallere dayanarak açıklaması beklenir.",
      expectedDeliverables: [
        "UI/component kararları",
        "Erişilebilirlik ve responsive state notları",
        "Form validation ve hata durumu yaklaşımı",
      ],
    },
    businessRules: [],
    artifacts: [
      {
        id: "screen_mock_1",
        type: "screen_mock",
        subtype: "operations_dashboard",
        title: "Operasyon dashboard ekranı",
        candidateDescription:
          "Filtreli liste, detay paneli, durum rozetleri ve responsive layout kararlarını gösteren sentetik ekran.",
        mimeType: "application/json",
        fileName: "operations-dashboard-screen.json",
        content: artifactContent({
          device: "desktop",
          screenName: "OperationsDashboard",
          context: "Internal operations dashboard",
          visibleElements: ["Status filter", "Search input", "Result table", "Detail panel"],
          annotations: ["Narrow screens collapse detail panel below the list."],
          problems: ["Loading, empty and validation states are inconsistent."],
          accessibilityNotes: ["Renk kodları metin etiketiyle desteklenmeli"],
        }),
        referencedEntityIds: ["tickets", "users"],
        referencedFieldIds: ["status", "priority", "owner"],
        referencedMetricIds: ["interaction_latency_ms"],
        referencedRuleIds: [],
      },
      {
        id: "component_audit_3",
        type: "component_audit",
        subtype: "dashboard_component_audit",
        title: "Dashboard component audit kartları",
        candidateDescription:
          "Filter bar, status badge ve detail drawer componentleri için karar gerektiren audit kartları.",
        mimeType: "application/json",
        fileName: "component-audit.json",
        content: artifactContent({
          componentAudits: [
            {
              componentName: "StatusFilter",
              currentVariants: ["select", "segmented control"],
              inconsistency: "Aynı status filtresi farklı ekranlarda farklı kontrolle yönetiliyor.",
              designSystemDecision: "Tek filter control pattern seçilmeli.",
              accessibilityImpact: "Screen reader sıralaması belirsiz.",
              reuseRule: "Tüm operasyon listeleri aynı filter control grubunu kullanır.",
            },
          ],
        }),
        referencedEntityIds: ["tickets"],
        referencedFieldIds: ["status"],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
      {
        id: "accessibility_issue_cards_4",
        type: "accessibility_issue_cards",
        subtype: "dashboard_accessibility_cards",
        title: "Dashboard erişilebilirlik sorun kartları",
        candidateDescription:
          "Renk, focus ve klavye kullanımını değerlendiren sentetik erişilebilirlik kartları.",
        mimeType: "application/json",
        fileName: "accessibility-cards.json",
        content: artifactContent({
          accessibilityIssues: [
            {
              issue: "Öncelik seviyesi yalnızca renk ile anlatılıyor.",
              affectedScreen: "OperationsDashboard",
              evidence: "Kırmızı/sarı/yeşil noktaların metin alternatifi yok.",
              userImpact: "Renk görme farklılığı olan kullanıcı kritik durumu ayırt edemez.",
              proposedFix: "Metin etiketi ve ikon şekli ekle.",
              severity: "medium",
            },
          ],
        }),
        referencedEntityIds: ["tickets"],
        referencedFieldIds: ["priority"],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
      {
        id: "wireframe_cards_5",
        type: "wireframe_cards",
        subtype: "detail_panel_wireframe",
        title: "Detay paneli wireframe kartları",
        candidateDescription:
          "Operasyon detay panelinin bilgi hiyerarşisini gösterir.",
        mimeType: "application/json",
        fileName: "detail-panel-wireframes.json",
        content: artifactContent({
          screenName: "OperationDetailPanel",
          layoutBlocks: ["Liste", "Detay paneli", "Aksiyon alanı"],
          hierarchyNotes: ["Detay paneli seçili satır ile senkron kalmalı"],
          frictionPoints: ["Panel açıkken liste alanı daralıyor"],
          proposedFocusAreas: ["Responsive panel davranışı", "State senkronizasyonu"],
        }),
        referencedEntityIds: ["tickets"],
        referencedFieldIds: ["status", "owner"],
        referencedMetricIds: ["interaction_latency_ms"],
        referencedRuleIds: [],
      },
      {
        id: "decision_board_6",
        type: "decision_board",
        subtype: "responsive_state_decision_board",
        title: "Responsive state karar panosu",
        candidateDescription:
          "Detail drawer, inline panel ve separate route seçeneklerini karşılaştırır.",
        mimeType: "application/json",
        fileName: "performance-decisions.json",
        content: artifactContent({
          decisionBoards: [
            {
              decision: "Dar ekranlarda detay bilgisini nasıl göstereceğiz?",
              options: ["Inline expanded row", "Drawer", "Separate detail route"],
              tradeOffs: ["Basitlik", "Odak", "Deep-link desteği"],
              recommendedDirection: "Drawer + route state",
              rationale: "Kullanıcı liste bağlamını kaybetmeden detay okuyabilir.",
            },
          ],
        }),
        referencedEntityIds: ["tickets"],
        referencedFieldIds: ["status", "priority"],
        referencedMetricIds: ["interaction_latency_ms"],
        referencedRuleIds: [],
      },
    ],
    questions: [
      {
        id: "q_ui_map_decision",
        title: "Ekran, akış ve component kararını gerekçelendir",
        phase: "implementation",
        prompt:
          "Operasyon dashboard ekranı için component, state, erişilebilirlik ve responsive kararlarını açıklayın.",
        responseMode: "ui_decision",
        requiredParts: ["component decision", "state handling", "accessibility", "performance trade-off"],
        required: true,
        estimatedMinutes: 20,
        referencedArtifactIds: ["screen_mock_1"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["frontend_component_decision", "accessibility"],
      },
      {
        id: "q_validation_performance",
        title: "Performans ve validation yaklaşımı",
        phase: "validation",
        prompt:
          "Filtre, boş sonuç, invalid status ve responsive panel edge-case'lerini test planına bağlayın.",
        responseMode: "test_plan",
        requiredParts: ["performance test", "validation", "risk"],
        required: true,
        estimatedMinutes: 12,
        referencedArtifactIds: ["screen_mock_1"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: ["performance_testing"],
      },
    ],
    ownershipPrompts: [
      {
        id: "own_ui_tradeoff",
        title: "Frontend trade-off",
        prompt:
          "İlk sürümde performans ve kullanılabilirlik arasında hangi kararı alırsınız?",
        evidenceHint: "Kararı ekran ve decision board materyallerine bağlayın.",
        relevantArtifactIds: ["screen_mock_1"],
      },
    ],
    expectedFindings: [
      {
        id: "finding_accessibility",
        description:
          "Aday renk kodlarının metin/ikon alternatifiyle desteklenmesi gerektiğini belirtir.",
        derivationMode: "explain",
        requiredArtifactIds: ["accessibility_issue_cards_4"],
        requiredFields: ["priority"],
        requiredRules: [],
        candidateVisible: false,
      },
    ],
    hiddenEvaluator: {
      strongSignals: [
        "Aday component, state ve accessibility kararını materyal kanıtına bağlar.",
        "Aday responsive state ve validation trade-off'unu açıklar.",
      ],
      weakSignals: [
        "Aday yalnızca genel UI yorumu yapar.",
        "Aday dashboard state ve component bağlamını kullanmaz.",
      ],
      disqualifyingErrors: ["Aday bankacılık veya para transferi domaini uydurur."],
    },
    allowedAssumptions: [
      "Operasyon dashboard verileri sentetiktir.",
    ],
    forbiddenConcepts: ["IBAN", "OTP", "Para transferi"],
  };
}

async function main() {
  const input = genericFrontendInput();
  const output = visualRepairOutput();
  const repaired = compileAiWorkPackOutput(input, output);
  assert.equal(repaired.validation.ok, true, repaired.validation.errors.join("; "));
  assert.equal(repaired.repairReport?.repairApplied, true);
  assert.deepEqual(repaired.repairReport?.repairedArtifactIds.sort(), [
    "accessibility_issue_cards_4",
    "component_audit_3",
    "decision_board_6",
    "wireframe_cards_5",
  ]);
  const uiSection = repaired.publicPack.answerSections.find(
    (section) => section.id === "q_ui_map_decision"
  );
  assert.ok(uiSection);
  for (const artifactId of repaired.repairReport?.repairedArtifactIds ?? []) {
    assert.ok(
      repaired.publicPack.answerSections.some((section) =>
        section.relevantArtifactIds.includes(artifactId)
      ),
      `${artifactId} was not linked to an answer section`
    );
  }

  const secondPass = compileAiWorkPackOutput(
    input,
    outputFromCompiledPack(output, repaired.publicPack.answerSections)
  );
  assert.equal(secondPass.validation.ok, true, secondPass.validation.errors.join("; "));
  assert.equal(secondPass.repairReport?.repairApplied ?? false, false);
  const allRefs = secondPass.publicPack.answerSections.flatMap(
    (section) => section.relevantArtifactIds
  );
  for (const artifactId of repaired.repairReport?.repairedArtifactIds ?? []) {
    assert.equal(
      allRefs.filter((id) => id === artifactId).length,
      1,
      `${artifactId} should not be duplicated`
    );
  }

  const alreadyValid = compileAiWorkPackOutput(
    buildAiWorkPackTestInput(),
    buildValidAiWorkPackOutput()
  );
  assert.equal(alreadyValid.validation.ok, true);
  assert.equal(alreadyValid.repairReport?.repairApplied ?? false, false);

  const missingArtifact = compileAiWorkPackOutput(input, {
    ...output,
    questions: output.questions.map((question, index) =>
      index === 0
        ? {
            ...question,
            referencedArtifactIds: ["missing_artifact"],
          }
        : question
    ),
  });
  assert.equal(missingArtifact.validation.ok, false);
  assert.equal(missingArtifact.repairReport?.repairApplied ?? false, false);
  assert.match(missingArtifact.validation.errors.join("; "), /missing_artifact/);

  let requestCount = 0;
  const generated = await generateScenarioDataPackWithRetry({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    maxGenerationDurationMs: 1_000,
    retryDelayMs: 0,
    requestWorkPack: async () => {
      requestCount += 1;
      return {
        ok: true,
        output,
        rawOutput: output,
      };
    },
  });
  assert.equal(requestCount, 1);
  assert.equal(generated.generationMetadata.source, "AI_GENERATED");
  assert.equal(generated.generationMetadata.repairApplied, true);
  assert.equal(generated.generationMetadata.generationAttempts, 1);
  assert.equal(generated.validation.ok, true, generated.validation.errors.join("; "));

  await assert.rejects(
    () =>
      generateScenarioDataPackWithRetry({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        maxGenerationDurationMs: 50,
        retryDelayMs: 0,
        maxAttempts: 1,
        requestWorkPack: async () => ({
          ok: true,
          output: {
            ...output,
            questions: output.questions.map((question, index) =>
              index === 0
                ? {
                    ...question,
                    referencedArtifactIds: ["missing_artifact"],
                  }
                : question
            ),
          },
          rawOutput: output,
        }),
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      return true;
    }
  );

  const banking = compileAiWorkPackOutput(
    buildAiWorkPackTestInput({
      roleFamily: "UX/UI Design",
      scenarioType: "Digital banking transfer flow review",
      jobTitle: "UX Designer",
      companyContext: "Digital banking mobile transfer product.",
      problemContext:
        "IBAN, tutar ve OTP adımlarında para transferi akışı kullanılabilirlik sorunu yaratıyor.",
      candidateTask: "Transfer flow ekran kararlarını değerlendir.",
      measuredSkillAreas: ["UX", "Accessibility"],
      testedSkills: ["User flow", "Figma"],
      supportingSkills: ["Design system"],
    }),
    {
      ...visualRepairOutput(),
      packageTitle: "Transfer Flow çalışma paketi",
      candidateBrief: {
        problem:
          "Mobil para transferi alıcı, tutar ve OTP onay ekranında sürtünme yaratıyor.",
        task:
          "Adaydan transfer flow ekran kararlarını ve erişilebilirlik risklerini değerlendirmesi beklenir.",
        expectedDeliverables: ["Flow kararı", "Accessibility notu"],
      },
      forbiddenConcepts: ["Gerçek müşteri IBANı"],
    }
  );
  assert.equal(banking.validation.ok, true, banking.validation.errors.join("; "));
  assert.match(JSON.stringify(banking.publicPack), /Transfer Flow|para transferi|OTP/i);

  console.log("scenario-work-pack-repair tests passed");
}

function outputFromCompiledPack(
  output: AiWorkPackOutput,
  sections: ReturnType<typeof compileAiWorkPackOutput>["publicPack"]["answerSections"]
): AiWorkPackOutput {
  return {
    ...output,
    questions: output.questions.map((question) => {
      const section = sections.find((item) => item.id === question.id);
      return section
        ? {
            ...question,
            referencedArtifactIds: section.relevantArtifactIds,
          }
        : question;
    }),
  };
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
