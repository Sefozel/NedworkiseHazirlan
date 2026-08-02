type AsyncOperation<T> = () => Promise<T>;

export type AiDebugWriteCoordinator = {
  enqueueWrite(
    operation: AsyncOperation<void>,
    onError: (error: unknown) => void
  ): void;
  runExclusive<T>(operation: AsyncOperation<T>): Promise<T>;
  drain(): Promise<void>;
};

export function createAiDebugWriteCoordinator(): AiDebugWriteCoordinator {
  let tail: Promise<void> = Promise.resolve();

  return {
    enqueueWrite(operation, onError) {
      tail = tail.then(async () => {
        try {
          await operation();
        } catch (error) {
          try {
            onError(error);
          } catch (handlerError) {
            console.warn("[AI_DEBUG_WRITE_ERROR_HANDLER_FAILED]", handlerError);
          }
        }
      });
    },

    runExclusive<T>(operation: AsyncOperation<T>) {
      return new Promise<T>((resolve, reject) => {
        tail = tail.then(async () => {
          try {
            resolve(await operation());
          } catch (error) {
            reject(error);
          }
        });
      });
    },

    drain() {
      return tail;
    },
  };
}

const globalForCoordinator = globalThis as typeof globalThis & {
  __nedaAiDebugWriteCoordinator?: AiDebugWriteCoordinator;
};

export const aiDebugWriteCoordinator =
  globalForCoordinator.__nedaAiDebugWriteCoordinator ??
  createAiDebugWriteCoordinator();

globalForCoordinator.__nedaAiDebugWriteCoordinator = aiDebugWriteCoordinator;

/**
 * Process-local barrier shared only by AiDebugEvent writes and the package
 * selection transaction. Cross-process coordination is intentionally out of
 * scope; the database constraints remain the cross-process integrity guard.
 */
export function runWithAiDebugWriteBarrier<T>(operation: AsyncOperation<T>) {
  return aiDebugWriteCoordinator.runExclusive(operation);
}
