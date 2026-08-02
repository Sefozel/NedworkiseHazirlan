import {
  existsSync,
  lstatSync,
  realpathSync,
} from "node:fs";
import {
  basename,
  dirname,
  isAbsolute,
  relative,
  resolve,
} from "node:path";

const DISPOSABLE_MARKER = "NEDA_DISPOSABLE_TEST_DB";
const DISPOSABLE_ROOT = "/private/tmp";
const DISPOSABLE_DIRECTORY_PREFIX = "neda-disposable-db-test-";
const DISPOSABLE_DATABASE_NAME = "dev.db";

export type DisposableTestDatabaseGuardResult = {
  databasePath: string;
  databaseUrl: string;
  repositoryRoot: string;
};

export function assertDisposableTestDatabase({
  env = process.env,
  repositoryRoot = process.cwd(),
}: {
  // Partial: fonksiyon yalnız DATABASE_URL ve NEDA_DISPOSABLE_TEST_DB okuyor.
  // NodeJS.ProcessEnv güncel @types/node'da NODE_ENV'i ZORUNLU tutuyor, bu da
  // testlerin küçük env nesneleri geçirmesini engelliyordu (6 tip hatası).
  env?: Partial<NodeJS.ProcessEnv>;
  repositoryRoot?: string;
} = {}): DisposableTestDatabaseGuardResult {
  if (env[DISPOSABLE_MARKER] !== "1") {
    throw new Error(
      `[NEDA_DISPOSABLE_DB_GUARD] ${DISPOSABLE_MARKER}=1 is required.`
    );
  }

  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      "[NEDA_DISPOSABLE_DB_GUARD] DATABASE_URL is required before test imports."
    );
  }
  if (!databaseUrl.startsWith("file:")) {
    throw new Error(
      "[NEDA_DISPOSABLE_DB_GUARD] only an absolute SQLite file: URL is allowed."
    );
  }
  if (databaseUrl.includes("?") || databaseUrl.includes("#")) {
    throw new Error(
      "[NEDA_DISPOSABLE_DB_GUARD] query strings and fragments are not allowed."
    );
  }

  const encodedPath = databaseUrl.slice("file:".length);
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(encodedPath);
  } catch {
    throw new Error(
      "[NEDA_DISPOSABLE_DB_GUARD] DATABASE_URL contains invalid path encoding."
    );
  }
  if (!isAbsolute(decodedPath)) {
    throw new Error(
      "[NEDA_DISPOSABLE_DB_GUARD] relative SQLite paths are forbidden."
    );
  }

  const databasePath = resolve(decodedPath);
  const canonicalRepositoryRoot = realpathSync.native(resolve(repositoryRoot));
  const permanentDevDb = realpathSync.native(
    resolve(canonicalRepositoryRoot, "prisma/dev.db")
  );
  if (
    databasePath === permanentDevDb ||
    isWithin(databasePath, canonicalRepositoryRoot)
  ) {
    throw new Error(
      "[NEDA_DISPOSABLE_DB_GUARD] repository database paths are forbidden."
    );
  }
  if (!isWithin(databasePath, DISPOSABLE_ROOT)) {
    throw new Error(
      `[NEDA_DISPOSABLE_DB_GUARD] database must be inside ${DISPOSABLE_ROOT}.`
    );
  }
  if (basename(databasePath) !== DISPOSABLE_DATABASE_NAME) {
    throw new Error(
      `[NEDA_DISPOSABLE_DB_GUARD] database file must be named ${DISPOSABLE_DATABASE_NAME}.`
    );
  }

  const parentPath = dirname(databasePath);
  const canonicalParentPath = realpathSync.native(parentPath);
  if (
    !isWithin(canonicalParentPath, DISPOSABLE_ROOT) ||
    !basename(canonicalParentPath).startsWith(DISPOSABLE_DIRECTORY_PREFIX)
  ) {
    throw new Error(
      "[NEDA_DISPOSABLE_DB_GUARD] database parent is not a unique NEDA disposable directory."
    );
  }

  const canonicalCandidatePath = resolve(
    canonicalParentPath,
    DISPOSABLE_DATABASE_NAME
  );
  if (!isWithin(canonicalCandidatePath, DISPOSABLE_ROOT)) {
    throw new Error(
      "[NEDA_DISPOSABLE_DB_GUARD] normalized database path escaped /private/tmp."
    );
  }
  if (existsSync(databasePath)) {
    if (lstatSync(databasePath).isSymbolicLink()) {
      throw new Error(
        "[NEDA_DISPOSABLE_DB_GUARD] database symlinks are forbidden."
      );
    }
    const canonicalExistingPath = realpathSync.native(databasePath);
    if (
      canonicalExistingPath !== canonicalCandidatePath ||
      canonicalExistingPath === permanentDevDb ||
      !isWithin(canonicalExistingPath, DISPOSABLE_ROOT)
    ) {
      throw new Error(
        "[NEDA_DISPOSABLE_DB_GUARD] database realpath is not disposable."
      );
    }
  }

  return {
    databasePath: canonicalCandidatePath,
    databaseUrl: `file:${canonicalCandidatePath}`,
    repositoryRoot: canonicalRepositoryRoot,
  };
}

function isWithin(candidate: string, parent: string) {
  const pathFromParent = relative(parent, candidate);
  return (
    pathFromParent !== "" &&
    pathFromParent !== ".." &&
    !pathFromParent.startsWith("../") &&
    !isAbsolute(pathFromParent)
  );
}
