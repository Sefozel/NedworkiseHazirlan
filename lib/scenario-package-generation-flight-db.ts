import { randomUUID } from "node:crypto";
import type {
  PrismaClient,
  ScenarioPackageGenerationFlight,
  ScenarioPackageStaging,
} from "@prisma/client";
import {
  GenerationContractIdentityError,
  type GenerationContractSnapshot,
  type GenerationExecutionIdentity,
} from "@/lib/generation-contract-snapshot";
import {
  SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
  ScenarioPackageStagingError,
  parseScenarioPackagePreparedOutput,
  type ScenarioPackageGenerationFlightIdentity,
  type ScenarioPackagePreparedOutput,
  type ScenarioPackageStagingIdentity,
} from "@/lib/scenario-package-staging";

export const SCENARIO_PACKAGE_GENERATION_FLIGHT_STATUSES = [
  "RUNNING",
  "STAGED",
  "COMPLETED",
  "FAILED",
] as const;

export type ScenarioPackageGenerationFlightStatus =
  (typeof SCENARIO_PACKAGE_GENERATION_FLIGHT_STATUSES)[number];

export const SCENARIO_PACKAGE_GENERATION_FLIGHT_TIMING = {
  leaseDurationMs: 30_000,
  heartbeatIntervalMs: 10_000,
  followerWaitTimeoutMs: 20_000,
  pollIntervalMs: 250,
} as const;

export type ScenarioPackageGenerationFlightTiming = {
  leaseDurationMs: number;
  heartbeatIntervalMs: number;
  followerWaitTimeoutMs: number;
  pollIntervalMs: number;
};

export type ScenarioPackageGenerationFlightClaimResult =
  | {
      role: "leader";
      flight: ScenarioPackageGenerationFlight;
      ownerToken: string;
      leaseTakeover: boolean;
    }
  | {
      role: "follower";
      flight: ScenarioPackageGenerationFlight;
    }
  | {
      role: "staged";
      flight: ScenarioPackageGenerationFlight;
      stagingId: string;
    }
  | {
      role: "completed";
      flight: ScenarioPackageGenerationFlight;
      scenarioPackageId: string;
    };

export type GenerationFlightClock = {
  now(): Date;
};

export type GenerationFlightDelay = (
  durationMs: number,
  signal?: AbortSignal
) => Promise<void>;

type GenerationContractFlightContext = Readonly<{
  snapshot: GenerationContractSnapshot;
  executionIdentity: GenerationExecutionIdentity;
  workPackAttemptId: string;
}>;

const systemClock: GenerationFlightClock = {
  now: () => new Date(),
};

export class ScenarioPackageGenerationInProgressError extends Error {
  readonly code = "SCENARIO_PACKAGE_GENERATION_IN_PROGRESS" as const;
  readonly phase = "generation" as const;
  readonly retryMode = "wait_for_existing_generation" as const;
  readonly retryable = true as const;
  readonly waitDurationMs: number;

  constructor(waitDurationMs: number) {
    super("Scenario package generation is already in progress.");
    this.name = "ScenarioPackageGenerationInProgressError";
    this.waitDurationMs = waitDurationMs;
  }
}

export class ScenarioPackageGenerationOwnershipLostError extends Error {
  readonly code = "SCENARIO_PACKAGE_GENERATION_OWNERSHIP_LOST" as const;
  readonly phase = "generation" as const;
  readonly flightId: string;
  readonly flightKey: string;

  constructor({ flightId, flightKey }: { flightId: string; flightKey: string }) {
    super("Scenario package generation ownership was lost before durable staging.");
    this.name = "ScenarioPackageGenerationOwnershipLostError";
    this.flightId = flightId;
    this.flightKey = flightKey;
  }
}

export class ScenarioPackageGenerationWaitAbortedError extends Error {
  readonly code = "SCENARIO_PACKAGE_GENERATION_WAIT_ABORTED" as const;
  readonly phase = "generation" as const;

  constructor() {
    super("Waiting for scenario package generation was aborted.");
    this.name = "ScenarioPackageGenerationWaitAbortedError";
  }
}

export function isScenarioPackageGenerationInProgressError(
  error: unknown
): error is ScenarioPackageGenerationInProgressError {
  return error instanceof ScenarioPackageGenerationInProgressError;
}

