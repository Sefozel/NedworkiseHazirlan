import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { PrismaClient } from "@prisma/client";
import type { AiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import type { ScenarioDataPackBuildInput } from "../lib/scenario-work-pack";
import capturedInitialJson from "./fixtures/candidate-evidence-maviliman-p23-initial.json";
import capturedInputJson from "./fixtures/candidate-evidence-maviliman-p23-input.json";
import capturedRepairPatchJson from "./fixtures/candidate-evidence-maviliman-p23-repair-patch.json";

const capturedInput =
  capturedInputJson as unknown as ScenarioDataPackBuildInput;
const capturedInitial = capturedInitialJson as unknown as AiWorkPackOutput;
const capturedRepairPatch = capturedRepairPatchJson as unknown;
const runId =
  `p23_select_route_${Date.now().toString(36)}_` + randomUUID().slice(0, 8);
const liveDatabasePath = resolve(process.cwd(), "prisma/dev.db");
const companyId = `${runId}_company`;
const userId = `${runId}_user`;
const sessionToken = `${runId}_session_token`;
const sessionTokenHash = createHash("sha256")
  .update(sessionToken)
  .digest("base64url");
const jobAnalysisId = capturedInput.jobAnalysisId;
const suggestionId = capturedInput.selectedScenarioId;
const allQuestionIds = ["q_1", "q_2", "q_3", "q_4"];
const expectedArtifactIdsByQuestion = {
  q_1: ["art_1", "art_2", "art_3", "art_4"],
  q_2: ["art_1", "art_2", "art_4", "art_5"],
  q_3: ["art_1", "art_2", "art_3", "art_4"],
  q_4: ["art_1", "art_2", "art_3", "art_4", "art_5"],
} as const;

// These two immutable strings are the approved inputs that produced the
// captured P2.3 input hashes. They are copied into disposable SQLite only.
const capturedApprovedEvaluationPlanJson =
  "{\"schemaVersion\":\"approved-evaluation-plan-v1\",\"catalogVersion\":\"evaluation-framework-v1\",\"approvedJobAnalysisId\":\"cmrtdoid20002l0oxqqq7ztc8\",\"evaluationIntent\":\"balanced_evidence\",\"measurementAreaIds\":[\"problem_framing\",\"evidence_based_reasoning\",\"validation_quality\",\"code_reading_debugging\",\"data_flow_integration\"],\"customMeasurementAreas\":[],\"priorityIds\":[\"correctness_quality\",\"validation_testing\",\"technical_communication\",\"operational_reliability\"],\"approachId\":\"debugging_root_cause\",\"customApproach\":null,\"durationMinutes\":45,\"depth\":\"balanced\",\"companyNotes\":null,\"approvedBy\":\"company_user\",\"approvedAt\":\"2026-07-20T15:27:06.087Z\",\"sourceAiPlanRunId\":\"resp-d379c080-2ba0-45bd-8b64-84ae0c3bef49\",\"planInputHash\":\"e3b88dfeecceeb42f5b5d6b208031468741b2337861e26239452d17a8c0f21ad\"}";
const capturedScenarioBriefJson =
  "{\"companyName\":\"MaviLiman Teknolojileri\",\"sector\":\"Liman Operasyon Otomasyonu ve Denizcilik Yazılımları\",\"sectorSelection\":{\"source\":\"CUSTOM\",\"catalogId\":null,\"label\":\"Liman Operasyon Otomasyonu ve Denizcilik Yazılımları\"},\"productType\":\"B2B SaaS operasyon paneli, gerçek zamanlı liman takip sistemi ve saha uygulaması\",\"targetUsers\":\"Liman operasyon merkezleri, vardiya amirleri, terminal planlama ekipleri ve saha personelleri\",\"roleFamily\":\"QA/Test Automation\",\"seniority\":\"Mid\",\"jobTitle\":\"Mid QA / Test Automation Engineer\",\"candidateTimeLimit\":\"45 dakika\",\"scenarioPreference\":\"Debugging / root cause\",\"recommendedScenarioType\":\"Debugging / root cause\",\"scenarioContext\":\"Mid QA / Test Automation Engineer rolü için Debugging / root cause yaklaşımıyla Problem çerçeveleme, Kanıta dayalı akıl yürütme, Doğrulama kalitesi, Kod okuma ve debugging, Veri akışı ve entegrasyon alanlarını ölçen onaylı değerlendirme planı kullanılacak.\",\"problemContext\":[\"Gece vardiyalarında bir geminin rıhtım ataması değiştirildiğinde sistem API ve WebSocket üzerinden yeni bilgiyi yayınlıyor. Ancak Playwright testleri bazı çalıştırmalarda güncel rıhtım değerini, bazı çalıştırmalarda ise önceki değeri görüyor.\",\"Aynı senaryo geliştiricinin bilgisayarında çoğunlukla geçerken CI ortamında aralıklı olarak başarısız oluyor. Test raporlarında API yanıtı, WebSocket olay sırası, istemci cache durumu ve ekranın güncellendiği an arasında tutarsızlıklar bulunuyor.\",\"Bu roldeki kişi hatayı yeniden üretmeli, güvenilir kanıtları birbirinden ayırmalı ve testi yalnız bekleme süresini artırarak geçici biçimde düzeltmek yerine kararlı bir doğrulama yaklaşımı tasarlamalıdır.\"],\"measuredSkillAreas\":[\"Problem çerçeveleme\",\"Kanıta dayalı akıl yürütme\",\"Doğrulama kalitesi\",\"Kod okuma ve debugging\",\"Veri akışı ve entegrasyon\"],\"testedSkills\":[\"Test Automation\",\"API Testing\",\"Debugging\",\"Test Design\",\"CI/CD\"],\"supportingSkills\":[\"SQL\",\"Performance Testing\",\"Accessibility Testing\"],\"expectedSignals\":[\"Doğruluk ve kalite\",\"Doğrulama ve test\",\"Teknik iletişim\",\"Operasyonel güvenilirlik\"],\"followUpDirections\":[\"Problem çerçeveleme\",\"Kanıta dayalı akıl yürütme\",\"Doğrulama kalitesi\",\"Kod okuma ve debugging\",\"Veri akışı ve entegrasyon\"],\"successDefinition\":\"Sadece testi geçirmeye odaklanmaz; hatanın hangi koşulda oluştuğunu kanıtlarla açıklar, test ile ürün hatasını birbirinden ayırır ve tekrar üretilebilir, kararlı bir doğrulama yaklaşımı kurar.\",\"practicalHiringInfo\":{\"location\":\"\",\"workModel\":\"\",\"salaryCurrency\":\"TRY\",\"compensationNote\":\"\",\"startDateType\":\"\",\"startDate\":\"\",\"onCallExpectation\":\"\"},\"approvedEvaluationPlan\":{\"schemaVersion\":\"approved-evaluation-plan-v1\",\"catalogVersion\":\"evaluation-framework-v1\",\"evaluationIntent\":\"balanced_evidence\",\"measurementAreaIds\":[\"problem_framing\",\"evidence_based_reasoning\",\"validation_quality\",\"code_reading_debugging\",\"data_flow_integration\"],\"customMeasurementAreas\":[],\"priorityIds\":[\"correctness_quality\",\"validation_testing\",\"technical_communication\",\"operational_reliability\"],\"approachId\":\"debugging_root_cause\",\"durationMinutes\":45,\"depth\":\"balanced\",\"planInputHash\":\"e3b88dfeecceeb42f5b5d6b208031468741b2337861e26239452d17a8c0f21ad\"}}";

type ProviderRequest = {
  authorization: string | null;
  body: Record<string, unknown>;
};

async function main() {
  const inheritedDatabaseUrl = process.env.DATABASE_URL;
  const liveBefore = snapshotFile(liveDatabasePath);
  const temporaryRoot = realpathSync(
    mkdtempSync(join(tmpdir(), "neda-p23-select-route-"))
  );
  const databasePath = join(temporaryRoot, "route.db");
  const databaseUrl = `file:${databasePath}`;
  assertSafeTemporaryDatabase(databaseUrl, temporaryRoot);

  const providerRequests: ProviderRequest[] = [];
  let client: PrismaClient | undefined;
  let nextServer: ChildProcess | undefined;
  let providerServer: Server | undefined;
  let nextOutput = "";

  try {
    assert.equal(
      createHash("sha256")
        .update(capturedApprovedEvaluationPlanJson)
        .digest("hex"),
      capturedInput.approvedEvaluationPlanHash
    );
    assert.equal(
      hashText(capturedScenarioBriefJson),
      capturedInput.approvedJobContextHash
    );

    createTemporarySchema(databasePath);
    process.env.DATABASE_URL = databaseUrl;

    const {
      buildAiWorkPackPrompt,
      resolveScenarioWorkPackContractVersions,
      resolveScenarioWorkPackProviderUrl,
    } = await import("../lib/scenario-work-pack-ai");
    const { PrismaClient } = await import("@prisma/client");
    client = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await seedDatabase(client);

    const providerPort = await availablePort();
    const providerUrl = `http://127.0.0.1:${providerPort}/v1/responses`;
    providerServer = createProviderServer(providerRequests);
    await listen(providerServer, providerPort);
    assert.equal(
      resolveScenarioWorkPackProviderUrl({
        NODE_ENV: "development",
        NEDA_SCENARIO_ROUTE_TEST_MODE: "1",
        NEDA_SCENARIO_WORK_PACK_TEST_PROVIDER_URL: providerUrl,
      }),
      providerUrl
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
      "expected one generation and one constrained repair call"
    );
    assert.equal(providerRequests[0]?.authorization, "Bearer route-test-key");
    assert.equal(providerRequests[1]?.authorization, "Bearer route-test-key");
    assert.deepEqual(
      providerRequests[0]?.body.input,
      buildAiWorkPackPrompt(capturedInput),
      "the real route did not build the exact captured P2.3 input prompt"
    );
    const initialFormat = asRecord(
      asRecord(providerRequests[0]?.body.text).format
    );
    const repairFormat = asRecord(
      asRecord(providerRequests[1]?.body.text).format
    );
    assert.equal(initialFormat.name, "neda_ai_scenario_work_pack");
    assert.equal(repairFormat.name, "neda_work_pack_repair_patch");
    assert.notEqual(initialFormat.name, repairFormat.name);
    const repairPrompt = JSON.stringify(providerRequests[1]?.body.input);
    assert.match(repairPrompt, /art_4:\$visibleColumnId/);
    assert.match(repairPrompt, /art_4:ui_dock/);
    assert.match(repairPrompt, /art_4:result/);
    const repairMessages = asArray(providerRequests[1]?.body.input);
    const repairUserMessage = asRecord(repairMessages[1]);
    assert.equal(typeof repairUserMessage.content, "string");
    const repairEnvelope = parseRecord(String(repairUserMessage.content));
    assert.deepEqual(Object.keys(repairEnvelope).sort(), [
      "evaluatorEvidenceIssues",
      "expectedFindingEvidenceIssues",
      "rules",
      "task",
      "version",
    ]);
    assert.equal("candidateBrief" in repairEnvelope, false);
    assert.equal("previousWorkPack" in repairEnvelope, false);
    assert.equal("packageTitle" in repairEnvelope, false);

    const [stagingRows, packageRows, flightRows, selected, providerEvents, compileEvents] =
      await Promise.all([
        client.scenarioPackageStaging.findMany({ where: { jobAnalysisId } }),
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
        client.aiDebugEvent.findMany({
          where: {
            jobAnalysisId,
            stage: "work_pack_compile",
            provider: "internal",
            status: "success",
          },
        }),
      ]);

    assert.equal(stagingRows.length, 1, "route must create one staging row");
    assert.equal(packageRows.length, 1, "route must create one ScenarioPackage");
    assert.equal(flightRows.length, 1, "route must complete one flight");
    const staging = stagingRows[0]!;
    const scenarioPackage = packageRows[0]!;
    const flight = flightRows[0]!;
    assert.equal(staging.status, "COMMITTED");
    assert.equal(staging.committedScenarioPackageId, scenarioPackage.id);
    assert.equal(scenarioPackage.sourceScenarioSuggestionId, suggestionId);
    assert.equal(flight.status, "COMPLETED");
    assert.equal(flight.stagingId, staging.id);
    assert.equal(flight.scenarioPackageId, scenarioPackage.id);
    assert.equal(selected.isSelected, true);
    assert.ok(selected.selectedAt);

    assert.equal(
      providerEvents.filter((event) => event.status === "pending").length,
      2
    );
    assert.equal(
      providerEvents.filter((event) => event.status === "success").length,
      2
    );
    assert.equal(
      providerEvents.filter((event) => event.status === "failed").length,
      0
    );
    assert.deepEqual(
      providerEvents.map((event) => parseRecord(event.metadataJson).retryAttempt),
      [0, 0, 1, 1]
    );
    assert.equal(compileEvents.length, 1);
    assertCompileClosureTelemetry(parseRecord(compileEvents[0]!.metadataJson));

    const storedPack = parseRecord(scenarioPackage.scenarioDataPackJson);
    const evaluation = parseRecord(
      scenarioPackage.scenarioDataPackEvaluationJson
    );
    const prepared = parseRecord(staging.preparedPackageJson);
    const preparedPublicPack = asRecord(prepared.publicPack);
    const preparedEvaluatorPack = asRecord(prepared.evaluatorPack);
    const preparedMetadata = asRecord(prepared.generationMetadata);
    const evaluationMetadata = asRecord(evaluation.generationMetadata);
    const responsePackage = asRecord(responseBody.scenarioPackage);
    const responsePack = asRecord(responsePackage.scenarioDataPack);
    const responseMetadata = asRecord(
      responsePackage.scenarioDataPackGenerationMetadata
    );

    assert.deepEqual(
      {
        workPackBuilt: Boolean(preparedMetadata.source),
        finalCandidatePackageBuilt: Boolean(responsePack.packHash),
        validationPassed:
          asRecord(responseMetadata.validationReport).ok === true,
      },
      {
        workPackBuilt: true,
        finalCandidatePackageBuilt: true,
        validationPassed: true,
      }
    );

    assertClosureTelemetry(preparedMetadata);
    assertClosureTelemetry(evaluationMetadata);
    assertClosureTelemetry(responseMetadata);
    const versions = resolveScenarioWorkPackContractVersions();
    assert.equal(
      asRecord(prepared.identity).questionEvidenceClosureVersion,
      versions.questionEvidenceClosureVersion
    );
    assert.equal(
      asRecord(prepared.identity).logicalEvidenceIdentifierContractVersion,
      versions.logicalEvidenceIdentifierContractVersion
    );
    assert.equal(
      asRecord(prepared.identity).workPackRepairPatchVersion,
      versions.workPackRepairPatchVersion
    );
    assert.equal(preparedMetadata.repairCount, 1);
    assert.equal(preparedMetadata.repairApplied, true);
    assert.equal(preparedMetadata.repairPatchApplied, true);
    assert.equal(preparedMetadata.repairPatchNoProgress, false);
    assert.equal(preparedMetadata.generationAttempts, 1);
    assert.equal(preparedMetadata.placeholderIdentifierCount, 2);
    assert.equal(preparedMetadata.constrainedRepairChoiceCount, 6);
    assert.equal(preparedMetadata.unresolvedConcreteIdentifierIssueCount, 0);
    assert.equal(
      Number(preparedMetadata.actualCoreArtifactCount) +
        Number(preparedMetadata.actualSupportingArtifactCount),
      5
    );
    assert.equal(preparedMetadata.redundantArtifactCount, 0);

    assert.equal(storedPack.durationMinutes, 45);
    assert.equal(asArray(storedPack.artifacts).length, 5);
    assert.equal(asArray(storedPack.answerSections).length, 4);
    assert.equal(storedPack.packHash, scenarioPackage.scenarioDataPackHash);
    assert.equal(preparedPublicPack.packHash, storedPack.packHash);
    assert.equal(responsePack.packHash, storedPack.packHash);
    assertClosedMembership(asArray(storedPack.answerSections));
    assertClosedMembership(asArray(preparedPublicPack.answerSections));
    assertClosedMembership(asArray(responsePack.answerSections));
    assertEvaluatorMembershipAgreement(
      asArray(preparedPublicPack.answerSections),
      preparedEvaluatorPack
    );

    assert.equal(asRecord(responseBody.suggestion).id, suggestionId);
    assert.equal(responsePackage.id, scenarioPackage.id);

    console.log("P2.3 scenario selection HTTP route test passed", {
      httpStatus: response.status,
      generationCalls: 1,
      repairCalls: 1,
      stagingRows: stagingRows.length,
      scenarioPackages: packageRows.length,
      generationFlights: flightRows.length,
      canonicalizedQuestionCount:
        preparedMetadata.canonicalizedQuestionCount,
      canonicalizedArtifactMembershipCount:
        preparedMetadata.canonicalizedArtifactMembershipCount,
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

function createProviderServer(requests: ProviderRequest[]) {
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
        authorization: request.headers.authorization ?? null,
        body,
      });
      if (requests.length > 2) {
        response.writeHead(500, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ error: "unexpected third provider call" }));
        return;
      }
      const providerOutput =
        requests.length === 1 ? capturedInitial : capturedRepairPatch;
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          id: `${runId}_provider_${requests.length}`,
          status: "completed",
          output_text: JSON.stringify(providerOutput),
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

async function seedDatabase(client: PrismaClient) {
  assert.ok(capturedInput.selectedScenarioTitle);
  assert.ok(capturedInput.companyContext);
  const selectedScenarioSnapshot = capturedInput.selectedScenarioSnapshot as {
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
      companyDescription: "Disposable MaviLiman P2.3 route fixture",
      realBusinessProblems: "Synthetic berth-assignment consistency failures",
    },
  });
  await client.user.create({
    data: {
      id: userId,
      name: "P2.3 Route Company User",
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
      jobTitle: capturedInput.jobTitle,
      roleFamily: capturedInput.roleFamily,
      seniority: capturedInput.seniority ?? "Mid",
      jobPostText:
        "MaviLiman QA automation role using synthetic candidate-visible evidence.",
      firstMonthResponsibilities:
        "Investigate operation-state failures using typed evidence.",
      successDefinition:
        "Separate contracts from observed values and ground conclusions in evidence.",
      techStack: JSON.stringify(capturedInput.testedSkills),
      mustHaveSkills: JSON.stringify(capturedInput.testedSkills),
      niceToHaveSkills: JSON.stringify(capturedInput.supportingSkills),
      criticalSkillAreas: JSON.stringify(capturedInput.measuredSkillAreas),
      evaluationPriorities: "[]",
      analysisDepth: "STANDARD",
      candidateTimeLimit: `${capturedInput.assessmentDurationMinutes} minutes`,
      scenarioPreference: capturedInput.scenarioType,
      analysisOutputJson: JSON.stringify({
        recommendedScenarioType: capturedInput.scenarioType,
      }),
      approvedEvaluationPlanJson: capturedApprovedEvaluationPlanJson,
      scenarioBriefJson: capturedScenarioBriefJson,
      draftInputJson: "{}",
    },
  });
  await client.scenarioSuggestion.create({
    data: {
      id: suggestionId,
      jobAnalysisId,
      variant: "DIFFERENTIATING",
      scenarioMode: "STANDARD_SCENARIO",
      title: capturedInput.selectedScenarioTitle,
      scenarioType: capturedInput.scenarioType,
      difficulty: "Derinleştirici",
      estimatedDurationMinutes: capturedInput.assessmentDurationMinutes ?? 45,
      companyContext: capturedInput.companyContext,
      problemContext: capturedInput.problemContext,
      reportedProblemJson: JSON.stringify(capturedInput.reportedProblems),
      candidateTask: capturedInput.candidateTask,
      answerFieldsJson: JSON.stringify([
        "İzolasyon stratejisi",
        "Ürün davranışı vs test davranışı ayrımı",
        "Kalıcı doğrulama yaklaşımı",
        "Riskler ve yanlış doğrulama önlemleri",
      ]),
      measuredSkillAreasJson: JSON.stringify(capturedInput.measuredSkillAreas),
      testedSkillsJson: JSON.stringify(capturedInput.testedSkills),
      supportingSkillsJson: JSON.stringify(capturedInput.supportingSkills),
      expectedStrongSignalsJson: JSON.stringify(
        capturedInitial.hiddenEvaluator.strongSignals
      ),
      weakSignalsJson: JSON.stringify(
        capturedInitial.hiddenEvaluator.weakSignals
      ),
      followUpQuestionsJson: JSON.stringify(
        capturedInitial.ownershipPrompts.map((prompt) => prompt.prompt)
      ),
      rubricProfile: "maviliman-qa-evidence-closure-v1",
      companyExplanation: "Captured MaviLiman P2.3 route fixture",
      isAiGenerated: true,
      aiProvider: "openai",
      aiModel: "route-test-model",
      aiMetadataJson: JSON.stringify({
        evaluationApproach: capturedInput.evaluationApproach,
        evaluationTaskClass:
          selectedScenarioSnapshot.evaluationTaskClass ?? null,
        taskClass: selectedScenarioSnapshot.taskClass ?? null,
        approvedEvaluationPlanHash:
          capturedInput.selectedScenarioApprovedEvaluationPlanHash ?? null,
        trustedEvaluatorSourceLedger:
          capturedInput.trustedEvaluatorSourceLedger ?? [],
      }),
      source: "AI",
      generationKey: capturedInput.generationKey,
    },
  });
}

