import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open, unlink } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
// Explicit extensions allow the CLI to use Node's native TypeScript stripping;
// tsx/esbuild would require a worker that this scorer deliberately denies.
// @ts-ignore TS5097: intentional native-TypeScript runtime entry.
import { parseMidzoneBlindResult, type MidzoneBlindResult } from "./midzone-blind-result.ts";
import {
  assertBlindBytesContainNoPrivateOracle,
  scoreMidzoneBlindResult,
  type MidzoneScoredComparison,
// @ts-expect-error TS5097: intentional native-TypeScript runtime entry.
} from "./midzone-scorer.ts";

export const MIDZONE_OFFLINE_SCORED_RESULT_VERSION =
  "neda-criterion-evaluator-midzone-offline-scored-result-v2" as const;
export const MIDZONE_BLIND_RESULT_MAX_BYTES = 2_000_000 as const;
const PRIVATE_TMP_PREFIX = "/private/tmp/" as const;
const BLIND_RESULT_BASENAME_PATTERN =
  /^neda-criterion-evaluator-midzone-blind-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.json$/;

type NodePermissionApi = {
  has(scope: string, reference?: string | URL): boolean;
};

type ProcessWithPermission = typeof process & {
  permission?: NodePermissionApi;
};

export class MidzoneOfflineScorerError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "MidzoneOfflineScorerError";
  }
}

export type PinnedMidzoneBlindResult = {
  absolutePath: string;
  expectedSha256: string;
  byteLength: number;
  rawUtf8: string;
  blindResult: MidzoneBlindResult;
};

export type MidzoneOfflineScoredResultFile = {
  resultVersion: typeof MIDZONE_OFFLINE_SCORED_RESULT_VERSION;
  createdAt: string;
  sourceBlindResult: {
    absolutePath: string;
    sha256: string;
    byteLength: number;
    captureComplete: true;
  };
  offlineIsolation: {
    nodePermissionModelRequired: true;
    networkPermissionGranted: false;
    childProcessPermissionGranted: false;
    workerPermissionGranted: false;
    openAiRequestCount: 0;
    otherExternalNetworkRequestCount: 0;
    retryCount: 0;
    fallbackCount: 0;
  };
  comparison: MidzoneScoredComparison;
};

export type OracleLoader = () => Promise<unknown>;

export function assertOfflineScorerPermissionBoundary(): void {
  const permission = (process as ProcessWithPermission).permission;
  if (!permission) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_SCORER_PERMISSION_MODEL_REQUIRED",
      "Run the offline scorer with Node's permission model enabled."
    );
  }
  if (permission.has("net")) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_SCORER_NETWORK_PERMISSION_FORBIDDEN",
      "The offline scorer requires network permission to be denied."
    );
  }
  if (permission.has("child")) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_SCORER_CHILD_PERMISSION_FORBIDDEN",
      "The offline scorer requires child-process permission to be denied."
    );
  }
  if (permission.has("worker")) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_SCORER_WORKER_PERMISSION_FORBIDDEN",
      "The offline scorer requires worker permission to be denied."
    );
  }
  if (
    permission.has("addon") ||
    permission.has("wasi") ||
    permission.has("inspector")
  ) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_SCORER_ESCAPE_PERMISSION_FORBIDDEN",
      "Native addon, WASI, and inspector permissions must be denied."
    );
  }
}