export function isScenarioPackageGenerationOwnershipLostError(
  error: unknown
): error is ScenarioPackageGenerationOwnershipLostError {
  return error instanceof ScenarioPackageGenerationOwnershipLostError;
}

export async function findScenarioPackageGenerationFlight(
  client: PrismaClient,
  flightKey: string
) {
  return client.scenarioPackageGenerationFlight.findUnique({
    where: { flightKey },
  });
}

export async function claimScenarioPackageGenerationFlight({
  client,
  identity,
  jobAnalysisId,
  scenarioSuggestionId,
  generationContractContext,
  explicitRequest,
  clock = systemClock,
  leaseDurationMs = SCENARIO_PACKAGE_GENERATION_FLIGHT_TIMING.leaseDurationMs,
}: {
  client: PrismaClient;
  identity: ScenarioPackageGenerationFlightIdentity;
  jobAnalysisId: string;
  scenarioSuggestionId: string;
  generationContractContext?: GenerationContractFlightContext;
  explicitRequest: boolean;
  clock?: GenerationFlightClock;
  leaseDurationMs?: number;
}): Promise<ScenarioPackageGenerationFlightClaimResult> {
  if (!generationContractContext) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "Post-cutover generation flights require complete snapshot-bound lineage.",
      source: "claimScenarioPackageGenerationFlight",
    });
  }
  const now = clock.now();
  const ownerToken = randomUUID();
  try {
    const flight = await client.scenarioPackageGenerationFlight.create({
      data: {
        flightKey: identity.flightKey,
        stagingKey: identity.stagingKey,
        jobAnalysisId,
        scenarioSuggestionId,
        generationLineageMode: "SNAPSHOT_BOUND",
        generationContractVersion:
          generationContractContext?.snapshot.contractIdentity.version,
        generationContractSemanticHash:
          generationContractContext?.snapshot.contractIdentity.semanticHash,
        generationContractSnapshotHash:
          generationContractContext?.snapshot.contractIdentity.snapshotHash,
        generationExecutionIdentityHash:
          generationContractContext?.executionIdentity.hash,
        workPackAttemptId:
          generationContractContext?.workPackAttemptId,
        status: "RUNNING",
        ownerToken,
        attemptNumber: 1,
        leaseExpiresAt: addMilliseconds(now, leaseDurationMs),
        heartbeatAt: now,
        startedAt: now,
      },
    });
    return { role: "leader", flight, ownerToken, leaseTakeover: false };
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
  }

  const existing = await findScenarioPackageGenerationFlight(
    client,
    identity.flightKey
  );
  if (!existing) {
    throw new Error("Generation flight unique conflict could not be reconciled.");
  }
  assertGenerationContractFlightLineage(
    existing,
    generationContractContext
  );
  return claimExistingScenarioPackageGenerationFlight({
    client,
    flight: existing,
    identity,
    explicitRequest,
    clock,
    leaseDurationMs,
    ownerToken,
    generationContractContext,
    remainingReconciliations: 4,
  });
}

function assertGenerationContractFlightLineage(
  flight: ScenarioPackageGenerationFlight,
  context: GenerationContractFlightContext | undefined
) {
  if (!context || flight.generationLineageMode !== "SNAPSHOT_BOUND") {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_LINEAGE_MODE_INVALID",
      message:
        "Generation flight does not have valid snapshot-bound lineage.",
      source: "claimScenarioPackageGenerationFlight",
    });
  }
  const snapshotMismatched =
    flight.generationContractVersion !==
      context.snapshot.contractIdentity.version ||
    flight.generationContractSemanticHash !==
      context.snapshot.contractIdentity.semanticHash ||
    flight.generationContractSnapshotHash !==
      context.snapshot.contractIdentity.snapshotHash;
  if (snapshotMismatched) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_CONTRACT_SNAPSHOT_HASH_MISMATCH",
      message:
        "Generation flight contract lineage does not match its snapshot key.",
      source: "claimScenarioPackageGenerationFlight",
    });
  }
  if (
    flight.generationExecutionIdentityHash !==
    context.executionIdentity.hash
  ) {
    throw new GenerationContractIdentityError({
      code: "GENERATION_EXECUTION_IDENTITY_MISMATCH",
      message:
        "Generation flight execution lineage does not match its execution key.",
      source: "claimScenarioPackageGenerationFlight",
    });
  }
}

