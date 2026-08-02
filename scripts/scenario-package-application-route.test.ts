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
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { PrismaClient } from "@prisma/client";
import type { ScenarioAnswerSubmission } from "../lib/scenario-answer-contract";
import {
  buildScenarioDataPack,
  type ScenarioDataPackV1,
} from "../lib/scenario-data-pack";
import { buildMaviLimanQaP21Fixture } from "./candidate-evidence-maviliman-p21-fixtures";

const runId = `scenario_application_route_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`;
const liveDatabasePath = resolve(process.cwd(), "prisma/dev.db");
const primaryPackageId = `${runId}_package_primary`;
const primaryJobAnalysisId = `${runId}_job_primary`;
const foreignPackageId = `${runId}_package_foreign`;
const unavailablePackageId = `${runId}_package_unavailable`;
const p21PackageId = `${runId}_package_p21`;
const p21JobAnalysisId = `${runId}_job_p21`;
const expiredSessionToken = `${runId}_expired_session`;
const expiredSessionTokenHash = createHash("sha256")
  .update(expiredSessionToken)
  .digest("base64url");

const SAFE_CANDIDATE_ROUTE_SENTINELS = [
  "__SAFE_CANDIDATE_TITLE__",
  "__SAFE_ARTIFACT_CONTENT__",
  "__SAFE_QUESTION_PROMPT__",
] as const;

const FORBIDDEN_CANDIDATE_ROUTE_SENTINELS = [
  "__FORBIDDEN_STRONG_SIGNAL__",
  "__FORBIDDEN_WEAK_SIGNAL__",
  "__FORBIDDEN_RUBRIC__",
  "__FORBIDDEN_COMPANY_EXPLANATION__",
  "__FORBIDDEN_GENERATION_MODEL__",
  "__FORBIDDEN_INTERNAL_HASH__",
  "__FORBIDDEN_CAPABILITY_EVIDENCE__",
  "__FORBIDDEN_DEBUG_EVENT__",
  "__FORBIDDEN_ISSUE__",
  "__FORBIDDEN_USER_IMPACT__",
  "__FORBIDDEN_SEVERITY__",
  "__FORBIDDEN_PROPOSED_FIX__",
  "__FORBIDDEN_DESIGN_DECISION__",
  "__FORBIDDEN_REUSE_RULE__",
  "__FORBIDDEN_TRADEOFF__",
  "__FORBIDDEN_EXPECTED_FINDING__",
  "__P21_FORBIDDEN_RUBRIC__",
  "__P21_FORBIDDEN_EXPECTED_FINDING__",
  "__P21_FORBIDDEN_HIDDEN_EVALUATOR__",
  "__P21_FORBIDDEN_SOURCE_LEDGER__",
  "__P21_REJECTED_API_GENERIC_FIELD__",
  "__P21_REJECTED_LOG_GENERIC_FIELD__",
  "__P21_REJECTED_SOURCE_GENERIC_FIELD__",
] as const;

const P21_CANDIDATE_ROUTE_SENTINELS = [
  "berth-assignment-rest-schema.json",
  "websocket-event-sequence.json",
  "berth-assignment.spec.ts",
  "run-observation-matrix.json",
  "/api/v1/operations/berth-assignment",
  "run-41a",
  "B-17",
  "toContainText",
] as const;

const FORBIDDEN_CANDIDATE_ROUTE_KEYS = [
  "expectedStrongSignalsJson",
  "weakSignalsJson",
  "rubricProfile",
  "companyExplanation",
  "scenarioDataPackGenerationMetadata",
  "roleCapabilityProfile",
  "workModes",
  "caseHash",
  "packHash",
  "sourceCaseHash",
] as const;

type BusinessCounts = {
  roles: number;
  users: number;
  candidateProfiles: number;
  applications: number;
  sessions: number;
  companies: number;
  jobs: number;
  packages: number;
};

type HttpJsonResult = {
  status: number;
  body: Record<string, unknown>;
};