function assertClosureTelemetry(metadata: Record<string, unknown>) {
  assert.equal(
    metadata.questionEvidenceClosureVersion,
    "question-evidence-closure-v1"
  );
  assert.equal(metadata.questionEvidenceClosureApplied, true);
  assert.equal(metadata.canonicalizedQuestionCount, 1);
  assert.equal(metadata.canonicalizedArtifactMembershipCount, 1);
  assert.equal(metadata.unresolvedQuestionEvidenceMembershipCount, 0);
  assert.equal(metadata.repairAvoidedByQuestionEvidenceClosure, false);
  assert.deepEqual(metadata.questionEvidenceClosureIssueCodes, []);
}

function assertCompileClosureTelemetry(metadata: Record<string, unknown>) {
  assert.equal(metadata.unresolvedQuestionEvidenceMembershipCount, 0);
  assert.deepEqual(metadata.questionEvidenceClosureIssueCodes, []);
}

function assertClosedMembership(sections: unknown[]) {
  assert.equal(sections.length, 4);
  for (const section of sections) {
    const record = asRecord(section);
    assert.ok(allQuestionIds.includes(String(record.id)));
    const expected = expectedArtifactIdsByQuestion[
      String(record.id) as keyof typeof expectedArtifactIdsByQuestion
    ];
    assert.ok(expected);
    assert.deepEqual(record.relevantArtifactIds, expected);
  }
}