async function claimExistingScenarioPackageGenerationFlight({
  client,
  flight,
  identity,
  explicitRequest,
  clock,
  leaseDurationMs,
  ownerToken,
  generationContractContext,
  remainingReconciliations,
}: {
  client: PrismaClient;
  flight: ScenarioPackageGenerationFlight;
  identity: ScenarioPackageGenerationFlightIdentity;
  explicitRequest: boolean;
  clock: GenerationFlightClock;
  leaseDurationMs: number;
  ownerToken: string;
  generationContractContext?: GenerationContractFlightContext;
  remainingReconciliations: number;
}): Promise<ScenarioPackageGenerationFlightClaimResult> {
  if (flight.stagingKey !== identity.stagingKey) {
    throw new Error("Generation flight staging identity does not match its key.");
  }
  if (flight.status === "COMPLETED" && flight.scenarioPackageId) {
    return {
      role: "completed",
      flight,
      scenarioPackageId: flight.scenarioPackageId,
    };
  }
  if (flight.status === "STAGED" && flight.stagingId) {
    return { role: "staged", flight, stagingId: flight.stagingId };
  }

  const now = clock.now();
  const canTakeOverRunning =
    flight.status === "RUNNING" &&
    flight.ownerToken !== null &&
    flight.leaseExpiresAt !== null &&
    flight.leaseExpiresAt.getTime() <= now.getTime();
  const canReclaimFailed = flight.status === "FAILED" && explicitRequest;
  if (!canTakeOverRunning && !canReclaimFailed) {
    return { role: "follower", flight };
  }

  const where = canTakeOverRunning
    ? {
        id: flight.id,
        status: "RUNNING",
        ownerToken: flight.ownerToken,
        leaseExpiresAt: {
          equals: flight.leaseExpiresAt,
          lte: now,
        },
      }
    : {
        id: flight.id,
        status: "FAILED",
        attemptNumber: flight.attemptNumber,
      };
  const claimed = await client.scenarioPackageGenerationFlight.updateMany({
    where,
    data: {
      status: "RUNNING",
      ownerToken,
      attemptNumber: { increment: 1 },
      leaseExpiresAt: addMilliseconds(now, leaseDurationMs),
      heartbeatAt: now,
      startedAt: now,
      stagingId: null,
      scenarioPackageId: null,
      originGenerationEventId: null,
      completedAt: null,
      failedAt: null,
      lastErrorCode: null,
      lastErrorPhase: null,
      lastErrorMessage: null,
      workPackAttemptId:
        generationContractContext?.workPackAttemptId,
    },
  });
  if (claimed.count === 1) {
    const updated = await client.scenarioPackageGenerationFlight.findUnique({
      where: { id: flight.id },
    });
    if (!updated) {
      throw new Error("Claimed generation flight could not be loaded.");
    }
    if (
      generationContractContext &&
      updated.workPackAttemptId !==
        generationContractContext.workPackAttemptId
    ) {
      throw new GenerationContractIdentityError({
        code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
        message:
          "Generation flight takeover did not bind the new outer Work-pack attempt.",
        source: "claimExistingScenarioPackageGenerationFlight",
      });
    }
    return {
      role: "leader",
      flight: updated,
      ownerToken,
      leaseTakeover: canTakeOverRunning,
    };
  }

  const refreshed = await findScenarioPackageGenerationFlight(
    client,
    identity.flightKey
  );
  if (!refreshed) {
    throw new Error("Generation flight disappeared during conditional claim.");
  }
  if (remainingReconciliations <= 0) {
    return { role: "follower", flight: refreshed };
  }
  return claimExistingScenarioPackageGenerationFlight({
    client,
    flight: refreshed,
    identity,
    explicitRequest,
    clock,
    leaseDurationMs,
    ownerToken,
    generationContractContext,
    remainingReconciliations: remainingReconciliations - 1,
  });
}

export async function heartbeatScenarioPackageGenerationFlight({
  client,
  flightId,
  ownerToken,
  clock = systemClock,
  leaseDurationMs = SCENARIO_PACKAGE_GENERATION_FLIGHT_TIMING.leaseDurationMs,
}: {
  client: PrismaClient;
  flightId: string;
  ownerToken: string;
  clock?: GenerationFlightClock;
  leaseDurationMs?: number;
}) {
  const now = clock.now();
  return client.scenarioPackageGenerationFlight.updateMany({
    where: {
      id: flightId,
      ownerToken,
      status: "RUNNING",
      leaseExpiresAt: { gt: now },
    },
    data: {
      heartbeatAt: now,
      leaseExpiresAt: addMilliseconds(now, leaseDurationMs),
    },
  });
}

