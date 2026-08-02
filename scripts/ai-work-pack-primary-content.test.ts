import assert from "node:assert/strict";
import { getAiPromptRegistry } from "../lib/admin/ai-prompt-registry";
import {
  AI_ARTIFACT_GENERATOR_VERSION,
  AI_SCENARIO_WORK_PACK_PROMPT_VERSION,
  AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
  ArtifactPrimaryContentValidationError,
  applyAiWorkPackQuestionEvidenceClosure,
  buildAiWorkPackPrimaryContentRepairInstructions,
  buildAiWorkPackPrompt,
  canonicalizeAiWorkPackLogicalEvidence,
  compileAiWorkPackOutput,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  resolveScenarioWorkPackContractVersions,
  validateAiWorkPackCandidateArtifactBoundary,
  validateAiWorkPackPrimaryContent,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  artifactContent,
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";
import { ARTIFACT_PLANNER_VERSION } from "../lib/scenario-work-pack";

const observedStates = [
  {
    state: "Web - Talep alındı",
    behavior: "Talep özeti web zaman çizelgesinde görünüyor.",
    trigger: "Web formu gönderildiğinde",
  },
  {
    state: "Mobil - Talep alındı",
    behavior: "Talep özeti mobil durum ekranında görünüyor.",
    trigger: "Mobil form gönderildiğinde",
  },
  {
    state: "Web - Evrak bekleniyor",
    behavior: "Eksik evrak bilgisi web zaman çizelgesinde gösteriliyor.",
    trigger: "Evrak kontrolü eksik sonuçlandığında",
  },
  {
    state: "Mobil - Evrak bekleniyor",
    behavior: "Eksik evrak bilgisi mobil durum ekranında gösteriliyor.",
    trigger: "Evrak kontrolü eksik sonuçlandığında",
  },
  {
    state: "Web - Sonuçlandı",
    behavior: "Tamamlanan talep web geçmişinde sonuçlandı olarak görünüyor.",
    trigger: "İnceleme tamamlandığında",
  },
  {
    state: "Mobil - Sonuçlandı",
    behavior: "Tamamlanan talep mobil geçmişte sonuçlandı olarak görünüyor.",
    trigger: "İnceleme tamamlandığında",
  },
] as const;

const canonicalCards = observedStates.map((state) => ({
  stateName: state.state,
  platform: state.state.startsWith("Web") ? "Web" : "Mobil",
  currentBehavior: `${state.behavior} Tetikleyici: ${state.trigger}.`,
  issue: null,
  userImpact: null,
  designDecisionNeeded: null,
}));

const candidateSafeCards = canonicalCards.map(
  ({ stateName, platform, currentBehavior }) => ({
    stateName,
    platform,
    currentBehavior,
  })
);

function withStateCards(
  content: Pick<
    ReturnType<typeof artifactContent>,
    "states" | "stateCards"
  >,
  overrides: Partial<AiWorkPackOutput> = {}
): AiWorkPackOutput {
  const base = buildValidAiWorkPackOutput();
  return {
    ...base,
    ...overrides,
    artifacts: [
      ...base.artifacts.filter((artifact) => artifact.id !== "art_db_schema"),
      {
        id: "A2",
        type: "state_cards",
        assessmentRole: "current_state_evidence",
        subtype: "cross_platform_current_states",
        title: "Web ve mobil mevcut durum kartları",
        candidateDescription:
          "Aynı talep akışının web ve mobilde gözlenen mevcut durumlarını gösterir.",
        mimeType: "application/json",
        fileName: "current-state-cards.json",
        content: artifactContent(content),
        referencedEntityIds: ["request"],
        referencedFieldIds: ["state", "platform"],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
    ],
    questions: base.questions.map((question) => ({
      ...question,
      referencedArtifactIds: [
        ...question.referencedArtifactIds.filter(
          (artifactId) => artifactId !== "art_db_schema"
        ),
        ...(question.id === "q_ui_flow" ? ["A2"] : []),
      ],
    })),
  };
}

function promptContractTest() {
  assert.equal(AI_SCENARIO_WORK_PACK_PROMPT_VERSION, "ai-scenario-work-pack-v11");
  assert.equal(AI_ARTIFACT_GENERATOR_VERSION, "ai-artifact-generator-v12");
  assert.equal(ARTIFACT_PLANNER_VERSION, "artifact-planner-v5");
  assert.equal(
    AI_SCENARIO_WORK_PACK_SCHEMA_VERSION,
    "ai-scenario-work-pack-schema-v6"
  );

  const prompt = buildAiWorkPackPrompt(buildAiWorkPackTestInput());
  const userMessage = prompt.find((message) => message.role === "user");
  assert.ok(userMessage);
  const payload = JSON.parse(userMessage.content) as {
    outputRules: string[];
  };
  const rules = payload.outputRules.join("\n");
  assert.match(
    rules,
    /artifact\.type = state_cards.+content\.stateCards.+content\.states = \[\]/i
  );
  assert.match(
    rules,
    /artifact\.type = ui_state_matrix.+content\.states.+content\.stateCards = \[\]/i
  );
  assert.match(
    rules,
    /For current\/raw evidence set issue, userImpact and designDecisionNeeded to null/i
  );
  assert.match(rules, /do not drop raw state or trigger facts/i);

  const previousPromptOverride =
    process.env.SCENARIO_WORK_PACK_PROMPT_VERSION;
  const previousSchemaOverride =
    process.env.SCENARIO_WORK_PACK_SCHEMA_VERSION;
  try {
    delete process.env.SCENARIO_WORK_PACK_PROMPT_VERSION;
    delete process.env.SCENARIO_WORK_PACK_SCHEMA_VERSION;
    const registryItem = getAiPromptRegistry().find(
      (item) => item.scope === "scenario_work_pack"
    );
    assert.ok(registryItem);
    assert.equal(registryItem.promptVersion, "ai-scenario-work-pack-v11");
    assert.equal(
      registryItem.schemaVersion,
      "ai-scenario-work-pack-schema-v6"
    );

    process.env.SCENARIO_WORK_PACK_PROMPT_VERSION =
      "ai-scenario-work-pack-v11-test-override";
    process.env.SCENARIO_WORK_PACK_SCHEMA_VERSION =
      "ai-scenario-work-pack-schema-v6-test-override";
    const resolved = resolveScenarioWorkPackContractVersions();
    assert.equal(
      resolved.promptVersion,
      "ai-scenario-work-pack-v11-test-override"
    );
    assert.equal(
      resolved.schemaVersion,
      "ai-scenario-work-pack-schema-v6-test-override"
    );
    assert.equal(resolved.compilerVersion, "ai-artifact-generator-v12");
    const overriddenRegistryItem = getAiPromptRegistry().find(
      (item) => item.scope === "scenario_work_pack"
    );
    assert.ok(overriddenRegistryItem);
    assert.equal(
      overriddenRegistryItem.promptVersion,
      resolved.promptVersion
    );
    assert.equal(
      overriddenRegistryItem.schemaVersion,
      resolved.schemaVersion
    );
  } finally {
    if (previousPromptOverride === undefined) {
      delete process.env.SCENARIO_WORK_PACK_PROMPT_VERSION;
    } else {
      process.env.SCENARIO_WORK_PACK_PROMPT_VERSION = previousPromptOverride;
    }
    if (previousSchemaOverride === undefined) {
      delete process.env.SCENARIO_WORK_PACK_SCHEMA_VERSION;
    } else {
      process.env.SCENARIO_WORK_PACK_SCHEMA_VERSION = previousSchemaOverride;
    }
  }
}

function rawValidationAndCompilerTest() {
  const input = buildAiWorkPackTestInput();
  const valid = withStateCards({ states: [], stateCards: canonicalCards });
  assert.deepEqual(validateAiWorkPackPrimaryContent(valid), {
    ok: true,
    issues: [],
  });

  const compiled = compileAiWorkPackOutput(input, valid);
  const compiledAgain = compileAiWorkPackOutput(input, valid);
  const stateArtifact = compiled.publicPack.artifacts.find(
    (artifact) => artifact.id === "A2"
  );
  assert.ok(stateArtifact);
  const stateContent = stateArtifact.content as {
    kind: string;
    cards: typeof candidateSafeCards;
  };
  assert.equal(stateContent.kind, "state_cards");
  assert.equal(stateContent.cards.length, 6);
  assert.deepEqual(
    stateContent.cards.map((card) => card.stateName),
    observedStates.map((state) => state.state)
  );
  assert.deepEqual(stateContent.cards, candidateSafeCards);
  assert.equal(compiled.publicPack.packHash, compiledAgain.publicPack.packHash);

  const misrouted = withStateCards({
    states: [...observedStates],
    stateCards: [],
  });
  const misroutedValidation = validateAiWorkPackPrimaryContent(misrouted);
  assert.equal(misroutedValidation.ok, false);
  if (misroutedValidation.ok) throw new Error("Expected misrouted state cards");
  assert.equal(
    misroutedValidation.issues[0]?.code,
    "STATE_CARDS_MISROUTED_TO_STATES"
  );
  assert.deepEqual(misroutedValidation.issues[0]?.observedCounts, {
    states: 6,
    stateCards: 0,
  });
  const repair = buildAiWorkPackPrimaryContentRepairInstructions(
    misrouted,
    misroutedValidation.issues
  ).join("\n");
  assert.match(repair, /Artifact A2 has type state_cards/);
  assert.match(repair, /Expected field: content\.stateCards/);
  assert.match(repair, /states=6, stateCards=0/);
  assert.match(repair, /Web - Talep alındı/);
  assert.match(repair, /Web formu gönderildiğinde/);

  const mixedRouting = withStateCards({
    states: [...observedStates],
    stateCards: [canonicalCards[0]],
  });
  const mixedRoutingValidation =
    validateAiWorkPackPrimaryContent(mixedRouting);
  assert.equal(mixedRoutingValidation.ok, false);
  if (!mixedRoutingValidation.ok) {
    assert.equal(
      mixedRoutingValidation.issues[0]?.code,
      "STATE_CARDS_MISROUTED_TO_STATES"
    );
    assert.deepEqual(mixedRoutingValidation.issues[0]?.observedCounts, {
      states: 6,
      stateCards: 1,
    });
  }
  assert.throws(
    () => compileAiWorkPackOutput(input, mixedRouting),
    ArtifactPrimaryContentValidationError
  );

  const empty = withStateCards({ states: [], stateCards: [] });
  const emptyValidation = validateAiWorkPackPrimaryContent(empty);
  assert.equal(emptyValidation.ok, false);
  if (!emptyValidation.ok) {
    assert.equal(
      emptyValidation.issues[0]?.code,
      "STATE_CARDS_CANONICAL_CONTENT_MISSING"
    );
  }

  const whitespace = withStateCards({
    states: [],
    stateCards: [{ ...canonicalCards[0], currentBehavior: "   " }],
  });
  const whitespaceValidation = validateAiWorkPackPrimaryContent(whitespace);
  assert.equal(whitespaceValidation.ok, false);
  if (!whitespaceValidation.ok) {
    assert.equal(whitespaceValidation.issues[0]?.code, "STATE_CARDS_ITEM_INVALID");
    assert.match(whitespaceValidation.issues[0]?.message ?? "", /currentBehavior/);
  }

  const missingRequiredField = withStateCards({
    states: [],
    stateCards: [
      {
        stateName: canonicalCards[0].stateName,
        platform: canonicalCards[0].platform,
        currentBehavior: canonicalCards[0].currentBehavior,
        issue: canonicalCards[0].issue,
        userImpact: canonicalCards[0].userImpact,
      } as never,
    ],
  });
  const missingValidation = validateAiWorkPackPrimaryContent(missingRequiredField);
  assert.equal(missingValidation.ok, false);
  if (!missingValidation.ok) {
    assert.equal(missingValidation.issues[0]?.code, "STATE_CARDS_ITEM_INVALID");
    assert.match(
      missingValidation.issues[0]?.message ?? "",
      /designDecisionNeeded/
    );
  }

  const duplicate = withStateCards({
    states: [],
    stateCards: [canonicalCards[0], { ...canonicalCards[0] }],
  });
  const duplicateValidation = validateAiWorkPackPrimaryContent(duplicate);
  assert.equal(duplicateValidation.ok, false);
  if (!duplicateValidation.ok) {
    assert.equal(duplicateValidation.issues[0]?.code, "STATE_CARDS_ITEM_INVALID");
    assert.match(duplicateValidation.issues[0]?.message ?? "", /duplicates card 1/);
  }

  assert.throws(
    () => compileAiWorkPackOutput(input, misrouted),
    (error) => {
      assert.ok(error instanceof ArtifactPrimaryContentValidationError);
      assert.equal(error.code, "ARTIFACT_PRIMARY_CONTENT_INVALID");
      assert.equal(error.issues[0]?.code, "STATE_CARDS_MISROUTED_TO_STATES");
      return true;
    }
  );

  const uiMatrixOnly = buildValidAiWorkPackOutput({
    artifacts: buildValidAiWorkPackOutput().artifacts.map((artifact) =>
      artifact.id === "art_ui_states"
        ? {
            ...artifact,
            content: artifactContent({
              component: "RequestStatus",
              states: [...observedStates],
              stateCards: [],
            }),
          }
        : artifact
    ),
  });
  assert.deepEqual(validateAiWorkPackPrimaryContent(uiMatrixOnly), {
    ok: true,
    issues: [],
  });
}

async function boundedRepairTest() {
  const input = buildAiWorkPackTestInput();
  const misrouted = withStateCards({
    states: [...observedStates],
    stateCards: [],
  });
  const repairedResponse = withStateCards(
    { states: [], stateCards: canonicalCards },
    {
      packageTitle: "Model must not replace this title",
      durationMinutes: 90,
      questions: [],
    }
  );
  // Restore schema-required questions so the mocked response parses; the
  // repair boundary must still discard these unrelated model mutations.
  repairedResponse.questions = buildValidAiWorkPackOutput().questions.map(
    (question) => ({ ...question, title: `Changed ${question.title}` })
  );

  const calls: Array<{
    repairInstructions?: string[];
    repairSourceOutput?: AiWorkPackOutput;
  }> = [];
  const generated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      calls.push({
        repairInstructions: options.repairInstructions,
        repairSourceOutput: options.repairSourceOutput,
      });
      return calls.length === 1
        ? { ok: true, output: misrouted, rawOutput: misrouted }
        : {
            ok: true,
            output: repairedResponse,
            rawOutput: repairedResponse,
          };
    },
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0]?.repairInstructions, undefined);
  const canonicalLogicalEvidence = canonicalizeAiWorkPackLogicalEvidence(
    input,
    misrouted
  );
  assert.deepEqual(
    calls[1]?.repairSourceOutput,
    applyAiWorkPackQuestionEvidenceClosure(
      input,
      canonicalLogicalEvidence.workPack
    ).workPack
  );
  const repairInstruction = calls[1]?.repairInstructions?.join("\n") ?? "";
  assert.match(repairInstruction, /Artifact A2 has type state_cards/);
  assert.match(repairInstruction, /Expected field: content\.stateCards/);
  assert.match(repairInstruction, /states=6, stateCards=0/);
  assert.equal(generated.generationMetadata.repairCount, 1);
  assert.equal(
    generated.generationMetadata.promptVersion,
    "ai-scenario-work-pack-v11"
  );
  assert.equal(
    generated.generationMetadata.schemaVersion,
    "ai-scenario-work-pack-schema-v6"
  );
  assert.equal(
    generated.generationMetadata.artifactGeneratorVersion,
    "ai-artifact-generator-v12"
  );
  assert.equal(
    generated.generationMetadata.roleClassificationVersion,
    "role-capability-taxonomy-v2"
  );
  assert.equal(
    generated.generationMetadata.roleClassificationSource,
    "explicit_role_family"
  );
  assert.equal(
    generated.generationMetadata.explicitRoleFamily,
    "Full Stack Development"
  );
  assert.equal(
    generated.generationMetadata.effectivePrimaryFamilyId,
    "software_application_engineering"
  );
  assert.equal(
    generated.generationMetadata.roleClassificationMismatch,
    false
  );
  assert.equal(
    generated.generationMetadata.workModeResolutionSource,
    "candidate_task"
  );
  assert.equal(
    generated.generationMetadata.effectivePrimaryWorkMode,
    generated.caseSpec.workModes.primary
  );
  assert.equal(generated.generationMetadata.repairApplied, true);
  assert.equal(
    generated.generationMetadata.repairType,
    "CANDIDATE_ARTIFACT_BOUNDARY"
  );
  assert.equal(generated.publicPack.title, misrouted.packageTitle);
  assert.equal(
    generated.publicPack.answerSections.some((section) =>
      section.title.startsWith("Changed ")
    ),
    false
  );
  const stateArtifact = generated.publicPack.artifacts.find(
    (artifact) => artifact.id === "A2"
  );
  assert.ok(stateArtifact);
  const content = stateArtifact.content as { kind: string; cards: unknown[] };
  assert.equal(content.kind, "state_cards");
  assert.equal(content.cards.length, 6);
  assert.deepEqual(content.cards, candidateSafeCards);

  const mixedRouting = withStateCards({
    states: [...observedStates],
    stateCards: [canonicalCards[0]],
  });
  let mixedRepairCalls = 0;
  const mixedRepaired = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    requestWorkPack: async () => {
      mixedRepairCalls += 1;
      const output =
        mixedRepairCalls === 1
          ? mixedRouting
          : withStateCards({ states: [], stateCards: canonicalCards });
      return { ok: true, output, rawOutput: output };
    },
  });
  assert.equal(mixedRepairCalls, 2);
  const mixedStateArtifact = mixedRepaired.publicPack.artifacts.find(
    (artifact) => artifact.id === "A2"
  );
  assert.ok(mixedStateArtifact);
  assert.deepEqual(
    (mixedStateArtifact.content as { cards: unknown[] }).cards,
    candidateSafeCards,
    "mixed routing repair must retain the existing canonical card and add only missing routed facts"
  );

  const unsafeRoutedResponse = withStateCards({
    states: [],
    stateCards: canonicalCards.map((card, index) => ({
      ...card,
      platform: index === 1 ? "InventedOS" : card.platform,
      issue: "Provider-authored conclusion",
      userImpact: "Provider-authored impact",
      designDecisionNeeded: "Provider-authored recommendation",
    })),
  });
  let unsafeRoutingCalls = 0;
  const sanitizedRouting = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    requestWorkPack: async () => {
      unsafeRoutingCalls += 1;
      const output =
        unsafeRoutingCalls === 1 ? misrouted : unsafeRoutedResponse;
      return { ok: true, output, rawOutput: output };
    },
  });
  assert.equal(unsafeRoutingCalls, 2);
  const sanitizedArtifact = sanitizedRouting.publicPack.artifacts.find(
    (artifact) => artifact.id === "A2"
  );
  assert.ok(sanitizedArtifact);
  assert.deepEqual(
    (sanitizedArtifact.content as { cards: unknown[] }).cards,
    candidateSafeCards.map((card, index) =>
      index === 1
        ? {
            stateName: card.stateName,
            currentBehavior: card.currentBehavior,
          }
        : card
    ),
    "routed state repair must null provider conclusions and an ungrounded platform"
  );

  const duplicateInitial = withStateCards({
    states: [],
    stateCards: [canonicalCards[0], { ...canonicalCards[0] }],
  });
  const arbitraryDuplicateReplacement = withStateCards({
    states: [],
    stateCards: [
      canonicalCards[0],
      {
        stateName: "Provider invented state",
        platform: "ProviderOS",
        currentBehavior: "Provider invented behavior",
        issue: null,
        userImpact: null,
        designDecisionNeeded: null,
      },
    ],
  });
  let duplicateRepairCalls = 0;
  const deduplicated = await generateScenarioDataPack({
    input,
    env: {
      AI_SCENARIO_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    },
    cacheEnabled: false,
    requestWorkPack: async () => {
      duplicateRepairCalls += 1;
      const output =
        duplicateRepairCalls === 1
          ? duplicateInitial
          : arbitraryDuplicateReplacement;
      return { ok: true, output, rawOutput: output };
    },
  });
  assert.equal(duplicateRepairCalls, 2);
  const deduplicatedArtifact = deduplicated.publicPack.artifacts.find(
    (artifact) => artifact.id === "A2"
  );
  assert.ok(deduplicatedArtifact);
  assert.deepEqual(
    (deduplicatedArtifact.content as { cards: unknown[] }).cards,
    [candidateSafeCards[0]],
    "duplicate repair must server-dedupe the source instead of accepting invented replacement evidence"
  );

  const itemInvalidOutputs = [
    withStateCards({
      states: [],
      stateCards: [
        {
          stateName: canonicalCards[0].stateName,
          platform: canonicalCards[0].platform,
          currentBehavior: canonicalCards[0].currentBehavior,
          issue: canonicalCards[0].issue,
          userImpact: canonicalCards[0].userImpact,
        } as never,
      ],
    }),
  ];
  for (const invalidOutput of itemInvalidOutputs) {
    let itemRepairCalls = 0;
    let itemRepairInstruction = "";
    const repairedItem = await generateScenarioDataPack({
      input,
      env: {
        AI_SCENARIO_PROVIDER: "openai",
        OPENAI_API_KEY: "test-key",
      },
      cacheEnabled: false,
      requestWorkPack: async (options) => {
        itemRepairCalls += 1;
        itemRepairInstruction = options.repairInstructions?.join("\n") ?? "";
        return itemRepairCalls === 1
          ? { ok: true, output: invalidOutput, rawOutput: invalidOutput }
          : {
              ok: true,
              output: withStateCards({
                states: [],
                stateCards: [canonicalCards[0]],
              }),
              rawOutput: canonicalCards[0],
            };
      },
    });
    assert.equal(itemRepairCalls, 2);
    assert.match(
      itemRepairInstruction,
      /designDecisionNeeded/,
      "the single repair request must identify the missing schema-required nullable field"
    );
    const repairedArtifact = repairedItem.publicPack.artifacts.find(
      (artifact) => artifact.id === "A2"
    );
    assert.equal(
      (repairedArtifact?.content as { cards?: unknown[] } | undefined)?.cards
        ?.length,
      1
    );
  }

  let failedRepairCalls = 0;
  await assert.rejects(
    () =>
      generateScenarioDataPack({
        input,
        env: {
          AI_SCENARIO_PROVIDER: "openai",
          OPENAI_API_KEY: "test-key",
        },
        cacheEnabled: false,
        requestWorkPack: async () => {
          failedRepairCalls += 1;
          const output =
            failedRepairCalls === 1
              ? misrouted
              : withStateCards({
                  states: [],
                  stateCards: [canonicalCards[0]],
                });
          return { ok: true, output, rawOutput: output };
        },
      }),
    (error) => {
      assert.equal(isScenarioWorkPackGenerationFailedError(error), true);
      if (!isScenarioWorkPackGenerationFailedError(error)) return false;
      assert.equal(error.retryable, false);
      assert.match(error.reasons.join("\n"), /STATE_CARDS_MISROUTED_TO_STATES/);
      return true;
    }
  );
  assert.equal(failedRepairCalls, 2);
}

function candidateBoundaryTaskClassPrecedenceTest() {
  const output = buildValidAiWorkPackOutput();
  const snapshotted = validateAiWorkPackCandidateArtifactBoundary(
    buildAiWorkPackTestInput({
      evaluationApproach: null,
      selectedScenarioSnapshot: {
        evaluationTaskClass: "transform_edit",
      },
      candidateTask: "Hatanın kök nedenini teşhis edin.",
    }),
    output
  );
  assert.equal(snapshotted.taskClass, "transform_edit");

  const approved = validateAiWorkPackCandidateArtifactBoundary(
    buildAiWorkPackTestInput({
      evaluationApproach: {
        id: "code_review",
        label: "Code review",
        taskClass: "review_critique_validate",
        expectedMaterialKinds: ["source_code"],
        materialContractVersion: "evaluation-approach-material-contract-v1",
      },
      selectedScenarioSnapshot: {
        evaluationTaskClass: "transform_edit",
      },
    }),
    output
  );
  assert.equal(approved.taskClass, "review_critique_validate");
}

async function main() {
  promptContractTest();
  rawValidationAndCompilerTest();
  candidateBoundaryTaskClassPrecedenceTest();
  await boundedRepairTest();
  console.log("ai-work-pack-primary-content tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