async function main() {
  const inheritedDatabaseUrl = process.env.DATABASE_URL;
  refuseInheritedLiveDatabase();
  const liveBefore = snapshotFile(liveDatabasePath);
  const temporaryRoot = realpathSync(
    mkdtempSync(join(tmpdir(), "neda-scenario-application-route-"))
  );
  const databasePath = join(temporaryRoot, "route-test.db");
  const databaseUrl = `file:${databasePath}`;
  assertSafeTemporaryDatabase(databaseUrl, temporaryRoot);

  let client: PrismaClient | undefined;
  let server: ChildProcess | undefined;
  let serverOutput = "";

  try {
    createTemporarySchema(databasePath);
    process.env.DATABASE_URL = databaseUrl;
    const { PrismaClient } = await import("@prisma/client");
    client = new PrismaClient({
      datasources: { db: { url: databaseUrl } },
    });

    const fixture = await buildWorkPackFixture();
    await seedDatabase(
      client,
      fixture.primaryPackJson,
      fixture.foreignPackJson,
      fixture.p21PackJson,
      fixture.p21EvaluationJson
    );
    const baseline = await businessCounts(client);

    const port = await availablePort();
    const started = startNextServer(databaseUrl, port, (chunk) => {
      serverOutput = `${serverOutput}${chunk}`.slice(-30_000);
    });
    server = started;
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForRoute(baseUrl, server, () => serverOutput);
    await assertCandidateRoutePayloadBoundary(baseUrl);

    const validAnswers = fixture.validAnswers;
    const q1Answer = validAnswers.find((answer) => answer.answerSectionId === "Q1")!;
    const q2Answer = validAnswers.find((answer) => answer.answerSectionId === "Q2")!;
    const q3Answer = validAnswers.find((answer) => answer.answerSectionId === "Q3")!;
    const basePayload = applicationPayload(primaryPackageId, validAnswers);
    const invalidCases: Array<{
      name: string;
      payload: Record<string, unknown>;
      expectedCode: string;
      expectedStatus?: number;
      expectedMetadata?: Record<string, string[]>;
    }> = [
      {
        name: "three answer envelopes without canonical IDs",
        payload: applicationPayload(primaryPackageId, [
          { value: "" },
          { value: "" },
          { value: "" },
        ]),
        expectedCode: "SCENARIO_ANSWERS_INVALID",
      },
      {
        name: "empty answer array",
        payload: applicationPayload(primaryPackageId, []),
        expectedCode: "SCENARIO_ANSWERS_INVALID",
        expectedMetadata: {
          missingSectionIds: ["Q1", "Q2", "Q3"],
        },
      },
      {
        name: "three canonical IDs with empty values",
        payload: applicationPayload(primaryPackageId, [
          { answerSectionId: "Q1", value: "" },
          { answerSectionId: "Q2", value: "", parts: {} },
          { answerSectionId: "Q3", value: "" },
        ]),
        expectedCode: "SCENARIO_ANSWERS_INVALID",
        expectedMetadata: {
          missingSectionIds: ["Q1", "Q2", "Q3"],
        },
      },
      {
        name: "whitespace-only required answer",
        payload: applicationPayload(primaryPackageId, [
          { answerSectionId: "Q1", value: "      " },
          q2Answer,
          q3Answer,
        ]),
        expectedCode: "SCENARIO_ANSWERS_INVALID",
        expectedMetadata: { missingSectionIds: ["Q1"] },
      },
      {
        name: "missing required section with client required=false spoof",
        payload: applicationPayload(primaryPackageId, [
          { ...q1Answer, required: false },
          { ...q2Answer, required: false },
        ]),
        expectedCode: "SCENARIO_ANSWERS_INVALID",
        expectedMetadata: { missingSectionIds: ["Q3"] },
      },
      {
        name: "duplicate answerSectionId",
        payload: applicationPayload(primaryPackageId, [
          ...validAnswers,
          q1Answer,
        ]),
        expectedCode: "SCENARIO_ANSWERS_INVALID",
        expectedMetadata: { duplicateSectionIds: ["Q1"] },
      },
      {
        name: "section ID from a different package",
        payload: applicationPayload(primaryPackageId, [
          ...validAnswers,
          {
            answerSectionId: "OTHER_Q1",
            value: "This answer belongs to another stored work-pack contract.",
          },
        ]),
        expectedCode: "SCENARIO_ANSWERS_INVALID",
        expectedMetadata: { unknownSectionIds: ["OTHER_Q1"] },
      },
      {
        name: "incomplete structured answer despite metadata spoof",
        payload: applicationPayload(
          primaryPackageId,
          validAnswers.map((answer) =>
            answer.answerSectionId === "Q2"
              ? {
                  ...answer,
                  label: "Spoofed free-text title",
                  required: false,
                  responseMode: "text",
                  parts: { method_path: "POST /api/records" },
                }
              : answer
          )
        ),
        expectedCode: "SCENARIO_ANSWERS_INVALID",
        expectedMetadata: { incompleteSectionIds: ["Q2"] },
      },
      {
        name: "stored answer contract unavailable",
        payload: applicationPayload(unavailablePackageId, validAnswers),
        expectedCode: "SCENARIO_PACKAGE_ANSWER_CONTRACT_UNAVAILABLE",
        expectedStatus: 409,
      },
    ];

    for (const invalidCase of invalidCases) {
      const before = await businessCounts(client);
      assert.deepEqual(before, baseline, `${invalidCase.name}: dirty baseline`);
      const response = await postApplication(
        baseUrl,
        invalidCase.payload,
        expiredSessionToken
      );
      assert.equal(
        response.status,
        invalidCase.expectedStatus ?? 400,
        `${invalidCase.name}: unexpected HTTP status ${JSON.stringify(response.body)}`
      );
      assert.equal(
        response.body.code,
        invalidCase.expectedCode,
        `${invalidCase.name}: unstable error code`
      );
      for (const [key, value] of Object.entries(
        invalidCase.expectedMetadata ?? {}
      )) {
        assert.deepEqual(
          response.body[key],
          value,
          `${invalidCase.name}: ${key} mismatch`
        );
      }
      assert.deepEqual(
        await businessCounts(client),
        before,
        `${invalidCase.name}: invalid POST left a business write`
      );
      assert.equal(
        await client.session.count({
          where: { sessionTokenHash: expiredSessionTokenHash },
        }),
        1,
        `${invalidCase.name}: preflight ran after session mutation`
      );
    }

    const validBefore = await businessCounts(client);
    const validResponse = await postApplication(baseUrl, basePayload);
    assert.equal(
      validResponse.status,
      201,
      `valid POST failed: ${JSON.stringify(validResponse.body)}`
    );
    assert.equal(validResponse.body.ok, true);
    const applicationId = String(validResponse.body.id ?? "");
    assert.ok(applicationId, "valid POST must return an application ID");

    const persisted = await client.candidateApplication.findUniqueOrThrow({
      where: { id: applicationId },
    });
    const persistedAnswers = JSON.parse(
      persisted.dynamicScenarioAnswersJson
    ) as Array<Record<string, unknown>>;
    assert.deepEqual(
      persistedAnswers.map((answer) => answer.answerSectionId),
      ["Q1", "Q2", "Q3"]
    );
    assert.deepEqual(
      persistedAnswers.map((answer) => answer.label),
      fixture.answerSections.map((section) => section.title)
    );
    assert.deepEqual(persistedAnswers[1]?.parts, {
      method_path: "POST /api/records",
      input: "request body",
    });
    assert.equal(persistedAnswers[0]?.required, undefined);
    assert.equal(persistedAnswers[1]?.responseMode, undefined);
    assert.equal(persistedAnswers[1]?.injected_evaluator_note, undefined);

    const validAfter = await businessCounts(client);
    assert.deepEqual(validAfter, {
      ...validBefore,
      users: validBefore.users + 1,
      candidateProfiles: validBefore.candidateProfiles + 1,
      applications: validBefore.applications + 1,
      sessions: validBefore.sessions + 1,
    });
    assert.equal(
      await client.scenarioPackage.count({ where: { id: foreignPackageId } }),
      1,
      "foreign package fixture must remain unchanged"
    );

    console.log("scenario package application HTTP route tests passed");
  } finally {
    if (server) await stopServer(server);
    await client?.$disconnect();
    if (inheritedDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = inheritedDatabaseUrl;
    }
    rmSync(temporaryRoot, { recursive: true, force: true });
    assert.deepEqual(
      snapshotFile(liveDatabasePath),
      liveBefore,
      "prisma/dev.db changed during disposable route tests"
    );
  }
}