export type GenerationFlightHeartbeat = {
  readonly ownershipLost: boolean;
  stopAndDrain(): Promise<void>;
};

export function startScenarioPackageGenerationFlightHeartbeat({
  heartbeat,
  intervalMs = SCENARIO_PACKAGE_GENERATION_FLIGHT_TIMING.heartbeatIntervalMs,
  leaseDurationMs = SCENARIO_PACKAGE_GENERATION_FLIGHT_TIMING.leaseDurationMs,
  delay = abortableDelay,
  onError = () => undefined,
  onOwnershipLost = () => undefined,
}: {
  heartbeat: () => Promise<{ count: number }>;
  intervalMs?: number;
  leaseDurationMs?: number;
  delay?: GenerationFlightDelay;
  onError?: (error: unknown) => void;
  onOwnershipLost?: () => void;
}): GenerationFlightHeartbeat {
  if (intervalMs <= 0 || intervalMs >= leaseDurationMs) {
    throw new Error("Generation flight heartbeat interval must be below its lease.");
  }
  let stopping = false;
  let ownershipLost = false;
  const delayAbortController = new AbortController();
  let resolveStop!: () => void;
  const stopRequested = new Promise<"stop">((resolve) => {
    resolveStop = () => resolve("stop");
  });
  const task = (async () => {
    while (!stopping && !ownershipLost) {
      const waitResult = await Promise.race([
        delay(intervalMs, delayAbortController.signal).then(
          () => "tick" as const,
          (error) => {
            if (!stopping && !isAbortError(error)) {
              onErrorSafely(onError, error);
            }
            return "delay_error" as const;
          }
        ),
        stopRequested,
      ]);
      if (waitResult === "stop" || stopping) break;
      if (waitResult === "delay_error") continue;
      try {
        const updated = await heartbeat();
        if (updated.count === 0) {
          ownershipLost = true;
          onErrorSafely(onOwnershipLost);
        }
      } catch (error) {
        onErrorSafely(onError, error);
      }
    }
  })().catch((error) => {
    onErrorSafely(onError, error);
  });

  return {
    get ownershipLost() {
      return ownershipLost;
    },
    async stopAndDrain() {
      if (!stopping) {
        stopping = true;
        delayAbortController.abort();
        resolveStop();
      }
      await task;
    },
  };
}

export async function handoffScenarioPackageGenerationFlightToStaging({
  client,
  flightId,
  flightKey,
  ownerToken,
  identity,
  prepared,
  clock = systemClock,
}: {
  client: PrismaClient;
  flightId: string;
  flightKey: string;
  ownerToken: string;
  identity: ScenarioPackageStagingIdentity;
  prepared: ScenarioPackagePreparedOutput;
  clock?: GenerationFlightClock;
}): Promise<{
  flight: ScenarioPackageGenerationFlight;
  staging: ScenarioPackageStaging;
  prepared: ScenarioPackagePreparedOutput;
  created: boolean;
}> {
  try {
    return await runScenarioPackageGenerationHandoffTransaction({
      client,
      flightId,
      flightKey,
      ownerToken,
      identity,
      prepared,
      clock,
      existingOnly: false,
    });
  } catch (error) {
    if (isScenarioPackageGenerationOwnershipLostError(error)) throw error;
    const canonical = await client.scenarioPackageStaging.findUnique({
      where: { stagingKey: identity.stagingKey },
      select: { id: true },
    });
    if (!canonical) throw error;
    return runScenarioPackageGenerationHandoffTransaction({
      client,
      flightId,
      flightKey,
      ownerToken,
      identity,
      prepared,
      clock,
      existingOnly: true,
    });
  }
}

