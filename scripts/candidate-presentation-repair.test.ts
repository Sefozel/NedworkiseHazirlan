import assert from "node:assert/strict";

import { sha256Text } from "../lib/ai-call-cache";
import {
  applyAiWorkPackCandidatePresentationTextReplacements,
  buildAiWorkPackCandidatePresentationTextRepairContract,
  buildAiWorkPackRedactedCompanySafePreview,
  buildAiWorkPackRepairPatchPrompt,
  buildAiWorkPackRepairResponseJsonSchema,
  canonicalizeAiWorkPackLogicalEvidence,
  generateScenarioDataPack,
  isScenarioWorkPackGenerationFailedError,
  validateAiWorkPackCandidateArtifactBoundary,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import { getScenarioPackageVisibilityBlockReason } from "../lib/scenario-package-visibility";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import {
  degradedWorkPackHttpResult,
  toCompanyWorkPackDegradedView,
} from "../lib/work-pack-diagnostics";
import capturedCaseJson from "./fixtures/work-pack-phase12-live-case.json";
import capturedInputJson from "./fixtures/work-pack-phase12-live-input.json";
import phase11InitialJson from "./fixtures/work-pack-phase11-live-initial.json";
import phase11RepairPatchJson from "./fixtures/work-pack-phase11-live-repair-patch.json";

const UNSAFE_DESCRIPTION =
  "Sepet verisini ve mutasyon endpointlerini tanımlayan mevcut API yüzeyi. Sözleşme doğru veriyi nasıl döndürdüğünü gösterir; çözüm önermez.";
const SAFE_DESCRIPTION =
  "Sepet verisi ve ilgili endpointler için mevcut istek ve yanıt şemalarını içeren API sözleşmesi.";

function clone<T>(value: T): T {
  return structuredClone(value);
}

function inputFixture() {
  return clone(capturedInputJson) as unknown as ScenarioDataPackBuildInput;
}

function rawInitialFixture() {
  const base = replaceExactString(
    clone(phase11InitialJson),
    "art4",
    "art-3"
  ) as unknown as AiWorkPackOutput;
  const capturedApi = clone(
    capturedCaseJson.artifact
  ) as unknown as AiWorkPackOutput["artifacts"][number];
  const capturedQ2 = clone(
    capturedCaseJson.question
  ) as unknown as AiWorkPackOutput["questions"][number];
  base.artifacts = base.artifacts.map((artifact) =>
    artifact.id === "art-3" ? capturedApi : artifact
  );
  base.questions = base.questions.map((question) =>
    question.id === "q2"
      ? {
          ...question,
          title: capturedQ2.title,
          prompt: capturedQ2.prompt,
          requiredParts: [...capturedQ2.requiredParts],
          referencedArtifactIds: Array.from(
            new Set([...question.referencedArtifactIds, "art-3"])
          ),
        }
      : question.id === "q3"
        ? {
            ...question,
            referencedArtifactIds: Array.from(
              new Set([...question.referencedArtifactIds, "art-3"])
            ),
          }
        : question
  );
  return base;
}

function remainingFixture() {
  const output = rawInitialFixture();
  const phase11Patch = clone(phase11RepairPatchJson);
  const repairedArt1 = phase11Patch.issueOwnedFragments.artifacts.find(
    (artifact) => artifact.id === "art1"
  ) as unknown as AiWorkPackOutput["artifacts"][number] | undefined;
  assert.ok(repairedArt1);
  output.artifacts = output.artifacts.map((artifact) =>
    artifact.id === "art1" ? repairedArt1 : artifact
  );
  for (const replacement of phase11Patch.evaluatorEvidenceReplacements) {
    const question = output.questions.find(
      (candidate) => candidate.id === replacement.questionId
    );
    const criterion = question?.rubricCriteria.find(
      (candidate) => candidate.id === replacement.criterionId
    );
    assert.ok(question && criterion);
    criterion.evidenceRefs = [
      ...criterion.evidenceRefs.filter(
        (reference) =>
          `${reference.artifactId}:${reference.fieldId}` !==
          replacement.oldRefKey
      ),
      ...replacement.replacementRefKeys.map((key) => {
        const [artifactId, fieldId] = key.split(":");
        return {
          artifactId: artifactId === "art4" ? "art-3" : artifactId,
          fieldId,
        };
      }),
    ];
  }
  return output;
}

function legacyRepairSourceFixture() {
  return remainingFixture();
}

function replaceExactString<T>(value: T, from: string, to: string): T {
  if (typeof value === "string") return (value === from ? to : value) as T;
  if (Array.isArray(value)) {
    return value.map((entry) => replaceExactString(entry, from, to)) as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
        key,
        replaceExactString(entry, from, to),
      ])
    ) as T;
  }
  return value;
}

