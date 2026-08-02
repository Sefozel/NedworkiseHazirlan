import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { PrismaClient } from "@prisma/client";
import type { AiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import { buildMaviLimanQaP21Fixture } from "./candidate-evidence-maviliman-p21-fixtures";
import { artifactContent } from "./scenario-work-pack-ai-fixtures";

const runId =
  `p21_select_route_${Date.now().toString(36)}_` + randomUUID().slice(0, 8);
const liveDatabasePath = resolve(process.cwd(), "prisma/dev.db");
const companyId = `${runId}_company`;
const userId = `${runId}_user`;
const sessionToken = `${runId}_session_token`;
const sessionTokenHash = createHash("sha256")
  .update(sessionToken)
  .digest("base64url");
const jobAnalysisId = `${runId}_job`;
const suggestionId = `${runId}_suggestion`;

type ProviderRequest = {
  authorization: string | undefined;
  body: Record<string, unknown>;
};

async function main() {
  const inheritedDatabaseUrl = process.env.DATABASE_URL;
  const liveBefore = snapshotFile(liveDatabasePath);
  const temporaryRoot = realpathSync(
    mkdtempSync(join(tmpdir(), "neda-p21-select-route-"))
  );
  const databasePath = join(temporaryRoot, "route.db");
  const databaseUrl = `file:${databasePath}`;
  assertSafeTemporaryDatabase(databaseUrl, temporaryRoot);

  const { input, initial, corrected } = buildMaviLimanQaP21Fixture();
  const repaired = maviP21TypedRelocationRepair(initial, corrected);
  const providerRequests: ProviderRequest[] = [];
  let client: PrismaClient | undefined;
  let nextServer: ChildProcess | undefined;
  let providerServer: Server | undefined;
  let nextOutput = "";

  try {
    createTemporarySchema(databasePath);
    process.env.DATABASE_URL = databaseUrl;
    const {
      resolveScenarioWorkPackContractVersions,
      resolveScenarioWorkPackProviderUrl,
    } = await import("../lib/scenario-work-pack-ai");
    const { PrismaClient } = await import("@prisma/client");
    client = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await seedDatabase(client);

    const providerPort = await availablePort();
    providerServer = createProviderServer({
      outputs: [
        initial,
        (body: Record<string, unknown>) =>
          buildRepairResponseFromProviderSchema(body, repaired),
      ],
      requests: providerRequests,
    });
    await listen(providerServer, providerPort);
    const providerUrl = `http://127.0.0.1:${providerPort}/v1/responses`;
    assertProviderOverrideSafety(
      providerUrl,
      resolveScenarioWorkPackProviderUrl
    );

    const routePort = await availablePort();
    nextServer = startNextServer({
      databaseUrl,
      port: routePort,
      providerUrl,
      onOutput: (chunk) => {
        nextOutput = `${nextOutput}${chunk}`.slice(-40_000);
      },
    });
    const baseUrl = `http://127.0.0.1:${routePort}`;
    await waitForSelectRoute(baseUrl, nextServer, () => nextOutput);

    const response = await fetch(
      `${baseUrl}/api/scenario-suggestions/${suggestionId}/select`,
      {
        method: "POST",
        headers: { Cookie: `neda_session=${sessionToken}` },
        signal: AbortSignal.timeout(60_000),
      }
    );
    const responseBody = (await response.json()) as Record<string, unknown>;
    assert.equal(
      response.status,
      200,
      `selection route failed: ${JSON.stringify(responseBody)}\n${nextOutput}`
    );
    assert.equal(responseBody.ok, true);

    assert.equal(
      providerRequests.length,
      2,
      "captured invalid output must use exactly one generation and one shared repair"
    );
    assert.equal(providerRequests[0]?.authorization, "Bearer route-test-key");
    assert.equal(providerRequests[1]?.authorization, "Bearer route-test-key");
    const firstPrompt = JSON.stringify(providerRequests[0]?.body.input ?? null);
    const repairPrompt = JSON.stringify(providerRequests[1]?.body.input ?? null);
    assert.doesNotMatch(firstPrompt, /ARTIFACT_DECLARED_SAMPLE_DATA_MISSING/);
    assert.match(repairPrompt, /ARTIFACT_DECLARED_SAMPLE_DATA_MISSING/);
    assert.match(repairPrompt, /EVALUATOR_EVIDENCE_SEMANTIC_TYPE_MISMATCH/);
    assert.match(repairPrompt, /candidate-artifact-evidence-contract-v3/);

    const [stagingRows, packageRows, flightRows, selected, providerEvents] =
      await Promise.all([
        client.scenarioPackageStaging.findMany({
          where: { jobAnalysisId },
        }),
        client.scenarioPackage.findMany({ where: { jobAnalysisId } }),
        client.scenarioPackageGenerationFlight.findMany({
          where: { jobAnalysisId },
        }),
        client.scenarioSuggestion.findUniqueOrThrow({
          where: { id: suggestionId },
        }),
        client.aiDebugEvent.findMany({
          where: {
            jobAnalysisId,
            stage: "work_pack_generation",
            provider: "openai",
          },
          orderBy: { createdAt: "asc" },
        }),
      ]);
    assert.equal(
      stagingRows.length,
      1,
      "route must create exactly one staging row"
    );
    assert.equal(
      packageRows.length,
      1,
      "route must create exactly one package row"
    );
    assert.equal(
      flightRows.length,
      1,
      "route must complete exactly one generation flight"
    );

    const staging = stagingRows[0]!;
    const scenarioPackage = packageRows[0]!;
    const flight = flightRows[0]!;
    assert.equal(staging.status, "COMMITTED");
    assert.equal(staging.committedScenarioPackageId, scenarioPackage.id);
    assert.equal(scenarioPackage.sourceScenarioSuggestionId, suggestionId);
    assert.equal(flight.status, "COMPLETED");
    assert.equal(flight.scenarioPackageId, scenarioPackage.id);
    assert.equal(flight.stagingId, staging.id);
    assert.equal(selected.isSelected, true);
    assert.ok(selected.selectedAt);

    const pendingProviderEvents = providerEvents.filter(
      (event) => event.status === "pending"
    );
    const successfulProviderEvents = providerEvents.filter(
      (event) => event.status === "success"
    );
    assert.equal(pendingProviderEvents.length, 2);
    assert.equal(successfulProviderEvents.length, 2);
    for (const event of pendingProviderEvents) {
      const metadata = JSON.parse(event.metadataJson ?? "{}") as Record<
        string,
        unknown
      >;
      assert.equal(
        Object.hasOwn(metadata, "generatedSourceCodeArtifactCount"),
        false,
        "pending provider telemetry must not publish an unmeasured source count"
      );
      assert.equal(
        Object.hasOwn(metadata, "generatedRequiredQuestionReferenceCount"),
        false,
        "pending provider telemetry must not publish an unmeasured reference count"
      );
    }
    for (const event of successfulProviderEvents) {
      const metadata = JSON.parse(event.metadataJson ?? "{}") as Record<
        string,
        unknown
      >;
      assert.equal(metadata.source, "OPENAI_RESPONSE_PARSED");
      assert.equal(typeof metadata.workPackAttemptId, "string");
      assert.equal(
        typeof metadata.generationContractSemanticHash,
        "string"
      );
      assert.equal(
        typeof metadata.generationContractSnapshotHash,
        "string"
      );
      assert.equal(
        typeof metadata.generationExecutionIdentityHash,
        "string"
      );
      if (metadata.retryAttempt === 0) {
        assert.equal(metadata.generatedSourceCodeArtifactCount, 1);
        assert.equal(metadata.generatedRequiredQuestionReferenceCount, 4);
      } else {
        assert.equal(
          Object.hasOwn(metadata, "generatedSourceCodeArtifactCount"),
          false,
          "repair patch telemetry must not publish a full-output source count"
        );
        assert.equal(
          Object.hasOwn(
            metadata,
            "generatedRequiredQuestionReferenceCount"
          ),
          false,
          "repair patch telemetry must not publish a full-output reference count"
        );
      }
    }
    const repairedProviderEvent = successfulProviderEvents.find((event) => {
      const metadata = JSON.parse(event.metadataJson ?? "{}") as Record<
        string,
        unknown
      >;
      return metadata.retryAttempt === 1;
    });
    assert.ok(
      repairedProviderEvent,
      "the repaired provider success event is missing"
    );

    const storedPack = JSON.parse(
      scenarioPackage.scenarioDataPackJson ?? "null"
    ) as {
      durationMinutes?: unknown;
      artifacts?: unknown[];
      answerSections?: unknown[];
      packHash?: unknown;
    };
    const evaluation = JSON.parse(
      scenarioPackage.scenarioDataPackEvaluationJson ?? "null"
    ) as {
      generationMetadata?: Record<string, unknown>;
    };
    const prepared = JSON.parse(staging.preparedPackageJson) as {
      identity?: Record<string, unknown>;
      generationMetadata?: Record<string, unknown>;
      publicPack?: { packHash?: unknown };
    };
    assert.equal(storedPack.durationMinutes, input.assessmentDurationMinutes);
    assert.equal(storedPack.artifacts?.length, 4);
    assert.equal(storedPack.answerSections?.length, 4);
    assert.equal(storedPack.packHash, scenarioPackage.scenarioDataPackHash);
    assert.equal(prepared.publicPack?.packHash, storedPack.packHash);
    assert.equal(evaluation.generationMetadata?.repairCount, 1);
    assert.equal(evaluation.generationMetadata?.repairApplied, true);

    const versions = resolveScenarioWorkPackContractVersions();
    for (const key of [
      "promptVersion",
      "schemaVersion",
      "compilerVersion",
      "candidateArtifactPolicyVersion",
      "candidateArtifactEvidenceContractVersion",
      "questionEvidenceClosureVersion",
    ] as const) {
      assert.equal(
        prepared.identity?.[key],
        versions[key],
        `${key} identity mismatch`
      );
      const generationMetadataKey =
        key === "compilerVersion" ? "artifactGeneratorVersion" : key;
      assert.equal(
        prepared.generationMetadata?.[generationMetadataKey],
        versions[key],
        `${key} generation metadata mismatch`
      );
    }

    assert.equal(
      (responseBody.scenarioPackage as Record<string, unknown> | undefined)?.id,
      scenarioPackage.id
    );
    assert.equal(
      (responseBody.suggestion as Record<string, unknown> | undefined)?.id,
      suggestionId
    );

    console.log("P2.1 scenario selection HTTP route test passed", {
      providerCalls: providerRequests.length,
      stagingRows: stagingRows.length,
      scenarioPackages: packageRows.length,
      generationFlights: flightRows.length,
      scenarioPackageId: scenarioPackage.id,
    });
  } finally {
    if (nextServer) await stopChild(nextServer);
    if (providerServer) await closeServer(providerServer);
    if (client) await client.$disconnect();
    if (inheritedDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = inheritedDatabaseUrl;
    assert.deepEqual(
      snapshotFile(liveDatabasePath),
      liveBefore,
      "prisma/dev.db changed while the disposable route test was running"
    );
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
}

function assertProviderOverrideSafety(
  providerUrl: string,
  resolveProviderUrl: (env?: Partial<NodeJS.ProcessEnv>) => string
) {
  const production = resolveProviderUrl({
    NODE_ENV: "production",
    NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
    NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
  });
  assert.equal(production, "https://api.openai.com/v1/responses");
  assert.equal(
    resolveProviderUrl({
      NODE_ENV: "development",
      NEDA_SCENARIO_ROUTE_TEST_MODE: "0",
      NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
    }),
    "https://api.openai.com/v1/responses"
  );
  assert.throws(
    () =>
      resolveProviderUrl({
        NODE_ENV: "development",
        NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
        NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL:
          "https://example.com/v1/responses",
      }),
    /test-provider configuration is invalid/,
    "enabled route tests must reject external providers without fallback"
  );
  assert.equal(
    resolveProviderUrl({
      NODE_ENV: "development",
      NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
      NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
    }),
    providerUrl
  );
}

async function seedDatabase(client: PrismaClient) {
  const { input, corrected } = buildMaviLimanQaP21Fixture();
  assert.ok(input.selectedScenarioTitle);
  assert.ok(input.companyContext);
  const selectedScenarioTitle = input.selectedScenarioTitle;
  const companyContext = input.companyContext;
  const selectedScenarioSnapshot = input.selectedScenarioSnapshot as {
    evaluationTaskClass?: unknown;
    taskClass?: unknown;
  };
  await client.companyProfile.create({
    data: {
      id: companyId,
      companyName: runId,
      sector: "Port operations technology",
      productType: "B2B SaaS",
      targetUsers: "Port operations teams",
      companyDescription: "Disposable MaviLiman P2.1 route fixture",
      realBusinessProblems: "Synthetic berth-assignment consistency failures",
    },
  });
  await client.user.create({
    data: {
      id: userId,
      name: "P2.1 Route Company User",
      email: `${runId}@route.invalid`,
      passwordHash: "test-only",
      role: "COMPANY",
    },
  });
  await client.companyMembership.create({
    data: { userId, companyProfileId: companyId, role: "OWNER" },
  });
  await client.session.create({
    data: {
      id: `${runId}_session`,
      userId,
      sessionTokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  await client.jobAnalysis.create({
    data: {
      id: jobAnalysisId,
      companyProfileId: companyId,
      jobTitle: input.jobTitle,
      roleFamily: input.roleFamily,
      seniority: input.seniority ?? "Mid",
      jobPostText:
        "MaviLiman QA automation role using synthetic API, runtime log, Playwright, and observed run evidence.",
      firstMonthResponsibilities:
        "Investigate operation-state failures using typed candidate-visible evidence.",
      successDefinition:
        "Separate schema contracts from observed values and ground conclusions in visible evidence.",
      techStack: JSON.stringify(input.testedSkills),
      mustHaveSkills: JSON.stringify(input.testedSkills),
      niceToHaveSkills: JSON.stringify(input.supportingSkills),
      criticalSkillAreas: JSON.stringify(input.measuredSkillAreas),
      evaluationPriorities: "[]",
      analysisDepth: "STANDARD",
      candidateTimeLimit: `${input.assessmentDurationMinutes} minutes`,
      scenarioPreference: "QA investigation",
      analysisOutputJson: JSON.stringify({
        recommendedScenarioType: input.scenarioType,
      }),
      scenarioBriefJson: JSON.stringify({
        measuredSkillAreas: input.measuredSkillAreas,
      }),
      draftInputJson: "{}",
    },
  });
  await client.scenarioSuggestion.create({
    data: {
      id: suggestionId,
      jobAnalysisId,
      variant: "DIFFERENTIATING",
      scenarioMode: "STANDARD_SCENARIO",
      title: selectedScenarioTitle,
      scenarioType: input.scenarioType,
      difficulty: "Medium",
      estimatedDurationMinutes: input.assessmentDurationMinutes ?? 45,
      companyContext,
      problemContext: input.problemContext,
      reportedProblemJson: JSON.stringify(input.reportedProblems),
      candidateTask: input.candidateTask,
      answerFieldsJson: JSON.stringify(
        corrected.questions.map((question) => question.id)
      ),
      measuredSkillAreasJson: JSON.stringify(input.measuredSkillAreas),
      testedSkillsJson: JSON.stringify(input.testedSkills),
      supportingSkillsJson: JSON.stringify(input.supportingSkills),
      expectedStrongSignalsJson: JSON.stringify(
        corrected.hiddenEvaluator.strongSignals
      ),
      weakSignalsJson: JSON.stringify(corrected.hiddenEvaluator.weakSignals),
      followUpQuestionsJson: JSON.stringify(
        corrected.ownershipPrompts.map((prompt) => prompt.prompt)
      ),
      rubricProfile: "maviliman-qa-evidence-semantics-mid-v1",
      companyExplanation: "Captured MaviLiman P2.1 route fixture",
      isAiGenerated: true,
      aiProvider: "openai",
      aiModel: "route-test-model",
      aiMetadataJson: JSON.stringify({
        evaluationApproach: input.evaluationApproach,
        evaluationTaskClass:
          selectedScenarioSnapshot.evaluationTaskClass ?? null,
        taskClass: selectedScenarioSnapshot.taskClass ?? null,
        approvedEvaluationPlanHash: null,
      }),
      source: "AI",
      generationKey: `${runId}:DIFFERENTIATING`,
    },
  });
}

function createProviderServer({
  outputs,
  requests,
}: {
  outputs: Array<
    unknown | ((body: Record<string, unknown>) => unknown)
  >;
  requests: ProviderRequest[];
}) {
  return createServer(async (request, response) => {
    try {
      assert.equal(request.method, "POST");
      assert.equal(request.url, "/v1/responses");
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(Buffer.from(chunk));
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<
        string,
        unknown
      >;
      requests.push({
        authorization: request.headers.authorization,
        body,
      });
      const configuredOutput = outputs[requests.length - 1];
      const output =
        typeof configuredOutput === "function"
          ? configuredOutput(body)
          : configuredOutput;
      if (!output) {
        response.writeHead(500, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ error: "unexpected provider call" }));
        return;
      }
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          id: `${runId}_provider_${requests.length}`,
          status: "completed",
          output_text: JSON.stringify(output),
          usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        })
      );
    } catch (error) {
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  });
}

function maviP21TypedRelocationRepair(
  initial: AiWorkPackOutput,
  corrected: AiWorkPackOutput
) {
  const byId = (output: AiWorkPackOutput, id: string) => {
    const artifact = output.artifacts.find(
      (candidate) => candidate.id === id
    );
    assert.ok(artifact);
    return artifact;
  };
  const api = byId(initial, "art-1");
  const logs = byId(initial, "art-2");
  const source = byId(initial, "art-3");
  const runs = byId(initial, "art-4");
  const facts = [
    api.content.context,
    ...logs.content.notes,
    logs.content.context,
    ...source.content.notes,
    source.content.component,
    source.content.screenName,
    source.content.context,
    ...runs.content.notes,
    runs.content.context,
  ].filter(
    (value): value is string =>
      typeof value === "string" && value.trim().length > 0
  );
  return {
    ...corrected,
    artifacts: corrected.artifacts.map((artifact) =>
      artifact.id !== "art-2"
        ? artifact
        : {
            ...artifact,
            content: artifactContent({
              ...artifact.content,
              logLines: [
                ...artifact.content.logLines,
                ...facts.map((message, index) => ({
                  timestamp: null,
                  level: "INFO",
                  message,
                  correlationId: `typed-relocation-${index + 1}`,
                })),
              ],
            }),
          }
    ),
  };
}

function buildRepairResponseFromProviderSchema(
  body: Record<string, unknown>,
  corrected: AiWorkPackOutput
) {
  const schema = repairSchemaRecord(body);
  const properties = objectRecord(schema.properties);
  const result: Record<string, unknown> = {
    version: firstSchemaEnum(properties.version),
    evaluatorEvidenceReplacements: repairArrayItemSchemas(
      properties.evaluatorEvidenceReplacements
    ).map((item) => {
      const itemProperties = objectRecord(item.properties);
      const questionId = firstSchemaEnum(itemProperties.questionId);
      const criterionId = firstSchemaEnum(itemProperties.criterionId);
      const allowed = schemaEnumValues(
        objectRecord(itemProperties.replacementRefKeys).items
      );
      const desired =
        corrected.questions
          .find((question) => question.id === questionId)
          ?.rubricCriteria.find(
            (criterion) => criterion.id === criterionId
          )
          ?.evidenceRefs.map(
            (reference) =>
              `${reference.artifactId}:${reference.fieldId}`
          )
          .filter((reference) => allowed.includes(reference)) ?? [];
      return {
        questionId,
        criterionId,
        oldRefKey: firstSchemaEnum(itemProperties.oldRefKey),
        replacementRefKeys:
          desired.length > 0 ? desired : allowed.slice(0, 1),
      };
    }),
    expectedFindingEvidenceReplacements: repairArrayItemSchemas(
      properties.expectedFindingEvidenceReplacements
    ).map((item) => {
      const itemProperties = objectRecord(item.properties);
      const expectedFindingId = firstSchemaEnum(
        itemProperties.expectedFindingId
      );
      const allowed = schemaEnumValues(
        objectRecord(itemProperties.replacementRefKeys).items
      );
      const desired =
        corrected.expectedFindings
          .find((finding) => finding.id === expectedFindingId)
          ?.requiredEvidenceRefs.map(
            (reference) =>
              `${reference.artifactId}:${reference.fieldId}`
          )
          .filter((reference) => allowed.includes(reference)) ?? [];
      return {
        expectedFindingId,
        oldRefKey: firstSchemaEnum(itemProperties.oldRefKey),
        replacementRefKeys:
          desired.length > 0 ? desired : allowed.slice(0, 1),
      };
    }),
  };

  if (properties.issueOwnedFragments) {
    const fragmentProperties = objectRecord(
      objectRecord(properties.issueOwnedFragments).properties
    );
    const selectedIds = (schemaValue: unknown) =>
      new Set(
        repairArrayItemSchemas(schemaValue).map((item) =>
          firstSchemaEnum(objectRecord(item.properties).id)
        )
      );
    const select = <T extends { id: string }>(
      values: readonly T[],
      schemaValue: unknown
    ) => {
      const ids = selectedIds(schemaValue);
      return values.filter((value) => ids.has(value.id));
    };
    result.issueOwnedFragments = {
      artifacts: select(
        corrected.artifacts,
        fragmentProperties.artifacts
      ),
      questions: select(
        corrected.questions,
        fragmentProperties.questions
      ),
      businessRules: select(
        corrected.businessRules,
        fragmentProperties.businessRules
      ),
      expectedFindings: select(
        corrected.expectedFindings,
        fragmentProperties.expectedFindings
      ),
      ownershipPrompts: select(
        corrected.ownershipPrompts,
        fragmentProperties.ownershipPrompts
      ),
      hiddenEvaluator:
        objectRecord(fragmentProperties.hiddenEvaluator).type === "null"
          ? null
          : corrected.hiddenEvaluator,
    };
  }

  if (properties.candidatePresentationTextReplacements) {
    result.candidatePresentationTextReplacements =
      repairArrayItemSchemas(
        properties.candidatePresentationTextReplacements
      ).map((item) => {
        const itemProperties = objectRecord(item.properties);
        const artifactId = firstSchemaEnum(itemProperties.artifactId);
        const artifact = corrected.artifacts.find(
          (candidate) => candidate.id === artifactId
        );
        assert.ok(artifact);
        return {
          artifactId,
          field: firstSchemaEnum(itemProperties.field),
          expectedOriginalTextHash: firstSchemaEnum(
            itemProperties.expectedOriginalTextHash
          ),
          replacementText: artifact.candidateDescription,
        };
      });
  }

  return result;
}

function repairSchemaRecord(body: Record<string, unknown>) {
  return objectRecord(
    objectRecord(objectRecord(body.text).format).schema
  );
}

function repairArrayItemSchemas(value: unknown) {
  const items = objectRecord(objectRecord(value).items);
  if (Array.isArray(items.anyOf)) {
    return items.anyOf.map(objectRecord);
  }
  const properties = objectRecord(items.properties);
  return Object.keys(properties).length === 0 ? [] : [items];
}

function schemaEnumValues(value: unknown): string[] {
  const values = objectRecord(value).enum;
  assert.ok(Array.isArray(values));
  assert.ok(values.every((item) => typeof item === "string"));
  return values;
}

function firstSchemaEnum(value: unknown) {
  const values = schemaEnumValues(value);
  assert.ok(values[0]);
  return values[0];
}

function objectRecord(value: unknown): Record<string, unknown> {
  assert.ok(value && typeof value === "object" && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function createTemporarySchema(databasePath: string) {
  const migrationsRoot = resolve(process.cwd(), "prisma/migrations");
  for (const migrationName of readdirSync(migrationsRoot).sort()) {
    if (!/^\d+/.test(migrationName)) continue;
    const migrationPath = resolve(
      migrationsRoot,
      migrationName,
      "migration.sql"
    );
    const migrated = spawnSync("/usr/bin/sqlite3", [databasePath], {
      cwd: process.cwd(),
      input: `.bail on\n${readFileSync(migrationPath, "utf8")}`,
      encoding: "utf8",
    });
    assert.equal(
      migrated.status,
      0,
      `temporary migration ${migrationName} failed: ${migrated.stderr}`
    );
  }
}

function startNextServer({
  databaseUrl,
  port,
  providerUrl,
  onOutput,
}: {
  databaseUrl: string;
  port: number;
  providerUrl: string;
  onOutput: (chunk: string) => void;
}) {
  const child = spawn(
    process.execPath,
    [
      resolve(process.cwd(), "node_modules/next/dist/bin/next"),
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "development",
        DATABASE_URL: databaseUrl,
        NEXT_TELEMETRY_DISABLED: "1",
        ENABLE_AI_DEBUG_PAYLOADS: "true",
        AI_SCENARIO_PROVIDER: "openai",
        AI_SCENARIO_API_KEY: "route-test-key",
        AI_SCENARIO_MODEL: "gpt-4.1",
        AI_SCENARIO_REQUEST_TIMEOUT_MS: "10000",
        SCENARIO_WORK_PACK_MAX_GENERATION_MS: "30000",
        SCENARIO_WORK_PACK_RETRY_DELAY_MS: "100",
        NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
        NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  child.stdout?.on("data", (chunk) => onOutput(String(chunk)));
  child.stderr?.on("data", (chunk) => onOutput(String(chunk)));
  return child;
}

async function waitForSelectRoute(
  baseUrl: string,
  server: ChildProcess,
  output: () => string
) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next server exited early (${server.exitCode}):\n${output()}`);
    }
    try {
      const response = await fetch(
        `${baseUrl}/api/scenario-suggestions/${suggestionId}/select`,
        { signal: AbortSignal.timeout(2_000) }
      );
      if (response.status > 0) return;
    } catch {
      // Readiness is based on the real route responding, not a fixed delay.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 150));
  }
  throw new Error(`Next selection route did not become ready:\n${output()}`);
}

async function availablePort() {
  const reservation = createServer();
  await new Promise<void>((resolveListen, rejectListen) => {
    reservation.once("error", rejectListen);
    reservation.listen(0, "127.0.0.1", resolveListen);
  });
  const address = reservation.address();
  assert.ok(address && typeof address === "object");
  const port = address.port;
  await closeServer(reservation);
  return port;
}

async function listen(server: Server, port: number) {
  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(port, "127.0.0.1", resolveListen);
  });
}

async function closeServer(server: Server) {
  if (!server.listening) return;
  await new Promise<void>((resolveClose, rejectClose) => {
    server.close((error) => (error ? rejectClose(error) : resolveClose()));
  });
}

async function stopChild(server: ChildProcess) {
  if (server.exitCode !== null) return;
  server.kill("SIGTERM");
  await Promise.race([
    once(server, "exit"),
    new Promise((resolveTimeout) => setTimeout(resolveTimeout, 5_000)),
  ]);
  if (server.exitCode === null) {
    server.kill("SIGKILL");
    await once(server, "exit");
  }
}

function assertSafeTemporaryDatabase(databaseUrl: string, temporaryRoot: string) {
  const parsed = new URL(databaseUrl);
  assert.equal(parsed.protocol, "file:");
  const databasePath = resolve(decodeURIComponent(parsed.pathname));
  assert.ok(isWithin(databasePath, temporaryRoot));
  assert.ok(isAbsolute(databasePath));
  assert.notEqual(databasePath, liveDatabasePath);
  assert.doesNotMatch(databasePath, /(?:^|\/)prisma\/dev\.db$/);
}

function isWithin(candidate: string, root: string) {
  const path = relative(root, candidate);
  return (
    path === "" ||
    (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path))
  );
}

function snapshotFile(path: string) {
  if (!existsSync(path)) return { exists: false as const };
  const stat = statSync(path, { bigint: true });
  return {
    exists: true as const,
    mtimeNs: stat.mtimeNs.toString(),
    size: stat.size.toString(),
    ino: stat.ino.toString(),
  };
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