async function runScenarioPackageGenerationHandoffTransaction({
  client,
  flightId,
  flightKey,
  ownerToken,
  identity,
  prepared,
  clock,
  existingOnly,
}: {
  client: PrismaClient;
  flightId: string;
  flightKey: string;
  ownerToken: string;
  identity: ScenarioPackageStagingIdentity;
  prepared: ScenarioPackagePreparedOutput;
  clock: GenerationFlightClock;
  existingOnly: boolean;
}) {
  return client.$transaction(async (tx) => {
    const now = clock.now();
    const ownershipVerified =
      await tx.scenarioPackageGenerationFlight.updateMany({
        where: {
          id: flightId,
          flightKey,
          ownerToken,
          status: "RUNNING",
          leaseExpiresAt: { gt: now },
          generationContractVersion:
            prepared.generationContract?.snapshot.contractIdentity
              .version ?? null,
          generationContractSemanticHash:
            prepared.generationContract?.snapshot.contractIdentity
              .semanticHash ?? null,
          generationContractSnapshotHash:
            prepared.generationContract?.snapshot.contractIdentity
              .snapshotHash ?? null,
          generationExecutionIdentityHash:
            prepared.generationContract?.executionIdentity.hash ?? null,
          workPackAttemptId:
            prepared.generationContract?.workPackAttemptId ?? null,
        },
        data: { heartbeatAt: now },
      });
    if (ownershipVerified.count !== 1) {
      throw new ScenarioPackageGenerationOwnershipLostError({
        flightId,
        flightKey,
      });
    }
    let staging = await tx.scenarioPackageStaging.findUnique({
      where: { stagingKey: identity.stagingKey },
    });
    let created = false;
    if (!staging && !existingOnly) {
      staging = await tx.scenarioPackageStaging.create({
        data: scenarioPackageStagingCreateData({ identity, prepared, now }),
      });
      created = true;
    }
    if (!staging) {
      throw new ScenarioPackageStagingError({
        code: "SCENARIO_PACKAGE_STAGING_FAILED",
        message: "Canonical scenario package staging was not available after conflict.",
        stagingKey: identity.stagingKey,
        packHash: prepared.publicPack.packHash,
      });
    }
    const canonical = parseScenarioPackagePreparedOutput({
      row: staging,
      expectedIdentity: identity,
    });
    if (!canonical.ok || staging.status !== "VALIDATED") {
      throw new ScenarioPackageStagingError({
        code: "SCENARIO_PACKAGE_STAGING_CONFLICT",
        message: "Existing canonical staging is not a reusable matching output.",
        stagingId: staging.id,
        stagingKey: staging.stagingKey,
        packHash: staging.packHash,
        reasons: canonical.ok
          ? [`Canonical staging is in status ${staging.status}.`]
          : canonical.reasons,
      });
    }
    const transitioned = await tx.scenarioPackageGenerationFlight.updateMany({
      where: {
        id: flightId,
        flightKey,
        ownerToken,
        status: "RUNNING",
        leaseExpiresAt: { gt: now },
        generationContractVersion:
          canonical.prepared.generationContract?.snapshot.contractIdentity
            .version ?? null,
        generationContractSemanticHash:
          canonical.prepared.generationContract?.snapshot.contractIdentity
            .semanticHash ?? null,
        generationContractSnapshotHash:
          canonical.prepared.generationContract?.snapshot.contractIdentity
            .snapshotHash ?? null,
        generationExecutionIdentityHash:
          canonical.prepared.generationContract?.executionIdentity.hash ?? null,
        workPackAttemptId:
          canonical.prepared.generationContract?.workPackAttemptId ?? null,
      },
      data: {
        status: "STAGED",
        ownerToken: null,
        leaseExpiresAt: null,
        stagingId: staging.id,
        originGenerationEventId:
          canonical.prepared.originGenerationEventId ?? null,
        failedAt: null,
      },
    });
    if (transitioned.count !== 1) {
      throw new ScenarioPackageGenerationOwnershipLostError({
        flightId,
        flightKey,
      });
    }
    const flight = await tx.scenarioPackageGenerationFlight.findUnique({
      where: { id: flightId },
    });
    if (!flight) {
      throw new Error("Staged generation flight could not be loaded.");
    }
    return {
      flight,
      staging,
      prepared: canonical.prepared,
      created,
    };
  });
}

export async function failScenarioPackageGenerationFlight({
  client,
  flightId,
  ownerToken,
  code,
  phase,
  safeMessage,
  clock = systemClock,
}: {
  client: PrismaClient;
  flightId: string;
  ownerToken: string;
  code: string;
  phase: string;
  safeMessage: string;
  clock?: GenerationFlightClock;
}) {
  const now = clock.now();
  return client.scenarioPackageGenerationFlight.updateMany({
    where: {
      id: flightId,
      ownerToken,
      status: "RUNNING",
      leaseExpiresAt: { gt: now },
    },
    data: {
      status: "FAILED",
      ownerToken: null,
      leaseExpiresAt: null,
      failedAt: now,
      lastErrorCode: safeText(code, 120),
      lastErrorPhase: safeText(phase, 80),
      lastErrorMessage: safeText(safeMessage, 500),
    },
  });
}