function testEnv() {
  return {
    AI_SCENARIO_PROVIDER: "openai",
    OPENAI_API_KEY: "phase12-captured-stub",
    ENABLE_AI_DEBUG_PAYLOADS: "false",
  };
}

type RepairRequestOptions = Parameters<
  NonNullable<Parameters<typeof generateScenarioDataPack>[0]["requestWorkPack"]>
>[0];

function ownerById<T extends { id: string }>(values: readonly T[], id: string) {
  const owner = values.find((value) => value.id === id);
  assert.ok(owner, `Missing captured repair owner ${id}`);
  return clone(owner);
}

function sharedRepairPatch(input: {
  options: RepairRequestOptions;
  replacementText: string;
  fragmentSource?: AiWorkPackOutput;
}) {
  const pointer = input.options.repairPatchContract;
  const presentation = input.options.repairPresentationContract;
  assert.ok(pointer, "The presentation repair must use the constrained patch envelope");
  assert.ok(presentation, "The server must issue the candidate presentation contract");
  const capturedPointerPatch = clone(phase11RepairPatchJson);
  const response: Record<string, unknown> = {
    version: pointer.version,
    evaluatorEvidenceReplacements: pointer.evaluatorEvidenceReplacements.map(
      (replacement) => ({
        questionId: replacement.questionId,
        criterionId: replacement.criterionId,
        oldRefKey: replacement.oldRefKey,
        replacementRefKeys: (() => {
          const captured = capturedPointerPatch.evaluatorEvidenceReplacements.find(
            (candidate) =>
              candidate.questionId === replacement.questionId &&
              candidate.criterionId === replacement.criterionId &&
              candidate.oldRefKey === replacement.oldRefKey
          );
          const requested = (captured?.replacementRefKeys ?? [])
            .map((key) => (key.startsWith("art4:") ? key.replace("art4:", "art-3:") : key))
            .filter((key) => replacement.allowedReplacementRefKeys.includes(key));
          return requested.length
            ? requested
            : [replacement.allowedReplacementRefKeys[0]];
        })(),
      })
    ),
    expectedFindingEvidenceReplacements:
      pointer.expectedFindingEvidenceReplacements.map((replacement) => ({
        expectedFindingId: replacement.expectedFindingId,
        oldRefKey: replacement.oldRefKey,
        replacementRefKeys: [replacement.allowedReplacementRefKeys[0]],
      })),
    candidatePresentationTextReplacements: presentation.targets.map(
      (target) => ({
        artifactId: target.artifactId,
        field: target.field,
        expectedOriginalTextHash: target.expectedOriginalTextHash,
        replacementText: input.replacementText,
      })
    ),
  };
  const fragment = input.options.repairFragmentContract;
  if (fragment) {
    const source = input.fragmentSource ?? legacyRepairSourceFixture();
    response.issueOwnedFragments = {
      artifacts: fragment.artifactIds.map((id) =>
        ownerById(source.artifacts, id)
      ),
      questions: fragment.questionIds.map((id) =>
        ownerById(source.questions, id)
      ),
      businessRules: fragment.businessRuleIds.map((id) =>
        ownerById(source.businessRules, id)
      ),
      expectedFindings: fragment.expectedFindingIds.map((id) =>
        ownerById(source.expectedFindings, id)
      ),
      ownershipPrompts: fragment.ownershipPromptIds.map((id) =>
        ownerById(source.ownershipPrompts, id)
      ),
      hiddenEvaluator: fragment.includeHiddenEvaluator
        ? clone(source.hiddenEvaluator)
        : null,
    };
  }
  return response;
}