async function buildWorkPackFixture() {
  const { compileAiWorkPackOutput } = await import(
    "../lib/scenario-work-pack-ai"
  );
  const built = buildScenarioDataPack({
    jobAnalysisId: `${runId}_fixture_job`,
    selectedScenarioId: `${runId}_fixture_scenario`,
    generationKey: `${runId}:selected`,
    roleFamily: "Full Stack Development",
    scenarioType: "API and data consistency investigation",
    jobTitle: "Full-Stack Developer",
    companyContext: "A synthetic operations platform",
    problemContext: "An API response and stored record disagree.",
    candidateTask: "Diagnose the mismatch and propose a safe fix.",
    reportedProblems: ["API and database state disagree"],
    seniority: "Junior",
    measuredSkillAreas: ["Diagnosis", "API design", "Validation"],
    testedSkills: ["API", "Database schema", "Testing"],
    supportingSkills: ["SQL awareness"],
    approvedEvaluationPlanHash: "plan_hash",
    approvedJobContextHash: "job_hash",
  }).publicPack;
  const artifactId = built.artifacts[0]?.id;
  assert.ok(artifactId, "route fixture must include a candidate artifact");

  const answerSections: ScenarioDataPackV1["answerSections"] = [
    {
      id: "Q1",
      title: "Kanıtı analiz et",
      phase: "analysis",
      prompt: "__SAFE_QUESTION_PROMPT__",
      responseMode: "text",
      expectedResponseParts: ["analysis"],
      relevantArtifactIds: [artifactId],
      required: false,
      estimatedMinutes: 10,
    },
    {
      id: "Q2",
      title: "API sözleşmesini tasarla",
      phase: "implementation",
      prompt: "Method, path ve input sözleşmesini yazın.",
      responseMode: "api_design",
      expectedResponseParts: ["method_path", "input"],
      relevantArtifactIds: [artifactId],
      required: false,
      estimatedMinutes: 10,
    },
    {
      id: "Q3",
      title: "Doğrulama yaklaşımını açıkla",
      phase: "validation",
      prompt: "Çözümün nasıl doğrulanacağını açıklayın.",
      responseMode: "structured_text",
      expectedResponseParts: ["validation"],
      relevantArtifactIds: [artifactId],
      required: false,
      estimatedMinutes: 10,
    },
  ];
  const foreignSections = answerSections.map((section) => ({
    ...section,
    id: `OTHER_${section.id}`,
    title: `Other package: ${section.title}`,
  }));
  const validAnswers: Array<ScenarioAnswerSubmission & Record<string, unknown>> = [
    {
      answerSectionId: "Q3",
      label: "Spoofed Q3 title",
      value: "  Çözümü unit ve entegrasyon testleriyle doğrulayan geçerli yanıt.  ",
      required: false,
      responseMode: "text",
    },
    {
      answerSectionId: "Q1",
      label: "Spoofed Q1 title",
      value: "  Materyaldeki kayıt farkını iki kanıtla açıklayan geçerli yanıt.  ",
      required: false,
      responseMode: "text",
    },
    {
      answerSectionId: "Q2",
      label: "Spoofed Q2 title",
      value: "Client-composed text must not be authoritative.",
      parts: {
        input: "  request body  ",
        method_path: "  POST /api/records  ",
        injected_evaluator_note: "must not survive canonicalization",
      },
      required: false,
      responseMode: "text",
    },
  ];
  const visibleArtifact = {
    ...built.artifacts[0],
    type: "screen_mock" as const,
    subtype: "current-screen",
    content: {
      kind: "screen_mock",
      device: "tablet",
      screenName: "Current detail panel",
      context: "__SAFE_ARTIFACT_CONTENT__",
      visibleElements: ["Status: DELAYED", "aria-expanded=false"],
      states: [],
      annotations: [],
      problems: ["__FORBIDDEN_ISSUE__"],
      accessibilityNotes: ["__FORBIDDEN_USER_IMPACT__"],
      microcopyNotes: [],
    },
    downloadable: true,
    candidateVisible: true,
    sourceCaseHash: "__FORBIDDEN_INTERNAL_HASH__",
  };
  const hiddenArtifact = {
    ...built.artifacts[0],
    id: `${artifactId}-hidden-evaluator`,
    title: "Hidden evaluator artifact",
    content: {
      answer: "__FORBIDDEN_STRONG_SIGNAL__",
      expectedFinding: "__FORBIDDEN_EXPECTED_FINDING__",
      severity: "__FORBIDDEN_SEVERITY__",
      proposedFix: "__FORBIDDEN_PROPOSED_FIX__",
      designDecisionNeeded: "__FORBIDDEN_DESIGN_DECISION__",
      reuseRule: "__FORBIDDEN_REUSE_RULE__",
      tradeOffs: ["__FORBIDDEN_TRADEOFF__"],
    },
    downloadable: true,
    candidateVisible: false,
    sourceCaseHash: "__FORBIDDEN_INTERNAL_HASH__",
  };
  const primaryAnswerSections = answerSections.map((section, index) =>
    index === 0
      ? {
          ...section,
          relevantArtifactIds: [visibleArtifact.id, hiddenArtifact.id],
        }
      : section
  );
  const primaryPack = {
    ...built,
    caseHash: "__FORBIDDEN_INTERNAL_HASH__",
    packHash: "__FORBIDDEN_INTERNAL_HASH__",
    title: "__SAFE_CANDIDATE_TITLE__",
    roleCapabilityProfile: {
      ...built.roleCapabilityProfile,
      confidence: 0.99,
      evidence: [
        {
          origin: "internal-classifier",
          value: "__FORBIDDEN_CAPABILITY_EVIDENCE__",
          weight: 1,
          quote: "__FORBIDDEN_CAPABILITY_EVIDENCE__",
        },
      ],
    },
    workModes: {
      primary: "review" as const,
      secondary: ["diagnose" as const],
    },
    artifacts: [visibleArtifact, hiddenArtifact],
    answerSections: primaryAnswerSections,
  };
  const p21Fixture = buildMaviLimanQaP21Fixture();
  const p21Built = compileAiWorkPackOutput(
    p21Fixture.input,
    p21Fixture.corrected,
    { semanticValidationMode: "strict" }
  );
  assert.equal(
    p21Built.validation.ok,
    true,
    p21Built.validation.errors.join("; ")
  );
  assert.equal(p21Built.publicPack.artifacts.length, 4);
  assert.equal(p21Built.publicPack.answerSections.length, 4);
  const p21Evaluation = {
    ...p21Built.evaluatorPack,
    trustedSourceLedgerIdentity: "__P21_FORBIDDEN_SOURCE_LEDGER__",
    expectedFindings: p21Built.evaluatorPack.expectedFindings.map(
      (finding, index) =>
        index === 0
          ? {
              ...finding,
              description: "__P21_FORBIDDEN_EXPECTED_FINDING__",
            }
          : finding
    ),
    packageGuidance: {
      ...p21Built.evaluatorPack.packageGuidance,
      strongSignals: ["__P21_FORBIDDEN_HIDDEN_EVALUATOR__"],
    },
    answerSectionRubric: p21Built.evaluatorPack.answerSectionRubric.map(
      (rubric, index) =>
        index === 0
          ? {
              ...rubric,
              criteria: rubric.criteria.map((criterion, criterionIndex) =>
                criterionIndex === 0
                  ? {
                      ...criterion,
                      strongSignal: "__P21_FORBIDDEN_RUBRIC__",
                    }
                  : criterion
              ),
            }
          : rubric
    ),
    rawProviderOutput: {
      ...p21Fixture.initial,
      rejectedGenericFields: {
        api: "__P21_REJECTED_API_GENERIC_FIELD__",
        logs: "__P21_REJECTED_LOG_GENERIC_FIELD__",
        source: "__P21_REJECTED_SOURCE_GENERIC_FIELD__",
      },
    },
  };
  return {
    answerSections,
    validAnswers,
    primaryPackJson: JSON.stringify(primaryPack),
    foreignPackJson: JSON.stringify({
      ...built,
      answerSections: foreignSections,
    }),
    p21PackJson: JSON.stringify(p21Built.publicPack),
    p21EvaluationJson: JSON.stringify(p21Evaluation),
  };
}