export type ScenarioPackageGenerationFlightWaitResult =
  | { kind: "completed"; scenarioPackageId: string }
  | { kind: "staged"; stagingId: string }
  | {
      kind: "leader";
      flight: ScenarioPackageGenerationFlight;
      ownerToken: string;
      leaseTakeover: boolean;
    }
  | {
      kind: "failed";
      attemptNumber: number;
      workPackAttemptId: string | null;
      code: string | null;
      phase: string | null;
      safeMessage: string | null;
    };

export async function waitForScenarioPackageGenerationFlight({
  client,
  identity,
  jobAnalysisId,
  scenarioSuggestionId,
  generationContractContext,
  findMatchingScenarioPackageId,
  findMatchingReusableStagingId,
  signal,
  clock = systemClock,
  delay = abortableDelay,
  timing = SCENARIO_PACKAGE_GENERATION_FLIGHT_TIMING,
  allowTakeover = true,
  coordinateWrite = (operation) => operation(),
}: {
  client: PrismaClient;
  identity: ScenarioPackageGenerationFlightIdentity;
  jobAnalysisId: string;
  scenarioSuggestionId: string;
  generationContractContext?: GenerationContractFlightContext;
  findMatchingScenarioPackageId: () => Promise<string | null>;
  findMatchingReusableStagingId: () => Promise<string | null>;
  signal?: AbortSignal;
  clock?: GenerationFlightClock;
  delay?: GenerationFlightDelay;
  timing?: ScenarioPackageGenerationFlightTiming;
  allowTakeover?: boolean;
  coordinateWrite?: <T>(operation: () => Promise<T>) => Promise<T>;
}): Promise<ScenarioPackageGenerationFlightWaitResult> {
  if (!generationContractContext) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "Waiting on a generation flight requires snapshot-bound lineage.",
      source: "waitForScenarioPackageGenerationFlight",
    });
  }
  assertScenarioPackageGenerationFlightTiming(timing);
  const startedAt = clock.now().getTime();
  while (true) {
    const scenarioPackageId = await findMatchingScenarioPackageId();
    if (scenarioPackageId) return { kind: "completed", scenarioPackageId };

    const stagingId = await findMatchingReusableStagingId();
    if (stagingId) return { kind: "staged", stagingId };

    const flight = await findScenarioPackageGenerationFlight(
      client,
      identity.flightKey
    );
    if (flight?.status === "COMPLETED" && flight.scenarioPackageId) {
      return { kind: "completed", scenarioPackageId: flight.scenarioPackageId };
    }
    if (flight?.status === "STAGED" && flight.stagingId) {
      return { kind: "staged", stagingId: flight.stagingId };
    }
    if (flight?.status === "FAILED") {
      return {
        kind: "failed",
        attemptNumber: flight.attemptNumber,
        workPackAttemptId: flight.workPackAttemptId,
        code: flight.lastErrorCode,
        phase: flight.lastErrorPhase,
        safeMessage: flight.lastErrorMessage,
      };
    }

    const now = clock.now();
    if (
      allowTakeover &&
      flight?.status === "RUNNING" &&
      flight.leaseExpiresAt &&
      flight.leaseExpiresAt.getTime() <= now.getTime()
    ) {
      const claim = await coordinateWrite(() =>
        claimScenarioPackageGenerationFlight({
          client,
          identity,
          jobAnalysisId,
          scenarioSuggestionId,
          generationContractContext,
          explicitRequest: false,
          clock,
          leaseDurationMs: timing.leaseDurationMs,
        })
      );
      if (claim.role === "leader") {
        return {
          kind: "leader",
          flight: claim.flight,
          ownerToken: claim.ownerToken,
          leaseTakeover: claim.leaseTakeover,
        };
      }
      if (claim.role === "completed") {
        return { kind: "completed", scenarioPackageId: claim.scenarioPackageId };
      }
      if (claim.role === "staged") {
        return { kind: "staged", stagingId: claim.stagingId };
      }
    }

    if (signal?.aborted) {
      throw new ScenarioPackageGenerationWaitAbortedError();
    }
    const waitDurationMs = now.getTime() - startedAt;
    if (waitDurationMs >= timing.followerWaitTimeoutMs) {
      throw new ScenarioPackageGenerationInProgressError(waitDurationMs);
    }
    const remainingMs = timing.followerWaitTimeoutMs - waitDurationMs;
    try {
      await delay(Math.min(timing.pollIntervalMs, remainingMs), signal);
    } catch (error) {
      if (signal?.aborted || isAbortError(error)) {
        throw new ScenarioPackageGenerationWaitAbortedError();
      }
      throw error;
    }
  }
}