function presentationContractFor(
  scenarioInput: ScenarioDataPackBuildInput,
  source: AiWorkPackOutput
) {
  const boundary = validateAiWorkPackCandidateArtifactBoundary(
    scenarioInput,
    source
  );
  const contract = buildAiWorkPackCandidatePresentationTextRepairContract({
    output: source,
    issues: boundary.issues,
  });
  assert.ok(contract);
  return contract;
}

async function exactSuccessfulRepairIsFieldOnlyAndReady() {
  const scenarioInput = inputFixture();
  const source = remainingFixture();
  const contract = presentationContractFor(scenarioInput, source);
  assert.deepEqual(
    contract.targets.map((target) => [target.artifactId, target.field]),
    [["art-3", "candidateDescription"]]
  );
  assert.equal(
    contract.targets[0].expectedOriginalTextHash,
    sha256Text(UNSAFE_DESCRIPTION)
  );

  const direct = applyAiWorkPackCandidatePresentationTextReplacements({
    scenarioInput,
    source,
    contract,
    replacements: [
      {
        artifactId: "art-3",
        field: "candidateDescription",
        expectedOriginalTextHash: contract.targets[0].expectedOriginalTextHash,
        replacementText: SAFE_DESCRIPTION,
      },
    ],
  });
  const expected = clone(source);
  const expectedArtifact = expected.artifacts.find(
    (artifact) => artifact.id === "art-3"
  );
  assert.ok(expectedArtifact);
  expectedArtifact.candidateDescription = SAFE_DESCRIPTION;
  assert.deepEqual(
    direct.workPack,
    expected,
    "Only the exact candidateDescription field may change"
  );
  assert.equal(direct.appliedCount, 1);
  assert.equal(direct.attempts[0].validationResult, "APPLIED");

  let calls = 0;
  let repairOptions: RepairRequestOptions | undefined;
  const result = await generateScenarioDataPack({
    input: scenarioInput,
    env: testEnv(),
    cacheEnabled: false,
    requestWorkPack: async (options) => {
      calls += 1;
      if (calls === 1) {
        return { ok: true as const, output: source, rawOutput: source };
      }
      repairOptions = options;
      const output = sharedRepairPatch({
        options,
        replacementText: SAFE_DESCRIPTION,
      });
      return { ok: true as const, output, rawOutput: output };
    },
  });
  assert.equal(calls, 2);
  assert.ok(repairOptions);
  assert.equal(repairOptions!.repairFragmentContract, undefined);
  const prompt = buildAiWorkPackRepairPatchPrompt(
    source,
    repairOptions!.repairPatchContract!,
    repairOptions!.repairFragmentContract,
    repairOptions!.repairPresentationContract
  );
  const serializedPrompt = JSON.stringify(prompt);
  assert.match(serializedPrompt, /art-3/);
  assert.match(serializedPrompt, /Düzeltme tasarımı/);
  assert.match(serializedPrompt, /currentCandidateDescription/);
  assert.doesNotMatch(serializedPrompt, /successResponseSchema/);
  assert.doesNotMatch(serializedPrompt, /hiddenEvaluator/);
  assert.doesNotMatch(serializedPrompt, /expectedFindings/);
  const responseSchema = buildAiWorkPackRepairResponseJsonSchema(
    repairOptions!.repairPatchContract!,
    repairOptions!.repairFragmentContract,
    repairOptions!.repairPresentationContract
  ) as {
    additionalProperties: boolean;
    required: string[];
    properties: Record<string, unknown>;
  };
  assert.equal(responseSchema.additionalProperties, false);
  assert.ok(
    responseSchema.required.includes("candidatePresentationTextReplacements")
  );
  assert.equal("artifacts" in responseSchema.properties, false);
  assert.equal("questions" in responseSchema.properties, false);

  assert.equal(result.generationMetadata.outcome, "REPAIRED");
  assert.equal(result.generationMetadata.repairProgress, "COMPLETE");
  assert.equal(result.generationMetadata.candidateSafePreviewBuilt, true);
  assert.equal(result.generationMetadata.candidatePublishable, true);
  assert.equal(result.generationMetadata.automatedEvaluationEnabled, true);
  assert.equal(result.generationMetadata.scenarioPackageReady, true);
  assert.equal(result.generationMetadata.candidatePresentationRepairApplied, true);
  assert.equal(result.validation.ok, true);
  const publicArtifact = result.publicPack.artifacts.find(
    (artifact) => artifact.id === "art-3"
  );
  assert.ok(publicArtifact);
  assert.equal(publicArtifact.description, SAFE_DESCRIPTION);
  assert.equal(result.caseSpec.caseHash.length, 64);
  assert.equal(result.publicPack.packHash.length, 64);
}