async function seedDatabase(
  client: PrismaClient,
  primaryPackJson: string,
  foreignPackJson: string,
  p21PackJson: string,
  p21EvaluationJson: string
) {
  const companyId = `${runId}_company`;
  await client.companyProfile.create({
    data: {
      id: companyId,
      companyName: runId,
      sector: "SaaS",
      productType: "Synthetic operations platform",
      targetUsers: "Operations teams",
      companyDescription: "Disposable HTTP route test fixture",
      realBusinessProblems: "Synthetic API and database mismatch",
    },
  });
  await client.role.create({
    data: {
      id: `${runId}_role`,
      slug: "product-frontend-developer",
      title: "Product Frontend Developer",
      shortTitle: "Frontend Developer",
      tagline: "Build reliable product interfaces",
      promise: "Evidence-based assessment",
      description: "Disposable route fixture role",
      stack: "[]",
      evaluationAreas: "[]",
    },
  });
  const expiredUser = await client.user.create({
    data: {
      id: `${runId}_expired_user`,
      name: "Expired Session Candidate",
      email: `${runId}@expired.invalid`,
      passwordHash: "test-only",
      role: "CANDIDATE",
    },
  });
  await client.session.create({
    data: {
      id: `${runId}_expired_session_row`,
      userId: expiredUser.id,
      sessionTokenHash: expiredSessionTokenHash,
      expiresAt: new Date(Date.now() - 60_000),
    },
  });

  await seedPublishedPackage(client, {
    companyId,
    suffix: "primary",
    packageId: primaryPackageId,
    scenarioDataPackJson: primaryPackJson,
  });
  await seedPublishedPackage(client, {
    companyId,
    suffix: "foreign",
    packageId: foreignPackageId,
    scenarioDataPackJson: foreignPackJson,
  });
  await seedPublishedPackage(client, {
    companyId,
    suffix: "unavailable",
    packageId: unavailablePackageId,
    scenarioDataPackJson: null,
  });
  await seedPublishedPackage(client, {
    companyId,
    suffix: "p21",
    packageId: p21PackageId,
    scenarioDataPackJson: p21PackJson,
    scenarioDataPackEvaluationJson: p21EvaluationJson,
  });
}