function assertEvaluatorMembershipAgreement(
  candidateSections: unknown[],
  evaluatorPack: Record<string, unknown>
) {
  const candidateMembership = new Map(
    candidateSections.map((section) => {
      const record = asRecord(section);
      return [String(record.id), asStringArray(record.relevantArtifactIds)];
    })
  );
  for (const rubricValue of asArray(evaluatorPack.answerSectionRubric)) {
    const rubric = asRecord(rubricValue);
    const membership = candidateMembership.get(String(rubric.answerSectionId));
    assert.ok(membership, `missing candidate section ${rubric.answerSectionId}`);
    for (const criterionValue of asArray(rubric.criteria)) {
      const criterion = asRecord(criterionValue);
      for (const referenceValue of asArray(criterion.evidenceRefs)) {
        const reference = asRecord(referenceValue);
        assert.ok(
          membership.includes(String(reference.artifactId)),
          `evaluator ref ${reference.artifactId} is not candidate-visible for ${rubric.answerSectionId}`
        );
      }
    }
  }
  for (const mapValue of asArray(evaluatorPack.artifactEvidenceMap)) {
    const entry = asRecord(mapValue);
    const artifactId = String(entry.artifactId);
    const expectedQuestionIds = allQuestionIds.filter((questionId) =>
      expectedArtifactIdsByQuestion[
        questionId as keyof typeof expectedArtifactIdsByQuestion
      ].includes(artifactId as never)
    );
    assert.deepEqual(entry.answerSectionIds, expectedQuestionIds);
  }
}