async function unchangedRepairBuildsRedactedCompanyPreview() {
  const scenarioInput = inputFixture();
  const initial = rawInitialFixture();
  let calls = 0;
  let observed: unknown;
  try {
    await generateScenarioDataPack({
      input: scenarioInput,
      env: testEnv(),
      cacheEnabled: false,
      requestWorkPack: async (options) => {
        calls += 1;
        const output =
          calls === 1
            ? initial
            : sharedRepairPatch({
                options,
                replacementText: UNSAFE_DESCRIPTION,
              });
        return { ok: true as const, output, rawOutput: output };
      },
    });
  } catch (error) {
    observed = error;
  }
  assert.equal(calls, 2);
  assert.ok(isScenarioWorkPackGenerationFailedError(observed));
  if (!isScenarioWorkPackGenerationFailedError(observed)) return;
  assert.equal(observed.outcome, "DEGRADED_UNREPAIRED");
  const diagnostics = observed.diagnostics!;
  assert.equal(diagnostics.repairProgress, "PARTIAL");
  assert.equal(diagnostics.originalIssueCount, 6);
  assert.equal(diagnostics.resolvedIssueCount, 4);
  assert.equal(diagnostics.remainingIssueCount, 2);
  assert.equal(diagnostics.candidateSafePreviewBuilt, true);
  assert.equal(diagnostics.candidatePublishable, false);
  assert.equal(diagnostics.automatedEvaluationEnabled, false);
  assert.equal(diagnostics.scenarioPackageReady, false);
  assert.equal(diagnostics.previewRedactionCount, 1);
  assert.deepEqual(
    diagnostics.previewRedactions.map(({ artifactId, field, reasonCode }) => ({
      artifactId,
      field,
      reasonCode,
    })),
    [
      {
        artifactId: "art-3",
        field: "candidateDescription",
        reasonCode: "CANDIDATE_ARTIFACT_ANSWER_LEAKAGE",
      },
    ]
  );
  assert.deepEqual(
    diagnostics.remainingIssues
      .filter((issue) => issue.code.startsWith("CANDIDATE_ARTIFACT_"))
      .map((issue) => issue.target),
    [
      "artifacts[art-3].candidateDescription",
      "artifacts[art-3].candidateDescription",
    ]
  );
  assert.equal(diagnostics.presentationRepairAttempts[0].repairApplied, false);
  assert.equal(
    diagnostics.presentationRepairAttempts[0].actualOriginalTextHash,
    sha256Text(UNSAFE_DESCRIPTION)
  );
  assert.equal(
    diagnostics.presentationRepairAttempts[0].replacementTextHash,
    sha256Text(UNSAFE_DESCRIPTION)
  );
  assert.match(
    diagnostics.presentationRepairAttempts[0].rejectionReason ?? "",
    /retained the unsafe original/iu
  );
  const merged = diagnostics.stages.repairMergeResult as AiWorkPackOutput;
  assert.equal(
    merged.artifacts.find((artifact) => artifact.id === "art-3")
      ?.candidateDescription,
    UNSAFE_DESCRIPTION
  );
  const previewArtifact = diagnostics.stages.finalUsedPreviewOutput?.artifacts.find(
    (artifact) => artifact.id === "art-3"
  );
  assert.ok(previewArtifact);
  assert.equal("description" in previewArtifact, false);
  assert.ok(previewArtifact.content);
  assert.doesNotMatch(
    JSON.stringify(diagnostics.stages.finalUsedPreviewOutput),
    /Sözleşme doğru veriyi nasıl döndürdüğünü/iu
  );
  const companyView = toCompanyWorkPackDegradedView(diagnostics);
  assert.ok(companyView);
  assert.doesNotMatch(
    JSON.stringify(companyView),
    /Sözleşme doğru veriyi nasıl döndürdüğünü|artifacts\[art-3\]/iu
  );
  const http = degradedWorkPackHttpResult(companyView!);
  assert.equal(http.status, 200);
  assert.equal(http.body.previewRedactionCount, 1);
  assert.equal(http.body.scenarioPackageReady, false);
}