async function seedPublishedPackage(
  client: PrismaClient,
  {
    companyId,
    suffix,
    packageId,
    scenarioDataPackJson,
    scenarioDataPackEvaluationJson,
  }: {
    companyId: string;
    suffix: string;
    packageId: string;
    scenarioDataPackJson: string | null;
    scenarioDataPackEvaluationJson?: string;
  }
) {
  const jobAnalysisId = `${runId}_job_${suffix}`;
  const isBoundaryFixture = suffix === "primary";
  const isP21Fixture = suffix === "p21";
  const parsedPack = scenarioDataPackJson
    ? (JSON.parse(scenarioDataPackJson) as { packHash?: unknown })
    : null;
  const now = new Date();
  await client.jobAnalysis.create({
    data: {
      id: jobAnalysisId,
      companyProfileId: companyId,
      jobTitle: isP21Fixture
        ? "Mid QA / Test Automation Engineer"
        : "Full-Stack Developer",
      roleFamily: isP21Fixture
        ? "QA/Test Automation"
        : "Full Stack Development",
      seniority: isP21Fixture ? "Mid" : "Junior",
      jobPostText: "Synthetic route test job post",
      firstMonthResponsibilities: "Diagnose API and data consistency issues.",
      successDefinition: "Evidence-based diagnosis and safe implementation.",
      analysisDepth: "STANDARD",
      candidateTimeLimit: isP21Fixture ? "45 minutes" : "30 minutes",
      scenarioPreference: "API consistency scenario",
      analysisOutputJson: "{}",
      scenarioBriefJson: "{}",
      publicationStatus: "PUBLISHED",
      publishedAt: now,
    },
  });
  await client.scenarioPackage.create({
    data: {
      id: packageId,
      jobAnalysisId,
      sourceScenarioSuggestionId: `${runId}_suggestion_${suffix}`,
      status: "PUBLISHED",
      title: isP21Fixture
        ? "Rıhtım değişikliği akışında kalıcı doğrulama tasarımı"
        : `Synthetic application package ${suffix}`,
      variant: isP21Fixture ? "DIFFERENTIATING" : "BALANCED",
      scenarioMode: "STANDARD_SCENARIO",
      scenarioType: isP21Fixture
        ? "Debugging / root cause"
        : "API and data consistency investigation",
      difficulty: isP21Fixture ? "Discriminating" : "Medium",
      estimatedDurationMinutes: isP21Fixture ? 45 : 30,
      companyContext: "Synthetic operations platform",
      problemContext: "API response and stored record disagree.",
      reportedProblemJson: JSON.stringify(["Record mismatch"]),
      candidateTask: "Diagnose and fix the mismatch.",
      answerFieldsJson: JSON.stringify([
        "Kanıtı analiz et",
        "API sözleşmesini tasarla",
        "Doğrulama yaklaşımını açıkla",
      ]),
      measuredSkillAreasJson: JSON.stringify(["Diagnosis", "Validation"]),
      testedSkillsJson: JSON.stringify(["API", "Testing"]),
      supportingSkillsJson: "[]",
      expectedStrongSignalsJson: JSON.stringify(
        isBoundaryFixture ? ["__FORBIDDEN_STRONG_SIGNAL__"] : []
      ),
      weakSignalsJson: JSON.stringify(
        isBoundaryFixture ? ["__FORBIDDEN_WEAK_SIGNAL__"] : []
      ),
      followUpQuestionsJson: "[]",
      rubricProfile: isBoundaryFixture
        ? "__FORBIDDEN_RUBRIC__"
        : "synthetic-route-test-v1",
      companyExplanation: isBoundaryFixture
        ? "__FORBIDDEN_COMPANY_EXPLANATION__"
        : "Disposable integration fixture",
      scenarioDataPackJson,
      scenarioDataPackEvaluationJson:
        scenarioDataPackEvaluationJson ??
        JSON.stringify({
          generationMetadata: {
            source: "AI_GENERATED",
            model: isBoundaryFixture
              ? "__FORBIDDEN_GENERATION_MODEL__"
              : "route-test-model",
            generationEventId: isBoundaryFixture
              ? "__FORBIDDEN_DEBUG_EVENT__"
              : undefined,
            debugEventIds: isBoundaryFixture
              ? ["__FORBIDDEN_DEBUG_EVENT__"]
              : [],
            tokenUsage: isBoundaryFixture
              ? { secret: "__FORBIDDEN_DEBUG_EVENT__" }
              : {},
            generationStatus: "SUCCESS",
            validationReport: { ok: true },
          },
        }),
      scenarioDataPackVersion: scenarioDataPackJson
        ? "scenario-work-pack-v2"
        : null,
      scenarioDataPackHash: scenarioDataPackJson
        ? isBoundaryFixture
          ? "__FORBIDDEN_INTERNAL_HASH__"
          : isP21Fixture && typeof parsedPack?.packHash === "string"
            ? parsedPack.packHash
          : `${runId}_${suffix}_hash`
        : null,
      scenarioDataPackGeneratedAt: scenarioDataPackJson ? now : null,
      scenarioDataPackSource: "AI_GENERATED",
      publishedAt: now,
    },
  });
}

