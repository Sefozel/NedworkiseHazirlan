import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { chmod, unlink, writeFile } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import ts from "typescript";
import {
  CRITERION_EVALUATOR_MODEL,
  CRITERION_EVALUATOR_REASONING_EFFORT,
  buildAttemptIdentityHash,
  buildCriterionEvaluatorRequest,
  buildExecutionIdentityHash,
  hashCanonical,
  validateCriterionReport,
  type CriterionOutcome,
  type CriterionReportValidation,
} from "./contract";
import {
  SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1,
  SHIPDAY_FULLSTACK_QUALITY_CEILING_V1,
} from "./shipday-fixtures";
import {
  SHIPDAY_MIDZONE_BLIND_CASES,
  SHIPDAY_MIDZONE_OPAQUE_CASE_IDS,
} from "./shipday-midzone-blind-cases";
import { SHIPDAY_MIDZONE_PRIVATE_ORACLE } from "./shipday-midzone-private-oracle";
import { SHIPDAY_WORK_PACK_PROVIDER_CONTEXT } from "./shipday-work-pack-provider-context";
import {
  SHIPDAY_MIDZONE_ACTIVE_ANSWER_VERSIONS,
  SHIPDAY_MIDZONE_AUTHORIZED_REQUEST_BODY_SHA256,
  SHIPDAY_MIDZONE_CANDIDATE_ANSWER_SHA256,
  SHIPDAY_MIDZONE_LIVE_CALL_PLAN,
  SHIPDAY_MIDZONE_PREPARED_CALLS,
  ShipdayMidzoneProviderPreparationError,
  assertShipdayMidzoneBlindCaseSet,
  buildShipdayMidzoneProviderSource,
  prepareShipdayMidzoneProviderCall,
} from "./midzone-provider";
import {
  MIDZONE_BLIND_ANSWER_SHA256,
  MIDZONE_BLIND_ANSWER_VERSIONS,
  MIDZONE_BLIND_CRITERION_IDS,
  MIDZONE_BLIND_EXPECTED_CALL_COUNT,
  MIDZONE_BLIND_FIXTURE_SET_ID,
  MIDZONE_BLIND_RESULT_VERSION,
  buildMidzoneEvidenceDiagnostics,
  parseMidzoneBlindResult,
  type MidzoneBlindResult,
  type MidzoneBlindSectionValidation,
} from "./midzone-blind-result";
import {
  MIDZONE_REVIEW_CLASS_OPTIONS,
  parseMidzonePrivateOracle,
  scoreMidzoneBlindResult,
} from "./midzone-scorer";
import {
  MidzoneOfflineScorerError,
  readPinnedBlindResult,
  scorePinnedBlindResult,
} from "./score-midzone";
import {
  MIDZONE_LIVE_FIXTURE_SELECTOR,
  createMidzoneLiveRequestGuard,
  isMidzoneLiveAuthorized,
  runMidzoneLive,
} from "./live-midzone";

type Test = { name: string; run: () => void | Promise<void> };
type SectionId = "q1" | "q3";

const EXACT_ANSWER_HASHES = {
  "MZ-7C2A:q1":
    "391b98e6d20eca547ccc6812e3e719f5e77b3073430548b1402d1cb95aa8d48a",
  "MZ-7C2A:q3":
    "7ff78b173822198bfca3d2322c23d373a4f226cab53b8e0542af4f06eab3688d",
  "MZ-1F9D:q1":
    "6d23453ee70849650df40f7cdcc19e432a525af847f2b43de31b0552d81bb825",
  "MZ-1F9D:q3":
    "56465183727549c0938b8a79d1c99926fea9f2fcf934fbadd69b80ac05bdf2a0",
  "MZ-8B4E:q1":
    "a1e761b727cc7c2bf3e020fef654b825692d8b52888027b57de4283fd5321a93",
  "MZ-8B4E:q3":
    "06108d1c7e5bb46212503e60a202a091e5120e61f4c406d73daba244ff8c7062",
  "MZ-3A6F:q1":
    "e3bea8522fb95db3da3783abe491f4c9b126f784e685591780a2e6a736bd492b",
  "MZ-3A6F:q3":
    "528fb64b0c64c4c408d5d44931a1f2bac159c77cbd2247c017cfde685cc5addb",
} as const;

const PRIVATE_EXACT_VALUES = [
  "SHIPDAY-P01",
  "SHIPDAY-P02",
  "SHIPDAY-P05",
  "SHIPDAY-P06",
  "İyi fakat deneyimsiz Junior",
  "Görünen problemi yakalayan fakat sistem akışını kuramayan ortalama Junior",
  "Uzun yazan fakat teknik olarak yüzeysel aday",
  "Teknik terimler kullanan fakat yanlış düşünen aday",
  "Ahmet",
  "Berk",
  "Melis",
  "Emre",
] as const;

