export const SCENARIO_PACKAGE_GENERATION_RETRY_AFTER_SECONDS = 5;

export function scenarioPackageGenerationInProgressHttpResult() {
  return {
    body: {
      ok: false,
      error: "SCENARIO_PACKAGE_GENERATION_IN_PROGRESS",
      code: "SCENARIO_PACKAGE_GENERATION_IN_PROGRESS",
      phase: "generation",
      retryMode: "wait_for_existing_generation",
      retryable: true,
    } as const,
    status: 409,
    headers: {
      "Retry-After": String(
        SCENARIO_PACKAGE_GENERATION_RETRY_AFTER_SECONDS
      ),
    },
  } as const;
}
