import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { resolve } from "node:path";

import { assertDisposableTestDatabase } from "./disposable-test-db-guard";

const target = process.argv[2];
assert.ok(target, "A test script path is required.");

const repositoryRoot = resolve(process.cwd());
const liveDevDb = resolve(repositoryRoot, "prisma/dev.db");
const initialDevDbFingerprint = databaseFingerprint(liveDevDb);
const temporaryDirectory = mkdtempSync(
  "/private/tmp/neda-disposable-db-test-"
);
const databasePath = resolve(temporaryDirectory, "dev.db");
const childEnvironment = {
  ...process.env,
  DATABASE_URL: `file:${databasePath}`,
  NEDA_DISPOSABLE_TEST_DB: "1",
  NODE_ENV: process.env.NODE_ENV ?? "test",
};

try {
  assertDisposableTestDatabase({
    env: childEnvironment,
    repositoryRoot,
  });

  const migrationsRoot = resolve(repositoryRoot, "prisma/migrations");
  for (const migrationName of readdirSync(migrationsRoot).sort()) {
    if (!/^\d+/.test(migrationName)) continue;
    const migrationFile = resolve(
      migrationsRoot,
      migrationName,
      "migration.sql"
    );
    if (!statSync(migrationFile).isFile()) continue;
    execFileSync("sqlite3", [databasePath], {
      input: readFileSync(migrationFile),
      stdio: ["pipe", "pipe", "pipe"],
    });
  }

  execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "--import",
      resolve(repositoryRoot, "scripts/disposable-test-db-preload.ts"),
      resolve(repositoryRoot, target),
      ...process.argv.slice(3),
    ],
    {
      cwd: repositoryRoot,
      env: childEnvironment,
      stdio: "inherit",
    }
  );

  const [
    totalAiDebugEvents,
    fixtureInternalFailedEvents,
    fixtureOpenAiPendingOrSuccessEvents,
  ] = execFileSync(
    "sqlite3",
    [
      "-readonly",
      databasePath,
      `
        SELECT count(*) FROM AiDebugEvent;
        SELECT count(*) FROM AiDebugEvent
          WHERE jobAnalysisId = 'job_ai_work_pack'
            AND provider = 'internal'
            AND status = 'failed';
        SELECT count(*) FROM AiDebugEvent
          WHERE jobAnalysisId = 'job_ai_work_pack'
            AND provider = 'openai'
            AND status IN ('pending', 'success');
      `,
    ],
    { encoding: "utf8" }
  )
    .trim()
    .split(/\s+/)
    .map(Number);
  if (target === "scripts/work-pack-production-policy.test.ts") {
    assert.ok(
      totalAiDebugEvents >= 5,
      "Production-policy test must persist debug events in its disposable DB."
    );
    assert.ok(
      fixtureInternalFailedEvents > 0,
      "Production-policy test must persist its internal failed fixture events in its disposable DB."
    );
    assert.equal(
      fixtureOpenAiPendingOrSuccessEvents,
      0,
      "Production-policy test must not persist OpenAI pending/success events."
    );
  }
  console.log(
    "[NEDA_DISPOSABLE_DB_AUDIT]",
    JSON.stringify({
      databasePath,
      totalAiDebugEvents,
      fixtureInternalFailedEvents,
      fixtureOpenAiPendingOrSuccessEvents,
    })
  );
} finally {
  try {
    assert.deepEqual(
      databaseFingerprint(liveDevDb),
      initialDevDbFingerprint,
      "Disposable test runner detected prisma/dev.db drift."
    );
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

function sha256File(path: string) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function databaseFingerprint(path: string) {
  const stat = statSync(path);
  return {
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    sha256: sha256File(path),
  };
}