function malformedPresentationPatchesFailClosed() {
  const scenarioInput = inputFixture();
  const source = remainingFixture();
  const contract = presentationContractFor(scenarioInput, source);
  const target = contract.targets[0];
  const valid = {
    artifactId: target.artifactId,
    field: target.field,
    expectedOriginalTextHash: target.expectedOriginalTextHash,
    replacementText: SAFE_DESCRIPTION,
  };
  const invalidResponses: unknown[] = [
    [valid, valid],
    [{ ...valid, artifactId: "unknown-artifact" }],
    [{ ...valid, expectedOriginalTextHash: "wrong-hash" }],
    [{ ...valid, replacementText: "   " }],
    [
      {
        ...valid,
        replacementText: "x".repeat(2_001),
      },
    ],
  ];
  for (const replacements of invalidResponses) {
    const result = applyAiWorkPackCandidatePresentationTextReplacements({
      scenarioInput,
      source,
      contract,
      replacements,
    });
    assert.equal(result.appliedCount, 0);
    assert.deepEqual(result.workPack, source);
    assert.ok(result.attempts.every((attempt) => !attempt.repairApplied));
  }
}

async function unissuedFieldIsRejectedWithoutMutation() {
  const scenarioInput = inputFixture();
  const initial = remainingFixture();
  let calls = 0;
  let observed: unknown;
  try {
    await generateScenarioDataPack({
      input: scenarioInput,
      env: testEnv(),
      cacheEnabled: false,
      requestWorkPack: async (options) => {
        calls += 1;
        if (calls === 1) {
          return { ok: true as const, output: initial, rawOutput: initial };
        }
        const output = sharedRepairPatch({
          options,
          replacementText: SAFE_DESCRIPTION,
        }) as {
          candidatePresentationTextReplacements: Array<Record<string, unknown>>;
        };
        output.candidatePresentationTextReplacements[0] = {
          artifactId: "art-3",
          field: "title",
          expectedOriginalTextHash:
            options.repairPresentationContract!.targets[0]
              .expectedOriginalTextHash,
          replacementText: "Provider attempted to rewrite the title",
        };
        return { ok: true as const, output, rawOutput: output };
      },
    });
  } catch (error) {
    observed = error;
  }
  assert.ok(isScenarioWorkPackGenerationFailedError(observed));
  if (!isScenarioWorkPackGenerationFailedError(observed)) return;
  assert.equal(observed.outcome, "DEGRADED_UNREPAIRED");
  assert.equal(observed.diagnostics?.candidatePublishable, false);
  assert.equal(observed.diagnostics?.previewRedactionCount, 1);
  assert.equal(
    observed.diagnostics?.presentationRepairAttempts[0].repairApplied,
    false
  );
  const merged = observed.diagnostics?.stages
    .repairMergeResult as AiWorkPackOutput;
  const originalArtifact = initial.artifacts.find(
    (artifact) => artifact.id === "art-3"
  );
  const mergedArtifact = merged.artifacts.find(
    (artifact) => artifact.id === "art-3"
  );
  assert.ok(originalArtifact && mergedArtifact);
  assert.equal(mergedArtifact.title, originalArtifact.title);
  assert.equal(
    mergedArtifact.candidateDescription,
    originalArtifact.candidateDescription
  );
  assert.deepEqual(mergedArtifact.content, originalArtifact.content);
  assert.doesNotMatch(JSON.stringify(merged), /Provider attempted to rewrite/iu);
}