function createTemporarySchema(databasePath: string) {
  const schema = spawnSync("/usr/bin/sqlite3", [liveDatabasePath, ".schema"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  assert.equal(schema.status, 0, `could not read SQLite schema: ${schema.stderr}`);
  assert.match(
    schema.stdout,
    /CREATE TABLE IF NOT EXISTS "ScenarioPackageStaging"/
  );
  assert.match(
    schema.stdout,
    /CREATE TABLE IF NOT EXISTS "ScenarioPackageGenerationFlight"/
  );
  const created = spawnSync("/usr/bin/sqlite3", [databasePath], {
    cwd: process.cwd(),
    input: `.bail on\n${schema.stdout}`,
    encoding: "utf8",
  });
  assert.equal(
    created.status,
    0,
    `temporary schema creation failed:\n${created.stdout}\n${created.stderr}`
  );

  if (!schema.stdout.includes('"sectorCatalogId"')) {
    const migration = readFileSync(
      resolve(
        process.cwd(),
        "prisma/migrations/20260718120000_add_job_sector_selection/migration.sql"
      ),
      "utf8"
    );
    const migrated = spawnSync("/usr/bin/sqlite3", [databasePath], {
      cwd: process.cwd(),
      input: `.bail on\n${migration}`,
      encoding: "utf8",
    });
    assert.equal(migrated.status, 0, `temporary migration failed: ${migrated.stderr}`);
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
    ctimeNs: stat.ctimeNs.toString(),
    size: stat.size.toString(),
    ino: stat.ino.toString(),
  };
}

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return String(hash >>> 0);
}

function parseRecord(value: string | null | undefined) {
  return asRecord(JSON.parse(value ?? "null"));
}

function asRecord(value: unknown): Record<string, unknown> {
  assert.ok(value && typeof value === "object" && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function asArray(value: unknown): unknown[] {
  assert.ok(Array.isArray(value));
  return value;
}

function asStringArray(value: unknown): string[] {
  assert.ok(Array.isArray(value));
  assert.ok(value.every((entry) => typeof entry === "string"));
  return value;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