async function assertCandidateRoutePayloadBoundary(baseUrl: string) {
  const routeCases = [
    {
      route: `/jobs/${primaryJobAnalysisId}/apply`,
      assertPayload: assertCandidatePayload,
    },
    {
      route: `/apply/scenario/${primaryPackageId}`,
      assertPayload: assertCandidatePayload,
    },
    {
      route: `/jobs/${p21JobAnalysisId}/apply`,
      assertPayload: assertP21CandidatePayload,
    },
    {
      route: `/apply/scenario/${p21PackageId}`,
      assertPayload: assertP21CandidatePayload,
    },
  ];

  for (const { route, assertPayload } of routeCases) {
    const htmlResponse = await fetch(`${baseUrl}${route}`, {
      headers: { Accept: "text/html" },
    });
    const htmlBody = await htmlResponse.text();
    assert.equal(htmlResponse.status, 200, `${route}: HTML route failed`);
    assert.match(
      htmlResponse.headers.get("content-type") ?? "",
      /text\/html/i,
      `${route}: expected HTML response`
    );
    assert.match(
      htmlBody,
      /self\.__next_f\.push/,
      `${route}: embedded App Router Flight stream is missing`
    );
    assertPayload(htmlBody, `${route} HTML/embedded Flight`);

    const flightResponse = await fetch(
      `${baseUrl}${route}?_rsc=candidate_boundary_test`,
      {
        headers: {
          Accept: "text/x-component",
          RSC: "1",
        },
      }
    );
    const flightBody = await flightResponse.text();
    assert.equal(flightResponse.status, 200, `${route}: Flight route failed`);
    assert.match(
      flightResponse.headers.get("content-type") ?? "",
      /text\/x-component/i,
      `${route}: expected text/x-component response`
    );
    assertPayload(flightBody, `${route} text/x-component Flight`);
  }
}

