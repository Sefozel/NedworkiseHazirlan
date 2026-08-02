import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";

import { assertDisposableTestDatabase } from "./disposable-test-db-guard";

const repositoryRoot = resolve(process.cwd());
const permanentDevDb = resolve(repositoryRoot, "prisma/dev.db");
const temporaryDirectories: string[] = [];

try {
  const validDirectory = disposableDirectory();
  const validDatabase = resolve(validDirectory, "dev.db");
  writeFileSync(validDatabase, "");

  assert.throws(
    () =>
      assertDisposableTestDatabase({
        env: { NEDA_DISPOSABLE_TEST_DB: "1" },
        repositoryRoot,
      }),
    /DATABASE_URL is required/
  );

  assert.throws(
    () =>
      assertDisposableTestDatabase({
        env: {
          DATABASE_URL: `file:${permanentDevDb}`,
          NEDA_DISPOSABLE_TEST_DB: "1",
        },
        repositoryRoot,
      }),
    /repository database paths are forbidden/
  );

  assert.throws(
    () =>
      assertDisposableTestDatabase({
        env: {
          DATABASE_URL: "file:./prisma/dev.db",
          NEDA_DISPOSABLE_TEST_DB: "1",
        },
        repositoryRoot,
      }),
    /relative SQLite paths are forbidden/
  );

  const symlinkDirectory = disposableDirectory();
  const symlinkDatabase = resolve(symlinkDirectory, "dev.db");
  symlinkSync(permanentDevDb, symlinkDatabase);
  assert.throws(
    () =>
      assertDisposableTestDatabase({
        env: {
          DATABASE_URL: `file:${symlinkDatabase}`,
          NEDA_DISPOSABLE_TEST_DB: "1",
        },
        repositoryRoot,
      }),
    /database symlinks are forbidden/
  );

  assert.throws(
    () =>
      assertDisposableTestDatabase({
        env: { DATABASE_URL: `file:${validDatabase}` },
        repositoryRoot,
      }),
    /NEDA_DISPOSABLE_TEST_DB=1 is required/
  );

  const accepted = assertDisposableTestDatabase({
    env: {
      DATABASE_URL: `file:${validDatabase}`,
      NEDA_DISPOSABLE_TEST_DB: "1",
    },
    repositoryRoot,
  });
  assert.equal(accepted.databasePath, validDatabase);
  assert.equal(accepted.databaseUrl, `file:${validDatabase}`);

  console.log(
    `NEDA_DISPOSABLE_DB_GUARD_MATRIX=${JSON.stringify([
      { case: "missing_database_url", result: "REJECTED" },
      { case: "exact_repository_dev_db", result: "REJECTED" },
      { case: "relative_repository_dev_db", result: "REJECTED" },
      { case: "symlink_to_repository_dev_db", result: "REJECTED" },
      { case: "missing_disposable_marker", result: "REJECTED" },
      {
        case: "unique_private_tmp_dev_db_with_marker",
        result: "ACCEPTED",
      },
    ])}`
  );
  console.log("disposable-test-db-guard tests passed");
} finally {
  for (const directory of temporaryDirectories) {
    rmSync(directory, { recursive: true, force: true });
  }
}

function disposableDirectory() {
  const directory = mkdtempSync(
    "/private/tmp/neda-disposable-db-test-"
  );
  temporaryDirectories.push(directory);
  return directory;
}