function sha256Utf8(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function exactAnswer(caseId: string, sectionId: SectionId): string {
  const blindCase = SHIPDAY_MIDZONE_BLIND_CASES.find(
    (item) => item.opaqueCaseId === caseId
  );
  const answer = blindCase?.answers.find(
    (item) => item.answerSectionId === sectionId
  );
  assert.ok(answer);
  return answer.value;
}

function evidenceSpan(answer: string, ordinal: number): string {
  const start = ordinal === 0 ? 0 : Math.min(90, Math.max(0, answer.length - 55));
  const value = answer.slice(start, Math.min(answer.length, start + 55));
  assert.ok(value.length >= 12 && value.trim().split(/\s+/u).length >= 2);
  return value;
}

function expectedOutcome(
  caseId: string,
  sectionId: SectionId,
  criterionId: string
): CriterionOutcome {
  const oracleCase = SHIPDAY_MIDZONE_PRIVATE_ORACLE.find(
    (item) => item.opaqueCaseId === caseId
  );
  const criterion = oracleCase?.expectedCriteria.find(
    (item) =>
      item.answerSectionId === sectionId && item.criterionId === criterionId
  );
  assert.ok(criterion);
  return criterion.outcome;
}

function makeValidBlindResult(): MidzoneBlindResult {
  const calls = SHIPDAY_MIDZONE_PREPARED_CALLS.map((prepared) => {
    const answer = exactAnswer(
      prepared.opaqueCaseId,
      prepared.answerSectionId
    );
    const criterionIds = MIDZONE_BLIND_CRITERION_IDS[prepared.answerSectionId];
    const report = {
      caseId: SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack.caseId,
      candidatePackHash:
        SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack.packHash,
      answerSectionId: prepared.answerSectionId,
      criteria: criterionIds.map((criterionId, index) => {
        const outcome = expectedOutcome(
          prepared.opaqueCaseId,
          prepared.answerSectionId,
          criterionId
        );
        return {
          criterionId,
          outcome,
          disqualifyingErrorDetected: false,
          answerEvidence:
            outcome === "NOT_MET" || outcome === "INSUFFICIENT_EVIDENCE"
              ? ""
              : evidenceSpan(answer, index),
          briefReason: "Aday cevabındaki gözlenebilir davranış esas alındı.",
        };
      }),
    };
    const validation: MidzoneBlindSectionValidation = {
      status: "VALID",
      structuredOutputStatus: "VALID",
      evidenceValidationStatus: "VALID",
      report,
    };
    return {
      opaqueCaseId: prepared.opaqueCaseId,
      answerVersion: prepared.answerVersion,
      candidateAnswerSha256: prepared.candidateAnswerSha256,
      sectionId: prepared.answerSectionId,
      requestedModel: CRITERION_EVALUATOR_MODEL,
      providerReportedModel: CRITERION_EVALUATOR_MODEL,
      reasoningEffort: CRITERION_EVALUATOR_REASONING_EFFORT,
      requestCount: 1,
      providerInvocationCount: 1,
      retryCount: 0,
      attemptOrdinal: 1,
      inputBytes: prepared.requestBodyBytes,
      durationMs: 1,
      executionIdentityHash: prepared.executionIdentityHash,
      attemptIdentityHash: buildAttemptIdentityHash(
        prepared.executionIdentityHash,
        1
      ),
      requestBodyHash: prepared.requestBodySha256,
      validatedReportHash: hashCanonical(report),
      validation,
      evidenceDiagnostics: buildMidzoneEvidenceDiagnostics({
        answer,
        validation,
      }),
    };
  });

  return parseMidzoneBlindResult({
    resultVersion: MIDZONE_BLIND_RESULT_VERSION,
    fixtureSetId: MIDZONE_BLIND_FIXTURE_SET_ID,
    captureComplete: true,
    createdAt: "2026-08-02T12:00:00.000Z",
    execution: {
      requestedModel: CRITERION_EVALUATOR_MODEL,
      reasoningEffort: CRITERION_EVALUATOR_REASONING_EFFORT,
      plannedProviderInvocationCount: MIDZONE_BLIND_EXPECTED_CALL_COUNT,
      providerInvocationCount: MIDZONE_BLIND_EXPECTED_CALL_COUNT,
      retryCount: 0,
      fallbackCount: 0,
      otherExternalRequestCount: 0,
      allProviderCallsClosed: true,
    },
    calls,
  });
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function replaceValidCriterion(
  blind: MidzoneBlindResult,
  caseId: string,
  sectionId: SectionId,
  criterionId: string,
  patch: {
    outcome?: CriterionOutcome;
    disqualifyingErrorDetected?: boolean;
    answerEvidence?: string;
  }
): MidzoneBlindResult {
  const raw = clone(blind);
  const call = raw.calls.find(
    (item) => item.opaqueCaseId === caseId && item.sectionId === sectionId
  );
  assert.ok(call && call.validation.status === "VALID");
  const criterion = call.validation.report.criteria.find(
    (item) => item.criterionId === criterionId
  );
  assert.ok(criterion);
  Object.assign(criterion, patch);
  call.validatedReportHash = hashCanonical(call.validation.report);
  call.evidenceDiagnostics = buildMidzoneEvidenceDiagnostics({
    answer: exactAnswer(caseId, sectionId),
    validation: call.validation,
  });
  return parseMidzoneBlindResult(raw);
}

function replaceCallWithInvalid(
  blind: MidzoneBlindResult,
  caseId: string,
  sectionId: SectionId
): MidzoneBlindResult {
  const raw = clone(blind);
  const call = raw.calls.find(
    (item) => item.opaqueCaseId === caseId && item.sectionId === sectionId
  );
  assert.ok(call);
  call.providerReportedModel = null;
  call.validatedReportHash = null;
  call.validation = {
    status: "INVALID",
    code: "PROVIDER_ERROR",
    detail: "Provider request failed.",
    structuredOutputStatus: "NOT_AVAILABLE",
    evidenceValidationStatus: "NOT_RUN",
  };
  call.evidenceDiagnostics = {
    validEvidenceContractCount: 0,
    nonEmptyExactEvidenceCount: 0,
    evidenceWarningCount: 0,
    quotes: [],
  };
  return parseMidzoneBlindResult(raw);
}

function validValidationWithEvidence(
  sectionId: SectionId,
  firstEvidence: string,
  secondEvidence = ""
): MidzoneBlindSectionValidation {
  const ids = MIDZONE_BLIND_CRITERION_IDS[sectionId];
  return {
    status: "VALID",
    structuredOutputStatus: "VALID",
    evidenceValidationStatus: "VALID",
    report: {
      caseId: SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack.caseId,
      candidatePackHash:
        SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack.packHash,
      answerSectionId: sectionId,
      criteria: [
        {
          criterionId: ids[0],
          outcome: firstEvidence ? "MET" : "NOT_MET",
          disqualifyingErrorDetected: false,
          answerEvidence: firstEvidence,
          briefReason: "Birinci gözlenebilir gerekçe.",
        },
        {
          criterionId: ids[1],
          outcome: secondEvidence ? "MET" : "NOT_MET",
          disqualifyingErrorDetected: false,
          answerEvidence: secondEvidence,
          briefReason: "İkinci gözlenebilir gerekçe.",
        },
      ],
    },
  };
}

type RuntimeGraph = {
  localFiles: Set<string>;
  moduleSpecifiers: Set<string>;
};

function runtimeImportGraph(entryPath: string): RuntimeGraph {
  const localFiles = new Set<string>();
  const moduleSpecifiers = new Set<string>();
  const queue = [resolve(entryPath)];
  while (queue.length > 0) {
    const filePath = queue.shift();
    assert.ok(filePath);
    if (localFiles.has(filePath)) continue;
    localFiles.add(filePath);
    const sourceText = readFileSync(filePath, "utf8");
    const source = ts.createSourceFile(
      filePath,
      sourceText,
      ts.ScriptTarget.ESNext,
      true,
      filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );
    const imports: string[] = [];
    const addLiteral = (node: ts.Expression, kind: string) => {
      if (!ts.isStringLiteralLike(node)) {
        throw new Error(`NON_LITERAL_RUNTIME_IMPORT:${kind}:${filePath}`);
      }
      imports.push(node.text);
    };
    const visit = (node: ts.Node): void => {
      if (ts.isImportDeclaration(node)) {
        const clause = node.importClause;
        const named = clause?.namedBindings;
        const namedTypeOnly =
          named &&
          ts.isNamedImports(named) &&
          named.elements.length > 0 &&
          named.elements.every((item) => item.isTypeOnly);
        if (!clause?.isTypeOnly && !(namedTypeOnly && !clause.name)) {
          addLiteral(node.moduleSpecifier, "import");
        }
      } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
        if (!node.isTypeOnly) addLiteral(node.moduleSpecifier, "export");
      } else if (ts.isCallExpression(node)) {
        if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
          assert.equal(node.arguments.length, 1);
          addLiteral(node.arguments[0], "dynamic-import");
        } else if (
          ts.isIdentifier(node.expression) &&
          node.expression.text === "require"
        ) {
          assert.equal(node.arguments.length, 1);
          addLiteral(node.arguments[0], "require");
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
    for (const specifier of imports) {
      moduleSpecifiers.add(specifier);
      if (!specifier.startsWith(".")) continue;
      const local = resolveLocalImport(filePath, specifier);
      queue.push(local);
    }
  }
  return { localFiles, moduleSpecifiers };
}

function resolveLocalImport(importer: string, specifier: string): string {
  const base = resolve(dirname(importer), specifier);
  const candidates = extname(base)
    ? [base]
    : [`${base}.ts`, `${base}.tsx`, resolve(base, "index.ts")];
  const match = candidates.find((candidate) => existsSync(candidate));
  if (!match) throw new Error(`UNRESOLVED_LOCAL_IMPORT:${importer}:${specifier}`);
  return match;
}

function graphBasenames(graph: RuntimeGraph): string[] {
  return [...graph.localFiles].map((file) => file.split("/").at(-1) ?? file);
}

const tests: Test[] = [
  {
    name: "1. four blind cases preserve the exact eight answer hashes",
    run() {
      assertShipdayMidzoneBlindCaseSet();
      const observed: Record<string, string> = {};
      for (const blindCase of SHIPDAY_MIDZONE_BLIND_CASES) {
        for (const answer of blindCase.answers) {
          observed[`${blindCase.opaqueCaseId}:${answer.answerSectionId}`] =
            sha256Utf8(answer.value);
        }
      }
      assert.deepEqual(observed, EXACT_ANSWER_HASHES);
      assert.deepEqual(SHIPDAY_MIDZONE_CANDIDATE_ANSWER_SHA256, EXACT_ANSWER_HASHES);
    },
  },
  {
    name: "2. opaque IDs and active answer versions are unique",
    run() {
      assert.equal(new Set(SHIPDAY_MIDZONE_OPAQUE_CASE_IDS).size, 4);
      const versions = SHIPDAY_MIDZONE_BLIND_CASES.map(
        (item) => item.answerVersion
      );
      assert.equal(new Set(versions).size, 4);
      for (const item of SHIPDAY_MIDZONE_BLIND_CASES) {
        assert.equal(
          item.answerVersion,
          SHIPDAY_MIDZONE_ACTIVE_ANSWER_VERSIONS[item.opaqueCaseId]
        );
      }
    },
  },
  {
    name: "3. provider-safe blind case module contains no private metadata",
    run() {
      const source = readFileSync(
        resolve(import.meta.dirname, "shipday-midzone-blind-cases.ts"),
        "utf8"
      );
      for (const forbidden of [
        ...PRIVATE_EXACT_VALUES,
        "humanProfileId",
        "humanOnlyLabel",
        "provisionalReference",
        "goldLabel",
        "expectedOutcome",
        "oracleNotes",
      ]) {
        assert.equal(source.includes(forbidden), false, forbidden);
      }
    },
  },
  {
    name: "4. live runner transitive graph excludes private oracle and scorer",
    run() {
      const graph = runtimeImportGraph(
        resolve(import.meta.dirname, "live-midzone.ts")
      );
      const basenames = graphBasenames(graph);
      for (const forbidden of [
        "shipday-midzone-private-oracle.ts",
        "midzone-scorer.ts",
        "score-midzone.ts",
        "live.ts",
        "shipday-fixtures.ts",
      ]) {
        assert.equal(basenames.includes(forbidden), false, forbidden);
      }
      const joined = [...graph.localFiles]
        .map((file) => readFileSync(file, "utf8"))
        .join("\n");
      for (const forbidden of PRIVATE_EXACT_VALUES) {
        assert.equal(joined.includes(forbidden), false, forbidden);
      }
    },
  },
  {
    name: "5. request builder rejects oracle and human-label fields",
    run() {
      const answer = exactAnswer("MZ-7C2A", "q1");
      const base = {
        candidatePack: clone(SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack),
        evaluatorPack: clone(SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.evaluatorPack),
        answerSectionId: "q1",
        answer: { answerSectionId: "q1", value: answer },
      };
      assert.throws(
        () =>
          buildShipdayMidzoneProviderSource({
            ...base,
            humanLabel: "private",
          }),
        (error: unknown) =>
          error instanceof ShipdayMidzoneProviderPreparationError &&
          error.code === "PROVIDER_FORBIDDEN_FIELD"
      );
      assert.throws(
        () =>
          buildShipdayMidzoneProviderSource({
            ...base,
            answer: { ...base.answer, expectedOutcome: "STRONG" },
          }),
        (error: unknown) =>
          error instanceof ShipdayMidzoneProviderPreparationError &&
          error.code === "PROVIDER_FORBIDDEN_FIELD"
      );
    },
  },
  {
    name: "6. nested structural allowlist violations fail closed",
    run() {
      const call = prepareShipdayMidzoneProviderCall({
        opaqueCaseId: "MZ-7C2A",
        answerSectionId: "q1",
      });
      const raw = {
        candidatePack: {
          ...clone(SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack),
          oracle: { outcome: "PARTIAL" },
        },
        evaluatorPack: clone(SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.evaluatorPack),
        answerSectionId: "q1",
        answer: {
          answerSectionId: "q1",
          value: exactAnswer("MZ-7C2A", "q1"),
        },
      };
      assert.throws(
        () => buildShipdayMidzoneProviderSource(raw),
        (error: unknown) =>
          error instanceof ShipdayMidzoneProviderPreparationError &&
          error.code === "PROVIDER_FORBIDDEN_FIELD"
      );
      assert.throws(
        () =>
          buildShipdayMidzoneProviderSource({
            candidatePack: clone(
              SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack
            ),
            evaluatorPack: clone(
              SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.evaluatorPack
            ),
            answerSectionId: "q1",
            answer: {
              answerSectionId: "q1",
              value: `${call.source.untrustedCandidateData.candidateAnswer.value}\nMZ-7C2A`,
            },
          }),
        (error: unknown) =>
          error instanceof ShipdayMidzoneProviderPreparationError &&
          (error.code === "PROVIDER_ANSWER_NOT_AUTHORIZED" ||
            error.code === "PROVIDER_FORBIDDEN_VALUE_LEAK")
      );
    },
  },
  {
    name: "7. exact forbidden private values never enter any provider body",
    run() {
      for (const prepared of SHIPDAY_MIDZONE_PREPARED_CALLS) {
        const serialized = JSON.stringify(prepared.request.body);
        for (const forbidden of [
          ...PRIVATE_EXACT_VALUES,
          ...SHIPDAY_MIDZONE_OPAQUE_CASE_IDS,
        ]) {
          assert.equal(serialized.includes(forbidden), false, forbidden);
        }
      }
    },
  },
  {
    name: "8. case-specific expected outcome maps never enter provider bodies",
    run() {
      const serializedBodies = SHIPDAY_MIDZONE_PREPARED_CALLS.map((item) =>
        JSON.stringify(item.request.body)
      );
      for (const oracleCase of SHIPDAY_MIDZONE_PRIVATE_ORACLE) {
        const outcomeMap = Object.fromEntries(
          oracleCase.expectedCriteria.map((item) => [
            `${item.answerSectionId}:${item.criterionId}`,
            item.outcome,
          ])
        );
        const exactMap = JSON.stringify(outcomeMap);
        for (const body of serializedBodies) {
          assert.equal(body.includes(exactMap), false);
          assert.equal(body.includes(JSON.stringify(oracleCase)), false);
        }
      }
    },
  },
  {
    name: "9. blind result strict schema rejects oracle and comparison fields",
    run() {
      const blind = makeValidBlindResult();
      assert.throws(() =>
        parseMidzoneBlindResult({ ...blind, humanLabel: "private" })
      );
      const nested = clone(blind) as unknown as Record<string, unknown>;
      const calls = nested.calls as Array<Record<string, unknown>>;
      calls[0].comparison = { expectedOutcome: "STRONG" };
      assert.throws(() => parseMidzoneBlindResult(nested));
    },
  },
  {
    name: "10. scorer runtime graph excludes live/provider/contract and network modules",
    run() {
      const graph = runtimeImportGraph(
        resolve(import.meta.dirname, "score-midzone.ts")
      );
      const basenames = graphBasenames(graph);
      for (const forbidden of [
        "live.ts",
        "live-midzone.ts",
        "live-runtime.ts",
        "midzone-provider.ts",
        "contract.ts",
      ]) {
        assert.equal(basenames.includes(forbidden), false, forbidden);
      }
      for (const forbidden of [
        "node:http",
        "node:https",
        "node:net",
        "node:tls",
        "node:dgram",
        "node:dns",
        "openai",
      ]) {
        assert.equal(graph.moduleSpecifiers.has(forbidden), false, forbidden);
      }
      const joined = [...graph.localFiles]
        .map((file) => readFileSync(file, "utf8"))
        .join("\n");
      assert.equal(/\bfetch\s*\(/u.test(joined), false);
    },
  },
  {
    name: "11. scorer CLI requires permission model and denies network permission",
    run() {
      const scorerPath = resolve(import.meta.dirname, "score-midzone.ts");
      const withoutPermission = spawnSync(process.execPath, [scorerPath], {
        encoding: "utf8",
      });
      assert.notEqual(withoutPermission.status, 0);
      assert.match(
        withoutPermission.stderr,
        /MIDZONE_SCORER_PERMISSION_MODEL_REQUIRED/
      );

      const withNetwork = spawnSync(
        process.execPath,
        [
          "--permission",
          `--allow-fs-read=${resolve(import.meta.dirname, "../..")}`,
          "--allow-net",
          scorerPath,
        ],
        { encoding: "utf8" }
      );
      assert.notEqual(withNetwork.status, 0);
      assert.match(
        withNetwork.stderr,
        /MIDZONE_SCORER_NETWORK_PERMISSION_FORBIDDEN/
      );
    },
  },
  {
    name: "12. scorer comparison uses only strict blind result and private oracle",
    run() {
      const blind = makeValidBlindResult();
      const scored = scoreMidzoneBlindResult(
        blind,
        SHIPDAY_MIDZONE_PRIVATE_ORACLE
      );
      assert.equal(scored.totalCriterionCount, 16);
      assert.equal(scored.exactOutcomeMatchCount, 16);
      assert.equal(scored.outcomeMismatchCount, 0);
      assert.equal(scored.disqualifierMismatchCount, 0);
      assert.equal(scored.cases.length, 4);
    },
  },
  {
    name: "13. all four cases bind only q1/q3 and the exact four rubric criteria",
    run() {
      assert.deepEqual(SHIPDAY_MIDZONE_LIVE_CALL_PLAN, [
        "MZ-7C2A:q1",
        "MZ-7C2A:q3",
        "MZ-1F9D:q1",
        "MZ-1F9D:q3",
        "MZ-8B4E:q1",
        "MZ-8B4E:q3",
        "MZ-3A6F:q1",
        "MZ-3A6F:q3",
      ]);
      const rubrics = SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.evaluatorPack
        .answerSectionRubric as readonly {
        answerSectionId: string;
        criteria: readonly { id: string }[];
      }[];
      assert.deepEqual(
        rubrics.map((item) => [
          item.answerSectionId,
          item.criteria.map((criterion) => criterion.id),
        ]),
        [
          ["q1", ["q1-c1", "q1-c2"]],
          ["q3", ["q3-c1", "q3-c2"]],
        ]
      );
    },
  },
  {
    name: "14. private oracle coverage is exactly four cases and sixteen criteria",
    run() {
      const oracle = parseMidzonePrivateOracle(
        SHIPDAY_MIDZONE_PRIVATE_ORACLE
      );
      assert.equal(oracle.length, 4);
      assert.equal(
        oracle.flatMap((item) => item.expectedCriteria).length,
        16
      );
      assert.equal(
        new Set(oracle.map((item) => item.opaqueCaseId)).size,
        4
      );
    },
  },
  {
    name: "15. every oracle outcome and disqualifier is valid and complete",
    run() {
      const allowed = new Set([
        "STRONG",
        "MET",
        "PARTIAL",
        "NOT_MET",
        "INSUFFICIENT_EVIDENCE",
      ]);
      for (const oracleCase of SHIPDAY_MIDZONE_PRIVATE_ORACLE) {
        assert.equal(oracleCase.expectedCriteria.length, 4);
        for (const criterion of oracleCase.expectedCriteria) {
          assert.equal(allowed.has(criterion.outcome), true);
          assert.equal(typeof criterion.disqualifyingErrorDetected, "boolean");
        }
      }
    },
  },
  {
    name: "16. provider context is exact-equal to the preserved legacy work pack",
    run() {
      assert.deepEqual(
        SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack,
        SHIPDAY_FULLSTACK_QUALITY_CEILING_V1.candidatePack
      );
      assert.deepEqual(
        SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.evaluatorPack,
        SHIPDAY_FULLSTACK_QUALITY_CEILING_V1.evaluatorPack
      );
      assert.equal(
        SHIPDAY_FULLSTACK_NONSENSE_CONTROL_V1.provisionalExpectedOutcomes.every(
          (item) => item.outcome === "NOT_MET"
        ),
        true
      );
    },
  },
  {
    name: "17. exact eight request bodies are unique and within hard budgets",
    run() {
      assert.equal(SHIPDAY_MIDZONE_PREPARED_CALLS.length, 8);
      assert.equal(
        new Set(
          SHIPDAY_MIDZONE_PREPARED_CALLS.map(
            (item) => item.requestBodySha256
          )
        ).size,
        8
      );
      assert.equal(
        SHIPDAY_MIDZONE_PREPARED_CALLS.every(
          (item) =>
            item.requestBodyBytes > 0 && item.requestBodyBytes <= 100_000
        ),
        true
      );
      assert.ok(
        SHIPDAY_MIDZONE_PREPARED_CALLS.reduce(
          (sum, item) => sum + item.requestBodyBytes,
          0
        ) <= 800_000
      );
      assert.deepEqual(
        Object.keys(SHIPDAY_MIDZONE_AUTHORIZED_REQUEST_BODY_SHA256),
        SHIPDAY_MIDZONE_LIVE_CALL_PLAN
      );
    },
  },
  {
    name: "18. exact evidence substring validation and fabricated evidence rejection remain active",
    run() {
      const prepared = SHIPDAY_MIDZONE_PREPARED_CALLS[0];
      const answer = exactAnswer(prepared.opaqueCaseId, "q1");
      const report = {
        caseId: SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack.caseId,
        candidatePackHash:
          SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack.packHash,
        answerSectionId: "q1",
        criteria: [
          {
            criterionId: "q1-c1",
            outcome: "MET",
            disqualifyingErrorDetected: false,
            answerEvidence: evidenceSpan(answer, 0),
            briefReason: "Exact cevap kanıtı kullanıldı.",
          },
          {
            criterionId: "q1-c2",
            outcome: "NOT_MET",
            disqualifyingErrorDetected: false,
            answerEvidence: "",
            briefReason: "İlgili davranış gösterilmedi.",
          },
        ],
      };
      assert.equal(
        validateCriterionReport(report, prepared.source).status,
        "VALID"
      );
      report.criteria[0].answerEvidence = "uydurulmuş ve cevapta olmayan kanıt";
      const invalid = validateCriterionReport(report, prepared.source);
      assert.equal(invalid.status, "INVALID");
      if (invalid.status === "INVALID") {
        assert.equal(invalid.code, "INVALID_EVIDENCE_REFERENCE");
      }
    },
  },
  {
    name: "19. NOT_MET with empty evidence remains valid",
    run() {
      const prepared = SHIPDAY_MIDZONE_PREPARED_CALLS[0];
      const report = {
        caseId: SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack.caseId,
        candidatePackHash:
          SHIPDAY_WORK_PACK_PROVIDER_CONTEXT.candidatePack.packHash,
        answerSectionId: "q1",
        criteria: ["q1-c1", "q1-c2"].map((criterionId) => ({
          criterionId,
          outcome: "NOT_MET",
          disqualifyingErrorDetected: false,
          answerEvidence: "",
          briefReason: "İlgili davranış gösterilmedi.",
        })),
      };
      assert.equal(
        validateCriterionReport(report, prepared.source).status,
        "VALID"
      );
    },
  },
  {
    name: "20. identical input is canonical while attempt ordinals remain distinct",
    run() {
      const prepared = SHIPDAY_MIDZONE_PREPARED_CALLS[0];
      const requestA = buildCriterionEvaluatorRequest(prepared.source);
      const requestB = buildCriterionEvaluatorRequest(prepared.source);
      assert.equal(hashCanonical(requestA.body), hashCanonical(requestB.body));
      const executionA = buildExecutionIdentityHash(requestA);
      const executionB = buildExecutionIdentityHash(requestB);
      assert.equal(executionA, executionB);
      assert.notEqual(
        buildAttemptIdentityHash(executionA, 1),
        buildAttemptIdentityHash(executionA, 2)
      );
    },
  },
  {
    name: "21. candidate answers are never mutated by evaluation or scoring",
    run() {
      const beforeCases = clone(SHIPDAY_MIDZONE_BLIND_CASES);
      const blind = makeValidBlindResult();
      const beforeBlind = clone(blind);
      const beforeOracle = clone(SHIPDAY_MIDZONE_PRIVATE_ORACLE);
      scoreMidzoneBlindResult(blind, SHIPDAY_MIDZONE_PRIVATE_ORACLE);
      assert.deepEqual(SHIPDAY_MIDZONE_BLIND_CASES, beforeCases);
      assert.deepEqual(blind, beforeBlind);
      assert.deepEqual(SHIPDAY_MIDZONE_PRIVATE_ORACLE, beforeOracle);
    },
  },
  {
    name: "22. scorer covers true, outcome, disqualifier, and invalid-report paths",
    run() {
      const exact = makeValidBlindResult();
      assert.equal(
        scoreMidzoneBlindResult(exact, SHIPDAY_MIDZONE_PRIVATE_ORACLE)
          .exactOutcomeMatchCount,
        16
      );
      const outcomeMismatch = replaceValidCriterion(
        exact,
        "MZ-7C2A",
        "q1",
        "q1-c1",
        { outcome: "MET" }
      );
      const outcomeScore = scoreMidzoneBlindResult(
        outcomeMismatch,
        SHIPDAY_MIDZONE_PRIVATE_ORACLE
      );
      assert.equal(outcomeScore.outcomeMismatchCount, 1);
      assert.equal(
        outcomeScore.cases
          .flatMap((item) => item.comparisons)
          .some((item) => item.result === "OUTCOME_MISMATCH"),
        true
      );

      const disqualifierMismatch = replaceValidCriterion(
        exact,
        "MZ-8B4E",
        "q1",
        "q1-c2",
        {
          disqualifyingErrorDetected: true,
          answerEvidence: evidenceSpan(exactAnswer("MZ-8B4E", "q1"), 1),
        }
      );
      const disqualifierScore = scoreMidzoneBlindResult(
        disqualifierMismatch,
        SHIPDAY_MIDZONE_PRIVATE_ORACLE
      );
      assert.equal(disqualifierScore.disqualifierMismatchCount, 1);
      assert.equal(
        disqualifierScore.cases
          .flatMap((item) => item.comparisons)
          .some((item) => item.result === "DISQUALIFIER_MISMATCH"),
        true
      );

      const invalid = replaceCallWithInvalid(exact, "MZ-7C2A", "q1");
      const invalidScore = scoreMidzoneBlindResult(
        invalid,
        SHIPDAY_MIDZONE_PRIVATE_ORACLE
      );
      assert.equal(invalidScore.invalidReportCount, 2);
      assert.equal(
        invalidScore.cases
          .flatMap((item) => item.comparisons)
          .filter((item) => item.result === "INVALID_REPORT").length,
        2
      );
    },
  },
  {
    name: "23. outcome and disqualifier mismatches are counted independently",
    run() {
      const exact = makeValidBlindResult();
      const both = replaceValidCriterion(
        exact,
        "MZ-7C2A",
        "q1",
        "q1-c1",
        {
          outcome: "NOT_MET",
          disqualifyingErrorDetected: true,
          answerEvidence: evidenceSpan(exactAnswer("MZ-7C2A", "q1"), 0),
        }
      );
      const score = scoreMidzoneBlindResult(
        both,
        SHIPDAY_MIDZONE_PRIVATE_ORACLE
      );
      assert.equal(score.outcomeMismatchCount, 1);
      assert.equal(score.disqualifierMismatchCount, 1);
      const comparison = score.cases
        .flatMap((item) => item.comparisons)
        .find(
          (item) =>
            item.opaqueCaseId === "MZ-7C2A" &&
            item.criterionId === "q1-c1"
        );
      assert.ok(comparison);
      assert.equal(comparison.outcomeMatches, false);
      assert.equal(comparison.disqualifierMatches, false);
      assert.equal(comparison.result, "OUTCOME_MISMATCH");
      assert.equal(comparison.reviewStatus, "REVIEW_REQUIRED");
      assert.equal(comparison.reviewClassSelection, null);
      assert.deepEqual(comparison.reviewClassOptions, MIDZONE_REVIEW_CLASS_OPTIONS);
    },
  },
  {
    name: "24. evidence warnings use strict greater-than sixty percent and exact same-section reuse",
    run() {
      const atBoundary = buildMidzoneEvidenceDiagnostics({
        answer: "abc deWXYZ",
        validation: validValidationWithEvidence("q1", "abc de"),
      });
      assert.equal(
        atBoundary.quotes[0].warningCodes.includes(
          "EVIDENCE_OVERBROAD_WARNING"
        ),
        false
      );
      const over = buildMidzoneEvidenceDiagnostics({
        answer: "abc defXYZ",
        validation: validValidationWithEvidence("q1", "abc def"),
      });
      assert.equal(
        over.quotes[0].warningCodes.includes(
          "EVIDENCE_OVERBROAD_WARNING"
        ),
        true
      );
      const reused = buildMidzoneEvidenceDiagnostics({
        answer: "aynı exact kanıt ve başka metin",
        validation: validValidationWithEvidence(
          "q1",
          "aynı exact kanıt",
          "aynı exact kanıt"
        ),
      });
      assert.equal(
        reused.quotes.every((item) =>
          item.warningCodes.includes(
            "EVIDENCE_REUSED_ACROSS_CRITERIA_WARNING"
          )
        ),
        true
      );
      const separateSection = buildMidzoneEvidenceDiagnostics({
        answer: "aynı exact kanıt ve başka metin",
        validation: validValidationWithEvidence("q3", "aynı exact kanıt"),
      });
      assert.equal(
        separateSection.quotes[0].warningCodes.includes(
          "EVIDENCE_REUSED_ACROSS_CRITERIA_WARNING"
        ),
        false
      );
    },
  },
  {
    name: "25. evidence metrics use Unicode code points and do not change outcomes",
    run() {
      const validation = validValidationWithEvidence("q1", "😀 iki kelime");
      const before: CriterionReportValidation = clone(validation);
      const diagnostics = buildMidzoneEvidenceDiagnostics({
        answer: "😀 iki kelime ve devamı",
        validation,
      });
      assert.equal(
        diagnostics.quotes[0].evidenceCodePointLength,
        Array.from("😀 iki kelime").length
      );
      assert.deepEqual(validation, before);
      assert.equal(validation.status, "VALID");
      if (validation.status === "VALID") {
        assert.equal(validation.report.criteria[0].outcome, "MET");
      }
    },
  },
  {
    name: "26. blind file SHA is pinned before private oracle loading",
    async run() {
      const blind = makeValidBlindResult();
      const bytes = Buffer.from(`${JSON.stringify(blind)}\n`, "utf8");
      const path = `/private/tmp/neda-criterion-evaluator-midzone-blind-${randomUUID()}.json`;
      await writeFile(path, bytes, { flag: "wx", mode: 0o600 });
      await chmod(path, 0o600);
      let oracleLoaded = false;
      try {
        await assert.rejects(
          scorePinnedBlindResult({
            blindResultPath: path,
            expectedSha256: "0".repeat(64),
            oracleLoader: async () => {
              oracleLoaded = true;
              return SHIPDAY_MIDZONE_PRIVATE_ORACLE;
            },
          }),
          (error: unknown) =>
            error instanceof MidzoneOfflineScorerError &&
            error.code === "MIDZONE_BLIND_SHA256_MISMATCH"
        );
        assert.equal(oracleLoaded, false);
        const hash = createHash("sha256").update(bytes).digest("hex");
        const pinned = await readPinnedBlindResult({
          blindResultPath: path,
          expectedSha256: hash,
        });
        assert.equal(pinned.expectedSha256, hash);
        assert.equal(pinned.byteLength, bytes.byteLength);
      } finally {
        await unlink(path);
      }
    },
  },
  {
    name: "27. scoring cannot change provider request counts and fails before a blind capture exists",
    async run() {
      const blind = makeValidBlindResult();
      const before = clone(blind.execution);
      scoreMidzoneBlindResult(blind, SHIPDAY_MIDZONE_PRIVATE_ORACLE);
      assert.deepEqual(blind.execution, before);
      assert.equal(blind.execution.providerInvocationCount, 8);
      let oracleLoaded = false;
      await assert.rejects(
        scorePinnedBlindResult({
          blindResultPath: `/private/tmp/neda-criterion-evaluator-midzone-blind-${randomUUID()}.json`,
          expectedSha256: "0".repeat(64),
          oracleLoader: async () => {
            oracleLoaded = true;
            return SHIPDAY_MIDZONE_PRIVATE_ORACLE;
          },
        }),
        (error: unknown) =>
          error instanceof MidzoneOfflineScorerError &&
          error.code === "MIDZONE_BLIND_OPEN_FAILED"
      );
      assert.equal(oracleLoaded, false);
    },
  },
  {
    name: "28. live authorization requires exact env, flag, and fixture selector with no duplicates",
    run() {
      assert.equal(
        isMidzoneLiveAuthorized(["--live", MIDZONE_LIVE_FIXTURE_SELECTOR], "1"),
        true
      );
      for (const [args, env] of [
        [[MIDZONE_LIVE_FIXTURE_SELECTOR], "1"],
        [["--live"], "1"],
        [["--live", "--fixture-set=wrong"], "1"],
        [["--live", MIDZONE_LIVE_FIXTURE_SELECTOR], "0"],
        [["--live", "--live", MIDZONE_LIVE_FIXTURE_SELECTOR], "1"],
        [["--live", MIDZONE_LIVE_FIXTURE_SELECTOR, MIDZONE_LIVE_FIXTURE_SELECTOR], "1"],
      ] as const) {
        assert.equal(isMidzoneLiveAuthorized(args, env), false);
      }
    },
  },
  {
    name: "29. provider and blind contracts pin the same answer versions and hashes",
    run() {
      for (const prepared of SHIPDAY_MIDZONE_PREPARED_CALLS) {
        assert.equal(
          prepared.answerVersion,
          MIDZONE_BLIND_ANSWER_VERSIONS[prepared.opaqueCaseId]
        );
        assert.equal(
          prepared.candidateAnswerSha256,
          MIDZONE_BLIND_ANSWER_SHA256[prepared.opaqueCaseId][
            prepared.answerSectionId
          ]
        );
      }
    },
  },
  {
    name: "30. pure scoring is deterministic and emits no score/rank/segment fields",
    run() {
      const blind = makeValidBlindResult();
      const first = scoreMidzoneBlindResult(
        blind,
        SHIPDAY_MIDZONE_PRIVATE_ORACLE
      );
      const second = scoreMidzoneBlindResult(
        clone(blind),
        clone(SHIPDAY_MIDZONE_PRIVATE_ORACLE)
      );
      assert.deepEqual(first, second);
      const serialized = JSON.stringify(first);
      for (const forbiddenKey of [
        '"score"',
        '"rank"',
        '"segment"',
        '"evidenceConfidence"',
      ]) {
        assert.equal(serialized.includes(forbiddenKey), false, forbiddenKey);
      }
    },
  },
  {
    name: "31. full blind live wiring admits exactly eight fake requests and writes a strict 0600 result",
    async run() {
      const expected = makeValidBlindResult();
      let nativeRequestCount = 0;
      const fakeFetch: typeof fetch = async () => {
        const call = expected.calls[nativeRequestCount];
        assert.ok(call && call.validation.status === "VALID");
        nativeRequestCount += 1;
        return new Response(
          JSON.stringify({
            id: `offline-midzone-${nativeRequestCount}`,
            model: CRITERION_EVALUATOR_MODEL,
            status: "completed",
            output: [
              {
                type: "message",
                content: [
                  {
                    type: "output_text",
                    text: JSON.stringify(call.validation.report),
                  },
                ],
              },
            ],
            usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
          }),
          {
            status: 200,
            headers: { "x-request-id": `offline-${nativeRequestCount}` },
          }
        );
      };

      const result = await runMidzoneLive(
        ["--live", MIDZONE_LIVE_FIXTURE_SELECTOR],
        {
          NEDA_CRITERION_EVALUATOR_POC_LIVE: "1",
          OPENAI_API_KEY: "offline-placeholder",
        },
        fakeFetch
      );
      assert.equal(result.status, "BLIND_RESULT_CAPTURED");
      if (result.status !== "BLIND_RESULT_CAPTURED") return;
      try {
        assert.equal(nativeRequestCount, 8);
        assert.equal(result.requestCount, 8);
        const stat = statSync(result.outputPath);
        assert.equal(stat.mode & 0o777, 0o600);
        const bytes = readFileSync(result.outputPath);
        assert.equal(bytes.byteLength, result.sizeBytes);
        assert.equal(
          createHash("sha256").update(bytes).digest("hex"),
          result.sha256
        );
        const parsed = parseMidzoneBlindResult(JSON.parse(bytes.toString("utf8")));
        assert.equal(parsed.calls.length, 8);
        const serialized = bytes.toString("utf8");
        for (const forbidden of PRIVATE_EXACT_VALUES) {
          assert.equal(serialized.includes(forbidden), false, forbidden);
        }
      } finally {
        await unlink(result.outputPath);
      }
    },
  },
  {
    name: "32. mid-zone guard blocks an unauthorized body before fake fetch",
    async run() {
      let nativeRequestCount = 0;
      const guard = createMidzoneLiveRequestGuard(async () => {
        nativeRequestCount += 1;
        return new Response("{}", { status: 200 });
      });
      const prepared = SHIPDAY_MIDZONE_PREPARED_CALLS[0];
      const tampered = clone(prepared.request.body) as Record<string, unknown>;
      tampered.store = true;
      await assert.rejects(
        guard.runAuthorizedRequest(tampered, () =>
          guard.fetch(prepared.request.endpoint, {
            method: "POST",
            body: JSON.stringify(tampered),
          })
        )
      );
      assert.equal(nativeRequestCount, 0);
      assert.equal(guard.snapshot().openAiResponsesRequests, 0);
    },
  },
  {
    name: "33. native permission-mode scorer completes with network denied and writes exact 0600 output",
    async run() {
      const blind = makeValidBlindResult();
      const bytes = Buffer.from(`${JSON.stringify(blind, null, 2)}\n`, "utf8");
      const blindPath = `/private/tmp/neda-criterion-evaluator-midzone-blind-${randomUUID()}.json`;
      await writeFile(blindPath, bytes, { flag: "wx", mode: 0o600 });
      await chmod(blindPath, 0o600);
      const blindSha256 = createHash("sha256").update(bytes).digest("hex");
      let scoredPath: string | undefined;
      try {
        const repositoryRoot = resolve(import.meta.dirname, "../..");
        const scorerPath = resolve(import.meta.dirname, "score-midzone.ts");
        const child = spawnSync(
          process.execPath,
          [
            "--permission",
            `--allow-fs-read=${repositoryRoot}`,
            "--allow-fs-read=/private/tmp",
            "--allow-fs-write=/private/tmp",
            scorerPath,
            blindPath,
            `--sha256=${blindSha256}`,
          ],
          { encoding: "utf8", maxBuffer: 2_000_000 }
        );
        assert.equal(child.status, 0, child.stderr);
        const summary = JSON.parse(child.stdout) as {
          status: string;
          scoredResultPath: string;
          scoredResultSha256: string;
          scoredResultBytes: number;
          scoredResultMode: string;
          openAiRequestCount: number;
          otherExternalNetworkRequestCount: number;
        };
        scoredPath = summary.scoredResultPath;
        assert.equal(summary.status, "MIDZONE_OFFLINE_SCORING_COMPLETE");
        assert.equal(summary.scoredResultMode, "0600");
        assert.equal(summary.openAiRequestCount, 0);
        assert.equal(summary.otherExternalNetworkRequestCount, 0);
        const scoredStat = statSync(scoredPath);
        assert.equal(scoredStat.mode & 0o777, 0o600);
        const scoredBytes = readFileSync(scoredPath);
        assert.equal(scoredBytes.byteLength, summary.scoredResultBytes);
        assert.equal(
          createHash("sha256").update(scoredBytes).digest("hex"),
          summary.scoredResultSha256
        );
        const scored = JSON.parse(scoredBytes.toString("utf8")) as {
          offlineIsolation: {
            networkPermissionGranted: boolean;
            openAiRequestCount: number;
          };
          comparison: { exactOutcomeMatchCount: number };
        };
        assert.equal(scored.offlineIsolation.networkPermissionGranted, false);
        assert.equal(scored.offlineIsolation.openAiRequestCount, 0);
        assert.equal(scored.comparison.exactOutcomeMatchCount, 16);
      } finally {
        if (scoredPath) await unlink(scoredPath);
        await unlink(blindPath);
      }
    },
  },
];

async function runTests(): Promise<void> {
  let passed = 0;
  for (const test of tests) {
    try {
      await test.run();
      passed += 1;
      console.log(`PASS ${test.name}`);
    } catch (error) {
      console.error(`FAIL ${test.name}`);
      console.error(error);
    }
  }

  console.log(`Mid-zone offline tests: ${passed}/${tests.length} passed.`);
  if (passed !== tests.length) process.exitCode = 1;
}

runTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