function assertCandidatePayload(body: string, label: string) {
  for (const sentinel of SAFE_CANDIDATE_ROUTE_SENTINELS) {
    assert.ok(body.includes(sentinel), `${label}: missing ${sentinel}`);
  }
  assertNoForbiddenCandidatePayload(body, label);
}

function assertP21CandidatePayload(body: string, label: string) {
  for (const sentinel of P21_CANDIDATE_ROUTE_SENTINELS) {
    assert.ok(body.includes(sentinel), `${label}: missing ${sentinel}`);
  }
  assertNoForbiddenCandidatePayload(body, label);
}

function assertNoForbiddenCandidatePayload(body: string, label: string) {
  for (const sentinel of FORBIDDEN_CANDIDATE_ROUTE_SENTINELS) {
    assert.equal(
      body.includes(sentinel),
      false,
      `${label}: leaked forbidden sentinel ${sentinel}`
    );
  }
  for (const key of FORBIDDEN_CANDIDATE_ROUTE_KEYS) {
    assert.equal(
      body.includes(key),
      false,
      `${label}: leaked forbidden path key ${key}`
    );
  }
}

function applicationPayload(
  scenarioPackageId: string,
  dynamicScenarioAnswers: unknown[]
): Record<string, unknown> {
  return {
    scenarioPackageId,
    profile: {
      fullName: "Route Test Candidate",
      email: `${runId}@candidate.invalid`,
      phone: "0555 111 22 33",
      experienceLevel: "Junior",
    },
    dynamicScenarioAnswers,
    dynamicFollowUpAnswers: [],
    englishQuestionSet: [],
    englishAnswers: [],
    githubProject: {},
    motivation:
      "Bu sentetik role kanıta dayalı teknik problem çözme yaklaşımı için başvuruyorum.",
    workStyleAnswers: {
      collaboration: 4,
      ownership: 4,
      communication: 4,
      learning: 4,
      planning: 4,
      quality: 4,
    },
  };
}