export async function readPinnedBlindResult(input: {
  blindResultPath: string;
  expectedSha256: string;
}): Promise<PinnedMidzoneBlindResult> {
  if (!/^[a-f0-9]{64}$/.test(input.expectedSha256)) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_BLIND_SHA256_ARGUMENT_INVALID",
      "The expected blind result SHA-256 must be exactly 64 lowercase hex characters."
    );
  }
  const absolutePath = resolve(input.blindResultPath);
  if (
    dirname(absolutePath) !== "/private/tmp" ||
    !BLIND_RESULT_BASENAME_PATTERN.test(basename(absolutePath))
  ) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_BLIND_PATH_NOT_PRIVATE_TMP",
      "Blind results must be direct /private/tmp children with the live runner's UUID filename."
    );
  }

  let fileHandle;
  try {
    fileHandle = await open(
      absolutePath,
      constants.O_RDONLY | constants.O_NOFOLLOW
    );
  } catch {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_BLIND_OPEN_FAILED",
      "Blind result could not be opened as a non-symlink file."
    );
  }

  try {
    const before = await fileHandle.stat();
    if (!before.isFile() || before.isSymbolicLink()) {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_NOT_REGULAR_FILE",
        "Blind result must be a regular, non-symlink file."
      );
    }
    if ((before.mode & 0o777) !== 0o600) {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_PERMISSION_INVALID",
        "Blind result mode must be exactly 0600."
      );
    }
    if (before.nlink !== 1) {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_LINK_COUNT_INVALID",
        "Blind result must not have additional hard links."
      );
    }
    if (
      before.size < 1 ||
      before.size > MIDZONE_BLIND_RESULT_MAX_BYTES
    ) {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_SIZE_INVALID",
        "Blind result size is outside the fixed scorer bound."
      );
    }

    // This is the sole content read. Hashing, UTF-8 decoding, and JSON parsing
    // all operate on this pinned in-memory byte sequence.
    const rawBytes = await fileHandle.readFile();
    const after = await fileHandle.stat();
    if (
      before.dev !== after.dev ||
      before.ino !== after.ino ||
      before.size !== after.size ||
      before.mtimeMs !== after.mtimeMs ||
      rawBytes.byteLength !== before.size
    ) {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_CHANGED_DURING_READ",
        "Blind result changed while its exact bytes were being pinned."
      );
    }

    const actualSha256 = createHash("sha256").update(rawBytes).digest("hex");
    if (actualSha256 !== input.expectedSha256) {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_SHA256_MISMATCH",
        "Blind result SHA-256 did not match the explicit pin."
      );
    }

    let rawUtf8: string;
    try {
      rawUtf8 = new TextDecoder("utf-8", { fatal: true }).decode(rawBytes);
    } catch {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_UTF8_INVALID",
        "Blind result is not strict UTF-8."
      );
    }
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawUtf8);
    } catch {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_JSON_INVALID",
        "Blind result is not valid JSON."
      );
    }
    let blindResult: MidzoneBlindResult;
    try {
      blindResult = parseMidzoneBlindResult(parsedJson);
    } catch {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_BLIND_SCHEMA_INVALID",
        "Blind result failed the strict completed-capture schema."
      );
    }
    return {
      absolutePath,
      expectedSha256: input.expectedSha256,
      byteLength: rawBytes.byteLength,
      rawUtf8,
      blindResult,
    };
  } finally {
    await fileHandle.close();
  }
}

export async function scorePinnedBlindResult(input: {
  blindResultPath: string;
  expectedSha256: string;
  oracleLoader: OracleLoader;
  now?: () => Date;
}): Promise<MidzoneOfflineScoredResultFile> {
  const pinned = await readPinnedBlindResult({
    blindResultPath: input.blindResultPath,
    expectedSha256: input.expectedSha256,
  });

  // Deliberately load private human metadata only after path, mode, exact raw
  // bytes, SHA-256, JSON, and the completed blind schema are all validated.
  const oracle = await input.oracleLoader();
  assertBlindBytesContainNoPrivateOracle(pinned.rawUtf8, oracle);
  const comparison = scoreMidzoneBlindResult(pinned.blindResult, oracle);

  return {
    resultVersion: MIDZONE_OFFLINE_SCORED_RESULT_VERSION,
    createdAt: (input.now?.() ?? new Date()).toISOString(),
    sourceBlindResult: {
      absolutePath: pinned.absolutePath,
      sha256: pinned.expectedSha256,
      byteLength: pinned.byteLength,
      captureComplete: true,
    },
    offlineIsolation: {
      nodePermissionModelRequired: true,
      networkPermissionGranted: false,
      childProcessPermissionGranted: false,
      workerPermissionGranted: false,
      openAiRequestCount: 0,
      otherExternalNetworkRequestCount: 0,
      retryCount: 0,
      fallbackCount: 0,
    },
    comparison,
  };
}

