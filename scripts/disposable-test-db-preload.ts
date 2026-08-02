import { assertDisposableTestDatabase } from "./disposable-test-db-guard";

const guard = assertDisposableTestDatabase();

console.log(
  "[NEDA_DISPOSABLE_DB_GUARD]",
  JSON.stringify({
    accepted: true,
    databasePath: guard.databasePath,
  })
);