async function rawArtifactLeakageRemainsBlocked() {
  const scenarioInput = inputFixture();
  const initial = remainingFixture();
  const api = initial.artifacts.find((artifact) => artifact.id === "art-3");
  assert.ok(api);
  api.content.successResponseSchema =
    initial.hiddenEvaluator.strongSignals[0];
  const boundary = validateAiWorkPackCandidateArtifactBoundary(
    scenarioInput,
    initial
  );
  assert.ok(
    boundary.issues.some(
      (issue) =>
        issue.artifactId === "art-3" &&
        issue.fieldPath !== "candidateDescription"
    ),
    "The raw API contract field must be independently unsafe"
  );
  assert.equal(
    buildAiWorkPackRedactedCompanySafePreview(scenarioInput, initial),
    null
  );

  let calls = 0;
  let observed: unknown;
  try {
    await generateScenarioDataPack({
      input: scenarioInput,
      env: testEnv(),
      cacheEnabled: false,
      requestWorkPack: async (options) => {
        calls += 1;
        const output =
          calls === 1
            ? initial
            : sharedRepairPatch({
                options,
                replacementText: SAFE_DESCRIPTION,
                fragmentSource: initial,
              });
        return { ok: true as const, output, rawOutput: output };
      },
    });
  } catch (error) {
    observed = error;
  }
  assert.ok(isScenarioWorkPackGenerationFailedError(observed));
  if (!isScenarioWorkPackGenerationFailedError(observed)) return;
  assert.equal(observed.outcome, "BLOCKED_UNSAFE");
  assert.equal(observed.diagnostics?.candidateSafePreviewBuilt, false);
  assert.equal(observed.diagnostics?.previewRedactionCount, 0);
  assert.equal(observed.candidateSafePreview, undefined);
}

function validatorCanonicalizerAndCandidateBoundaryAreImmutable() {
  const scenarioInput = inputFixture();
  const source = remainingFixture();
  const before = clone(source);
  validateAiWorkPackCandidateArtifactBoundary(scenarioInput, source);
  assert.deepEqual(source, before, "Candidate validator must not mutate input");
  const canonical = canonicalizeAiWorkPackLogicalEvidence(
    scenarioInput,
    source
  );
  assert.deepEqual(source, before, "Canonicalizer must not mutate input");
  assert.equal(
    canonical.workPack.artifacts.find((artifact) => artifact.id === "art-3")
      ?.candidateDescription,
    UNSAFE_DESCRIPTION,
    "Canonicalization must not clear candidateDescription"
  );
  const redacted = buildAiWorkPackRedactedCompanySafePreview(
    scenarioInput,
    source
  );
  assert.ok(redacted);
  assert.deepEqual(source, before, "Redacted preview must remain a DTO projection");
  assert.equal(
    "description" in
      redacted.preview.artifacts.find((artifact) => artifact.id === "art-3")!,
    false
  );

  assert.equal(
    getScenarioPackageVisibilityBlockReason({
      scenarioDataPackGenerationMetadata: {
        outcome: "DEGRADED_UNREPAIRED",
        candidatePublishable: false,
        scenarioPackageReady: false,
        validationReport: { ok: false },
      },
    }),
    "validation_failed"
  );
  assert.equal(
    getScenarioPackageVisibilityBlockReason({
      scenarioDataPackGenerationMetadata: {
        outcome: "DEGRADED_UNREPAIRED",
        candidatePublishable: false,
        scenarioPackageReady: false,
        validationReport: { ok: true },
      },
    }),
    "candidate_boundary_closed"
  );
}

async function main() {
  await exactSuccessfulRepairIsFieldOnlyAndReady();
  await unchangedRepairBuildsRedactedCompanyPreview();
  await unissuedFieldIsRejectedWithoutMutation();
  await rawArtifactLeakageRemainsBlocked();
  malformedPresentationPatchesFailClosed();
  validatorCanonicalizerAndCandidateBoundaryAreImmutable();
  console.log("Phase 1.2 candidate presentation repair tests passed");
}

void main();