async function postApplication(
  baseUrl: string,
  payload: Record<string, unknown>,
  sessionToken?: string
): Promise<HttpJsonResult> {
  const response = await fetch(`${baseUrl}/api/scenario-package-applications`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(sessionToken
        ? { cookie: `neda_session=${encodeURIComponent(sessionToken)}` }
        : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await response.json()) as Record<string, unknown>;
  return { status: response.status, body };
}

async function businessCounts(client: PrismaClient): Promise<BusinessCounts> {
  const [
    roles,
    users,
    candidateProfiles,
    applications,
    sessions,
    companies,
    jobs,
    packages,
  ] = await Promise.all([
    client.role.count(),
    client.user.count(),
    client.candidateProfile.count(),
    client.candidateApplication.count(),
    client.session.count(),
    client.companyProfile.count(),
    client.jobAnalysis.count(),
    client.scenarioPackage.count(),
  ]);
  return {
    roles,
    users,
    candidateProfiles,
    applications,
    sessions,
    companies,
    jobs,
    packages,
  };
}

function createTemporarySchema(databasePath: string) {
  const schema = spawnSync(
    "/usr/bin/sqlite3",
    [liveDatabasePath, ".schema"],
    {
      cwd: process.cwd(),
      encoding: "utf8",
    }
  );
  assert.equal(
    schema.status,
    0,
    `could not read the live SQLite schema:\n${schema.stderr}`
  );
  assert.match(schema.stdout, /CREATE TABLE IF NOT EXISTS "ScenarioPackage"/);
  assert.match(schema.stdout, /CREATE TABLE IF NOT EXISTS "CandidateApplication"/);

  const created = spawnSync("/usr/bin/sqlite3", [databasePath], {
    cwd: process.cwd(),
    input: `.bail on\n${schema.stdout}`,
    encoding: "utf8",
  });
  assert.equal(
    created.status,
    0,
    `temporary SQLite schema creation failed:\n${created.stdout}\n${created.stderr}`
  );
  if (!schema.stdout.includes('"sectorCatalogId"')) {
    const migrationSql = readFileSync(
      resolve(
        process.cwd(),
        "prisma/migrations/20260718120000_add_job_sector_selection/migration.sql"
      ),
      "utf8"
    );
    const migrated = spawnSync("/usr/bin/sqlite3", [databasePath], {
      cwd: process.cwd(),
      input: `.bail on\n${migrationSql}`,
      encoding: "utf8",
    });
    assert.equal(
      migrated.status,
      0,
      `temporary sector migration failed:\n${migrated.stdout}\n${migrated.stderr}`
    );
  }
}

function startNextServer(
  databaseUrl: string,
  port: number,
  onOutput: (chunk: string) => void
) {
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
        DATABASE_URL: databaseUrl,
        NEXT_TELEMETRY_DISABLED: "1",
        ENABLE_AI_DEBUG_PAYLOADS: "false",
        // Route tests use disposable NEDA data and must never create users or
        // application mirrors in a developer's running Nedwork instance.
        NEDWORK_INTERNAL_BASE_URL: "",
        NEDWORK_BRIDGE_HMAC_SECRET: "",
        NEDA_PUBLIC_BASE_URL: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  child.stdout?.on("data", (chunk) => onOutput(String(chunk)));
  child.stderr?.on("data", (chunk) => onOutput(String(chunk)));
  return child;
}

async function waitForRoute(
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
        `${baseUrl}/api/scenario-package-applications`,
        { signal: AbortSignal.timeout(2_000) }
      );
      if (response.status > 0) return;
    } catch {
      // Readiness is driven by a successful HTTP response, not a fixed sleep.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 150));
  }
  throw new Error(`Next route did not become ready:\n${output()}`);
}

async function stopServer(server: ChildProcess) {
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

async function availablePort() {
  const reservation = createServer();
  await new Promise<void>((resolveListen, rejectListen) => {
    reservation.once("error", rejectListen);
    reservation.listen(0, "127.0.0.1", () => resolveListen());
  });
  const address = reservation.address();
  assert.ok(address && typeof address === "object");
  const port = address.port;
  await new Promise<void>((resolveClose, rejectClose) => {
    reservation.close((error) => (error ? rejectClose(error) : resolveClose()));
  });
  return port;
}

function refuseInheritedLiveDatabase() {
  const inherited = (process.env.DATABASE_URL ?? "").replace(/^['"]|['"]$/g, "");
  if (!inherited) return;
  assert.doesNotMatch(
    inherited,
    /(?:^file:\.\/(?:prisma\/)?dev\.db$|(?:^|\/)prisma\/dev\.db$)/,
    "route write tests refuse an inherited prisma/dev.db DATABASE_URL"
  );
}

function assertSafeTemporaryDatabase(databaseUrl: string, temporaryRoot: string) {
  const url = new URL(databaseUrl);
  assert.equal(url.protocol, "file:");
  const databasePath = resolve(decodeURIComponent(url.pathname));
  assert.ok(isWithin(databasePath, temporaryRoot));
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