export function assertScenarioPackageGenerationFlightTiming(
  timing: ScenarioPackageGenerationFlightTiming
) {
  if (
    timing.leaseDurationMs <= 0 ||
    timing.heartbeatIntervalMs <= 0 ||
    timing.heartbeatIntervalMs >= timing.leaseDurationMs ||
    timing.followerWaitTimeoutMs <= 0 ||
    timing.pollIntervalMs <= 0 ||
    timing.pollIntervalMs > timing.followerWaitTimeoutMs
  ) {
    throw new Error("Scenario package generation flight timing is invalid.");
  }
}

function scenarioPackageStagingCreateData({
  identity,
  prepared,
  now,
}: {
  identity: ScenarioPackageStagingIdentity;
  prepared: ScenarioPackagePreparedOutput;
  now: Date;
}) {
  if (!prepared.generationContract) {
    throw new GenerationContractIdentityError({
      code: "NEW_GENERATION_SNAPSHOT_BINDING_REQUIRED",
      message:
        "Generation flight handoff requires a snapshot-bound prepared payload.",
      source: "scenarioPackageStagingCreateData",
    });
  }
  return {
    stagingKey: identity.stagingKey,
    stagingPayloadVersion: SCENARIO_PACKAGE_STAGING_PAYLOAD_VERSION,
    jobAnalysisId: identity.jobAnalysisId,
    scenarioSuggestionId: identity.selectedScenarioId,
    generationLineageMode: "SNAPSHOT_BOUND",
    selectedScenarioGenerationKey: identity.selectedScenarioGenerationKey,
    selectedScenarioInputHash: identity.selectedScenarioInputHash,
    approvedJobContextHash: identity.approvedJobContextHash,
    approvedEvaluationPlanHash: identity.approvedEvaluationPlanHash,
    promptVersion: identity.promptVersion,
    schemaVersion: identity.schemaVersion,
    compilerVersion: identity.compilerVersion,
    generationContractVersion:
      prepared.generationContract?.snapshot.contractIdentity.version,
    generationContractSemanticHash:
      prepared.generationContract?.snapshot.contractIdentity.semanticHash,
    generationContractSnapshotHash:
      prepared.generationContract?.snapshot.contractIdentity.snapshotHash,
    generationExecutionIdentityHash:
      prepared.generationContract?.executionIdentity.hash,
    workPackAttemptId:
      prepared.generationContract?.workPackAttemptId,
    status: "VALIDATED",
    caseId: prepared.publicPack.caseId,
    caseHash: prepared.publicPack.caseHash,
    packHash: prepared.publicPack.packHash,
    source: prepared.generationMetadata.source,
    cacheStatus: prepared.generationMetadata.cacheStatus,
    preparedPackageJson: JSON.stringify(prepared),
    originGenerationEventId: prepared.originGenerationEventId,
    originDebugEventIdsJson: JSON.stringify(prepared.originDebugEventIds),
    validatedAt: now,
  };
}

function addMilliseconds(value: Date, durationMs: number) {
  return new Date(value.getTime() + Math.max(1, durationMs));
}

function safeText(value: string, maxLength: number) {
  return value.replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLength);
}

function isUniqueConstraintError(error: unknown) {
  return (
    error !== null &&
    error !== undefined &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function isAbortError(error: unknown) {
  return (
    error instanceof Error &&
    (error.name === "AbortError" || error.message === "The operation was aborted")
  );
}

function onErrorSafely(callback: (error?: unknown) => void, error?: unknown) {
  try {
    callback(error);
  } catch {
    // Observability callbacks must never break the heartbeat lifecycle.
  }
}

function abortableDelay(durationMs: number, signal?: AbortSignal) {
  if (durationMs <= 0) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const timeout = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, durationMs);
    const onAbort = () => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", onAbort);
      reject(abortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function abortError() {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}