export async function writeUniqueScoredResult(
  result: MidzoneOfflineScoredResultFile
): Promise<{
  absolutePath: string;
  sha256: string;
  byteLength: number;
  mode: "0600";
}> {
  const absolutePath = `${PRIVATE_TMP_PREFIX}neda-criterion-evaluator-midzone-scored-${randomUUID()}.json`;
  const bytes = Buffer.from(`${JSON.stringify(result, null, 2)}\n`, "utf8");
  let created = false;
  try {
    const fileHandle = await open(absolutePath, "wx", 0o600);
    created = true;
    try {
      await fileHandle.writeFile(bytes);
      await fileHandle.sync();
      const written = await fileHandle.stat();
      if (
        !written.isFile() ||
        (written.mode & 0o777) !== 0o600 ||
        written.size !== bytes.byteLength
      ) {
        throw new MidzoneOfflineScorerError(
          "MIDZONE_SCORED_FILE_VERIFICATION_FAILED",
          "Scored comparison file failed its in-handle verification."
        );
      }
    } finally {
      await fileHandle.close();
    }
    const finalStat = await lstat(absolutePath);
    if (
      !finalStat.isFile() ||
      finalStat.isSymbolicLink() ||
      finalStat.nlink !== 1 ||
      (finalStat.mode & 0o777) !== 0o600 ||
      finalStat.size !== bytes.byteLength
    ) {
      throw new MidzoneOfflineScorerError(
        "MIDZONE_SCORED_FILE_VERIFICATION_FAILED",
        "Scored comparison file failed its final 0600 verification."
      );
    }
    return {
      absolutePath,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      byteLength: bytes.byteLength,
      mode: "0600",
    };
  } catch (error) {
    if (created) {
      try {
        await unlink(absolutePath);
      } catch {
        // Best-effort cleanup only for the unique file created by this process.
      }
    }
    if (error instanceof MidzoneOfflineScorerError) throw error;
    throw new MidzoneOfflineScorerError(
      "MIDZONE_SCORED_FILE_WRITE_FAILED",
      "Scored comparison could not be written safely."
    );
  }
}

export async function runScoreMidzoneCli(args: readonly string[]): Promise<void> {
  assertOfflineScorerPermissionBoundary();
  const parsed = parseCliArguments(args);
  const result = await scorePinnedBlindResult({
    blindResultPath: parsed.blindResultPath,
    expectedSha256: parsed.expectedSha256,
    oracleLoader: async () => {
      // @ts-expect-error TS5097: intentional native-TypeScript runtime entry.
      const privateOracleModule = await import("./shipday-midzone-private-oracle.ts");
      return privateOracleModule.SHIPDAY_MIDZONE_PRIVATE_ORACLE;
    },
  });
  const written = await writeUniqueScoredResult(result);
  process.stdout.write(
    `${JSON.stringify({
      status: "MIDZONE_OFFLINE_SCORING_COMPLETE",
      sourceBlindResultPath: result.sourceBlindResult.absolutePath,
      sourceBlindResultSha256: result.sourceBlindResult.sha256,
      scoredResultPath: written.absolutePath,
      scoredResultSha256: written.sha256,
      scoredResultBytes: written.byteLength,
      scoredResultMode: written.mode,
      openAiRequestCount: 0,
      otherExternalNetworkRequestCount: 0,
    })}\n`
  );
}

function parseCliArguments(args: readonly string[]): {
  blindResultPath: string;
  expectedSha256: string;
} {
  if (
    args.length !== 2 ||
    !args[0] ||
    args[0].startsWith("--") ||
    !args[1]?.startsWith("--sha256=")
  ) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_SCORER_ARGUMENTS_INVALID",
      "Usage: score-midzone.ts <blind-result-path> --sha256=<lowercase-64-hex>."
    );
  }
  const expectedSha256 = args[1].slice("--sha256=".length);
  if (!/^[a-f0-9]{64}$/.test(expectedSha256)) {
    throw new MidzoneOfflineScorerError(
      "MIDZONE_BLIND_SHA256_ARGUMENT_INVALID",
      "The expected blind result SHA-256 must be exactly 64 lowercase hex characters."
    );
  }
  return { blindResultPath: args[0], expectedSha256 };
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  return Boolean(entry) && pathToFileURL(resolve(entry)).href === import.meta.url;
}

if (isDirectExecution()) {
  runScoreMidzoneCli(process.argv.slice(2)).catch((error: unknown) => {
    const code =
      error instanceof MidzoneOfflineScorerError
        ? error.code
        : "MIDZONE_OFFLINE_SCORER_FAILED";
    process.stderr.write(`${code}\n`);
    process.exitCode = 1;
  });
}
