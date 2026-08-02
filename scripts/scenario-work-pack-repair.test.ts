import assert from "node:assert/strict";
import {
  CandidateEvidencePlanValidationError,
  compileAiWorkPackOutput,
  generateScenarioDataPackWithRetry,
  isScenarioWorkPackGenerationFailedError,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  assertNoGenerationContractMutationPayload,
  isGenerationContractIdentityError,
} from "../lib/generation-contract-snapshot";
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
        assessmentRole: "current_state_evidence",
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
          problems: [],
          accessibilityNotes: [],
        }),
        referencedEntityIds: ["tickets", "users"],
        referencedFieldIds: ["status", "priority", "owner"],
        referencedMetricIds: ["interaction_latency_ms"],
        referencedRuleIds: [],
      },
      {
        id: "component_audit_3",
        type: "component_audit",
        assessmentRole: "current_state_evidence",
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
              inconsistency: null,
              designSystemDecision: null,
              accessibilityImpact: null,
              reuseRule: null,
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
        type: "screen_mock",
        assessmentRole: "current_state_evidence",
        subtype: "dashboard_accessibility_cards",
        title: "Dashboard erişilebilirlik sorun kartları",
        candidateDescription:
          "Renk, focus ve klavye kullanımını değerlendiren sentetik erişilebilirlik kartları.",
        mimeType: "application/json",
        fileName: "accessibility-cards.json",
        content: artifactContent({
          device: "desktop",
          screenName: "OperationsDashboard accessibility snapshot",
          context: "Mevcut DOM ve görsel durum kaydı",
          visibleElements: [
            "Priority indicator: red dot",
            "Computed accessible label: empty",
          ],
          annotations: ["aria-label=empty"],
        }),
        referencedEntityIds: ["tickets"],
        referencedFieldIds: ["priority"],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
      {
        id: "wireframe_cards_5",
        type: "wireframe_cards",
        assessmentRole: "current_state_evidence",
        subtype: "detail_panel_wireframe",
        title: "Detay paneli wireframe kartları",
        candidateDescription:
          "Operasyon detay panelinin bilgi hiyerarşisini gösterir.",
        mimeType: "application/json",
        fileName: "detail-panel-wireframes.json",
        content: artifactContent({
          screenName: "OperationDetailPanel",
          layoutBlocks: ["Liste", "Detay paneli", "Aksiyon alanı"],
          hierarchyNotes: [],
          frictionPoints: [],
          proposedFocusAreas: [],
        }),
        referencedEntityIds: ["tickets"],
        referencedFieldIds: ["status", "owner"],
        referencedMetricIds: ["interaction_latency_ms"],
        referencedRuleIds: [],
      },
      {
        id: "decision_board_6",
        type: "flow_map",
        assessmentRole: "current_state_evidence",
        subtype: "responsive_state_decision_board",
        title: "Responsive state karar panosu",
        candidateDescription:
          "Detail drawer, inline panel ve separate route seçeneklerini karşılaştırır.",
        mimeType: "application/json",
        fileName: "performance-decisions.json",
        content: artifactContent({
          flowSteps: ["Select row", "Open current detail surface", "Return to list"],
          flowEdges: ["row:selected -> detail:open"],
          branchStates: ["desktop:inline", "tablet:drawer"],
          breakpoints: ["768px"],
          platformDifferences: ["Desktop inline; tablet drawer"],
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
        rubricCriteria: [
          {
            id: "criterion_ui_component_decision",
            capabilityId: "frontend_component_decision",
            evidenceRefs: [
              { artifactId: "screen_mock_1", fieldId: "visibleElements" },
            ],
            strongSignal:
              "Aday görünür ekran öğelerine dayanarak component ve responsive state kararını gerekçelendirir.",
            weakSignal:
              "Aday ekran öğelerini listeler fakat component sınırlarını ve state davranışını açıklamaz.",
            disqualifyingError:
              "Aday materyal dışı bir dashboard yapısını doğrulanmış mevcut davranış olarak sunar.",
          },
        ],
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
        rubricCriteria: [
          {
            id: "criterion_performance_validation",
            capabilityId: "performance_testing",
            evidenceRefs: [
              { artifactId: "screen_mock_1", fieldId: "annotations" },
            ],
            strongSignal:
              "Aday dar ekran davranışı anotasyonundan ölçülebilir responsive ve performans testleri türetir.",
            weakSignal:
              "Aday genel test başlıkları verir fakat anotasyondaki dar ekran davranışına bağlamaz.",
            disqualifyingError:
              "Aday çalıştırılmamış ölçümleri kesin performans sonucu olarak raporlar.",
          },
        ],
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
        requiredEvidenceRefs: [
          {
            artifactId: "accessibility_issue_cards_4",
            fieldId: "visibleElements",
          },
          {
            artifactId: "accessibility_issue_cards_4",
            fieldId: "annotations",
          },
        ],
        requiredRuleIds: [],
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

function domainIdentityLikeRepairOutput(): AiWorkPackOutput {
  const output = structuredClone(buildValidAiWorkPackOutput());
  const apiArtifact = output.artifacts.find(
    (artifact) => artifact.id === "art_api_contract"
  );
  assert.ok(apiArtifact);
  apiArtifact.content.requestSchema = JSON.stringify({
    generationContractVersion: "domain-api-version",
    contractIdentity: { example: "candidate-visible API sample" },
  });
  apiArtifact.content.successResponseSchema = JSON.stringify({
    sourceIdentities: ["domain-source-a"],
    conflicts: ["domain-conflict-example"],
  });
  const sourceArtifactId = "art_domain_identity_source";
  const sourceArtifact: AiWorkPackOutput["artifacts"][number] = {
    id: sourceArtifactId,
    type: "source_code",
    assessmentRole: "current_state_evidence",
    subtype: "domain_contract_example",
    title: "Domain API contract source example",
    candidateDescription:
      "An ordinary generated TypeScript example whose domain field names resemble generation identity metadata.",
    mimeType: "text/typescript",
    fileName: "domain-contract-example.ts",
    content: artifactContent({
      language: "typescript",
      code: [
        "const generationContractVersion = 'domain-code-v1';",
        "const runtimeConfiguration = {",
        "  sourceIdentities: ['domain-source-a'],",
        "  conflicts: ['domain-conflict-example'],",
        "};",
        "const contractIdentity = { generationContractVersion, runtimeConfiguration };",
        "const documentSample = { conflicts: [], sourceIdentities: [] };",
      ].join("\n"),
      notes: [],
    }),
    referencedEntityIds: [],
    referencedFieldIds: [
      "generationContractVersion",
      "contractIdentity",
      "sourceIdentities",
      "conflicts",
    ],
    referencedMetricIds: [],
    referencedRuleIds: [],
  };
  const removedArtifactIds = new Set([
    "art_db_schema",
    "art_ui_states",
  ]);
  return {
    ...output,
    artifacts: [
      ...output.artifacts.filter(
        (artifact) => !removedArtifactIds.has(artifact.id)
      ),
      sourceArtifact,
    ],
    questions: output.questions.map((question) => {
      if (question.id === "q_api_design") {
        return {
          ...question,
          referencedArtifactIds:
            question.referencedArtifactIds.filter(
              (artifactId) => artifactId !== "art_db_schema"
            ),
        };
      }
      return question.id === "q_ui_flow"
        ? {
            ...question,
            title: "Review the domain contract source example",
            prompt:
              "Review the supplied TypeScript example and cite its ordinary domain fields.",
            responseMode: "code_and_explanation" as const,
            requiredParts: [
              "code evidence",
              "domain configuration",
              "conflict handling",
              "validation step",
            ],
            referencedArtifactIds: [sourceArtifactId],
            rubricCriteria: question.rubricCriteria.map(
              (criterion) => ({
                ...criterion,
                evidenceRefs: [
                  {
                    artifactId: sourceArtifactId,
                    fieldId: "code",
                  },
                ],
              })
            ),
          }
        : question;
    }),
    ownershipPrompts: output.ownershipPrompts.map((prompt) => ({
      ...prompt,
      relevantArtifactIds: prompt.relevantArtifactIds
        .filter((artifactId) => artifactId !== "art_db_schema")
        .map((artifactId) =>
          artifactId === "art_ui_states"
            ? sourceArtifactId
            : artifactId
        ),
    })),
  };
}

async function main() {
  for (const protectedOwner of [
    "generationContract",
    "generationContractSnapshot",
    "contractIdentity",
    "currentSourceIdentities",
    "currentJobFacts",
    "approvedPlan",
    "selectedScenarioFacts",
    "policyBindings",
    "deterministicDerivations",
    "unresolvedSourceStates",
    "securityAndVisibilityBindings",
    "excludedData",
  ]) {
    assert.throws(
      () =>
        assertNoGenerationContractMutationPayload({
          issueOwnedFragments: {
            [protectedOwner]: { attempted: true },
          },
        }),
      (error: unknown) =>
        isGenerationContractIdentityError(error) &&
        error.code ===
          "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED",
      `${protectedOwner} must never be replaceable through a repair owner.`
    );
  }
  assert.doesNotThrow(() =>
    assertNoGenerationContractMutationPayload({
      issueOwnedFragments: {
        artifacts: [
          {
            content: {
              approvedPlan:
                "A domain artifact field, not generation-contract ownership.",
            },
          },
        ],
      },
    })
  );

  const input = genericFrontendInput();
  const output = visualRepairOutput();
  const unusedArtifactIds = [
    "accessibility_issue_cards_4",
    "component_audit_3",
    "decision_board_6",
    "wireframe_cards_5",
  ];
  assert.throws(
    () => compileAiWorkPackOutput(input, output),
    (error) => {
      assert.ok(error instanceof CandidateEvidencePlanValidationError);
      assert.ok(
        error.issues.some(
          (issue) =>
            issue.code === "ARTIFACT_SUPPORTING_EVIDENCE_NOT_JUSTIFIED" ||
            issue.code === "ARTIFACT_UNIQUE_EVIDENCE_CONTRIBUTION_MISSING"
        )
      );
      assert.ok(
        error.issues.some((issue) =>
          unusedArtifactIds.includes(issue.artifactId ?? "")
        )
      );
      return true;
    },
    "unused/repeated material must fail evidence planning instead of being linked mechanically"
  );

  const validInput = buildAiWorkPackTestInput();
  const validOutput = buildValidAiWorkPackOutput();
  const alreadyValid = compileAiWorkPackOutput(validInput, validOutput);
  assert.equal(alreadyValid.validation.ok, true);
  assert.equal(alreadyValid.repairReport?.repairApplied ?? false, false);

  const staleMembership = compileAiWorkPackOutput(validInput, {
    ...validOutput,
    questions: validOutput.questions.map((question, index) =>
      index === 0
        ? {
            ...question,
            referencedArtifactIds: ["missing_artifact"],
          }
        : question
    ),
  });
  assert.equal(staleMembership.validation.ok, false);
  assert.match(
    staleMembership.validation.errors.join("; "),
    /references missing artifact missing_artifact/,
    "stale provider membership must remain a blocking validation error"
  );
  assert.equal(
    staleMembership.publicPack.answerSections[0]?.relevantArtifactIds.includes(
      "missing_artifact"
    ),
    false,
    "candidate output must not expose stale non-evidence membership"
  );

  let requestCount = 0;
  const requestPolicies: Array<{
    model: string;
    reasoningEffort: string;
    repair: boolean;
    providerMode: string;
    providerUrl: string;
  }> = [];
  await assert.rejects(
    () =>
      generateScenarioDataPackWithRetry({
        input,
        env: {
          NODE_ENV: "test",
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
          NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
          NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL:
            "http://127.0.0.1:43126/v1/responses",
          ENABLE_AI_DEBUG_PAYLOADS: "false",
        },
        cacheEnabled: false,
        maxGenerationDurationMs: 1_000,
        retryDelayMs: 0,
        maxAttempts: 3,
        requestWorkPack: async (options) => {
          requestCount += 1;
          requestPolicies.push({
            model: options.model,
            reasoningEffort: options.reasoningEffort,
            repair: Boolean(
              options.repairPatchContract || options.repairInstructions?.length
            ),
            providerMode: options.providerEndpoint.mode,
            providerUrl: options.providerEndpoint.url,
          });
          return { ok: true, output, rawOutput: output };
        },
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.phase, "validation");
      assert.equal(error.retryable, false);
      return true;
    }
  );
  assert.equal(requestCount, 2, "one initial call plus one shared repair call");
  assert.deepEqual(requestPolicies, [
    {
      model: "gpt-5.6-terra",
      reasoningEffort: "medium",
      repair: false,
      providerMode: "loopback_test",
      providerUrl: "http://127.0.0.1:43126/v1/responses",
    },
    {
      model: "gpt-5.6-terra",
      reasoningEffort: "medium",
      repair: true,
      providerMode: "loopback_test",
      providerUrl: "http://127.0.0.1:43126/v1/responses",
    },
  ]);

  const domainRepairOutput = domainIdentityLikeRepairOutput();
  const domainRepairSource = structuredClone(domainRepairOutput);
  domainRepairSource.questions[0] = {
    ...domainRepairSource.questions[0]!,
    referencedArtifactIds: ["missing_artifact"],
  };
  let domainRepairRequestCount = 0;
  const domainRepairResult = await generateScenarioDataPackWithRetry({
    input: validInput,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
      ENABLE_AI_DEBUG_PAYLOADS: "false",
    },
    cacheEnabled: false,
    maxGenerationDurationMs: 1_000,
    retryDelayMs: 0,
    maxAttempts: 3,
    requestWorkPack: async () => {
      domainRepairRequestCount += 1;
      const repairOutput =
        domainRepairRequestCount === 1
          ? domainRepairSource
          : domainRepairOutput;
      return {
        ok: true,
        output: repairOutput,
        rawOutput: repairOutput,
      };
    },
  });
  assert.equal(domainRepairRequestCount, 2);
  assert.equal(
    domainRepairResult.validation.ok,
    true,
    domainRepairResult.validation.errors.join("; ")
  );
  const repairedDomainContent = JSON.stringify(
    domainRepairResult.publicPack.artifacts
  );
  for (const domainFieldName of [
    "generationContractVersion",
    "contractIdentity",
    "sourceIdentities",
    "conflicts",
  ]) {
    assert.match(
      repairedDomainContent,
      new RegExp(domainFieldName),
      `${domainFieldName} must survive the production repair parse/merge path as ordinary artifact content.`
    );
  }

  let mutationRequestCount = 0;
  await assert.rejects(
    () =>
      generateScenarioDataPackWithRetry({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
          ENABLE_AI_DEBUG_PAYLOADS: "false",
        },
        cacheEnabled: false,
        maxGenerationDurationMs: 1_000,
        retryDelayMs: 0,
        maxAttempts: 3,
        requestWorkPack: async () => {
          mutationRequestCount += 1;
          const repairOutput =
            mutationRequestCount === 1
              ? output
              : {
                  ...output,
                  generationContractSnapshotHash:
                    "provider-must-not-mutate-contract",
                };
          return {
            ok: true,
            output: repairOutput,
            rawOutput: repairOutput,
          };
        },
      }),
    (error) => {
      assert.equal(isGenerationContractIdentityError(error), true);
      if (!isGenerationContractIdentityError(error)) return false;
      assert.equal(
        error.code,
        "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED"
      );
      return true;
    },
    "repair payloads must not include generation-contract-owned fields"
  );
  assert.equal(
    mutationRequestCount,
    2,
    "mutation guard must run on the bounded repair response"
  );

  let ownerMutationRequestCount = 0;
  await assert.rejects(
    () =>
      generateScenarioDataPackWithRetry({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
          ENABLE_AI_DEBUG_PAYLOADS: "false",
        },
        cacheEnabled: false,
        maxGenerationDurationMs: 1_000,
        retryDelayMs: 0,
        maxAttempts: 3,
        requestWorkPack: async () => {
          ownerMutationRequestCount += 1;
          const repairOutput =
            ownerMutationRequestCount === 1
              ? output
              : {
                  ...output,
                  issueOwnedFragments: {
                    currentSourceIdentities: {
                      jobAnalysisId: "provider-must-not-rebind-job",
                    },
                    policyBindings: {
                      scenarioWorkPackVersion:
                        "provider-must-not-rebind-policy",
                    },
                    unresolvedSourceStates: {
                      conflicts: ["provider-must-not-rebind-conflicts"],
                    },
                  },
                };
          return {
            ok: true,
            output: repairOutput,
            rawOutput: repairOutput,
          };
        },
      }),
    (error) => {
      assert.equal(isGenerationContractIdentityError(error), true);
      if (!isGenerationContractIdentityError(error)) return false;
      assert.equal(
        error.code,
        "GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED"
      );
      return true;
    },
    "production repair must reject source, policy and conflict owner replacement"
  );
  assert.equal(
    ownerMutationRequestCount,
    2,
    "owner mutation protection must run on the production repair response"
  );

  console.log("scenario-work-pack-repair tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
