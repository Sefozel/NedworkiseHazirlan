import assert from "node:assert/strict";
import { createAiDebugWriteCoordinator } from "../lib/ai-debug-write-coordinator";

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });
  return { promise, resolve, reject };
}

async function main() {
  const unexpectedErrors: unknown[] = [];
  const captureUnexpectedError = (error: unknown) => unexpectedErrors.push(error);
  const serial = createAiDebugWriteCoordinator();
  const firstRelease = deferred();
  const firstStarted = deferred();
  const order: string[] = [];

  serial.enqueueWrite(async () => {
    order.push("write-1-start");
    firstStarted.resolve();
    await firstRelease.promise;
    order.push("write-1-end");
  }, captureUnexpectedError);
  serial.enqueueWrite(async () => {
    order.push("write-2");
  }, captureUnexpectedError);

  await firstStarted.promise;
  assert.deepEqual(order, ["write-1-start"]);
  firstRelease.resolve();
  await serial.drain();
  assert.deepEqual(order, ["write-1-start", "write-1-end", "write-2"]);

  const barrierCoordinator = createAiDebugWriteCoordinator();
  const pendingWriteRelease = deferred();
  const pendingWriteStarted = deferred();
  const transactionRelease = deferred();
  const transactionStarted = deferred();
  let transactionActive = false;
  let duringTransactionWriteStarted = false;

  barrierCoordinator.enqueueWrite(async () => {
    pendingWriteStarted.resolve();
    await pendingWriteRelease.promise;
  }, captureUnexpectedError);
  await pendingWriteStarted.promise;

  const transaction = barrierCoordinator.runExclusive(async () => {
    transactionActive = true;
    transactionStarted.resolve();
    await transactionRelease.promise;
    transactionActive = false;
    return "committed";
  });
  assert.equal(transactionActive, false);

  pendingWriteRelease.resolve();
  await transactionStarted.promise;
  assert.equal(transactionActive, true);

  barrierCoordinator.enqueueWrite(async () => {
    duringTransactionWriteStarted = true;
    assert.equal(transactionActive, false);
  }, captureUnexpectedError);
  assert.equal(duringTransactionWriteStarted, false);

  transactionRelease.resolve();
  assert.equal(await transaction, "committed");
  await barrierCoordinator.drain();
  assert.equal(duringTransactionWriteStarted, true);

  const recoveryCoordinator = createAiDebugWriteCoordinator();
  const handledErrors: string[] = [];
  let recoveredWriteRan = false;
  recoveryCoordinator.enqueueWrite(
    async () => {
      throw new Error("simulated debug write failure");
    },
    (error) => {
      handledErrors.push(error instanceof Error ? error.message : String(error));
    }
  );
  recoveryCoordinator.enqueueWrite(async () => {
    recoveredWriteRan = true;
  }, captureUnexpectedError);
  await recoveryCoordinator.drain();
  assert.deepEqual(handledErrors, ["simulated debug write failure"]);
  assert.equal(recoveredWriteRan, true);

  const rollbackCoordinator = createAiDebugWriteCoordinator();
  let writeAfterRollbackRan = false;
  const rollback = rollbackCoordinator.runExclusive(async () => {
    throw new Error("simulated transaction rollback");
  });
  rollbackCoordinator.enqueueWrite(async () => {
    writeAfterRollbackRan = true;
  }, captureUnexpectedError);
  await assert.rejects(rollback, /simulated transaction rollback/);
  await rollbackCoordinator.drain();
  assert.equal(writeAfterRollbackRan, true);
  assert.deepEqual(unexpectedErrors, []);

  console.log("ai-debug-write-coordinator tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
