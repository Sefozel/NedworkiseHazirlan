export type DriftRisk = "LOW" | "MEDIUM" | "HIGH" | "INFO" | "UNKNOWN";

type RunStatus = "passed" | "failed";

export type DriftRunLike = {
  runId: string;
  startedAt?: string;
  status?: RunStatus;
  summary?: {
    total?: number;
    passed?: number;
    failed?: number;
  };
  fixtures?: DriftFixtureLike[];
};

export type DriftFixtureLike = {
  id: string;
  status?: "passed" | "failed";
  technicalScenario?: number | null;
  overallFit?: number | null;
  segment?: string | null;
  evidenceConfidence?: string | null;
  failures?: string[];
  debug?: Record<string, any>;
};

export type FixtureScoreSnapshot = {
  overallFit: number | null;
  technicalScenario: number | null;
  segment: string | null;
  evidenceConfidence: string | null;
  englishFitScore: number | null;
  englishContribution: number | null;
  motivationScore: number | null;
  motivationContribution: number | null;
  githubScore: number | null;
  githubContribution: number | null;
  candidateSkillMatchContribution: number | null;
  workStyleScore: number | null;
  caps: string[];
  strongSignalsCount: number;
  weakSignalsCount: number;
};

export type FixtureDrift = {
  fixtureId: string;
  status: "compared" | "new_fixture" | "removed_fixture" | "baseline_unavailable";
  previous: FixtureScoreSnapshot | null;
  current: FixtureScoreSnapshot | null;
  delta: Record<string, number | null>;
  changes: {
    segmentChanged: boolean;
    evidenceConfidenceChanged: boolean;
    addedCaps: string[];
    removedCaps: string[];
    addedStrongSignalsCount: number;
    removedStrongSignalsCount: number;
    addedWeakSignalsCount: number;
    removedWeakSignalsCount: number;
  };
  driftRisk: DriftRisk;
  likelyReason: string;
};

export type ScoreDriftSummary = {
  baselineAvailable: boolean;
  baselineRunId: string | null;
  currentRunId: string;
  baselineStartedAt: string | null;
  currentStartedAt: string | null;
  baselineStatus: RunStatus | null;
  currentStatus: RunStatus | null;
  totalFixturesCompared: number;
  newFixtures: number;
  removedFixtures: number;
  changedFixtures: number;
  unchangedFixtures: number;
  segmentChanges: number;
  evidenceConfidenceChanges: number;
  maxOverallDelta: number | null;
  maxTechnicalScenarioDelta: number | null;
  highRiskDrifts: number;
  mediumRiskDrifts: number;
  lowRiskDrifts: number;
  infoDrifts: number;
  riskLevel: DriftRisk;
  notableChanges: Array<{
    fixtureId: string;
    driftRisk: DriftRisk;
    summary: string;
    likelyReason: string;
  }>;
};

export type ScoreDriftReport = {
  scoreDriftSummary: ScoreDriftSummary;
  fixtureDrifts: FixtureDrift[];
  markdownSummary: string;
  chatGptCopySummary: {
    markdownSummary: string;
    compactJson: {
      runId: string;
      status: RunStatus | undefined;
      summary: DriftRunLike["summary"];
      scoreDriftSummary: ScoreDriftSummary;
      fixtureDrifts: Array<Record<string, unknown>>;
      failures: Array<{
        id: string;
        failures: string[];
      }>;
    };
  };
};

const NUMERIC_DELTA_KEYS = [
  "overallFit",
  "technicalScenario",
  "englishFitScore",
  "englishContribution",
  "motivationScore",
  "motivationContribution",
  "githubScore",
  "githubContribution",
  "candidateSkillMatchContribution",
  "workStyleScore",
] as const;

export function buildScoreDriftReport({
  currentRun,
  baselineRun,
}: {
  currentRun: DriftRunLike;
  baselineRun?: DriftRunLike | null;
}): ScoreDriftReport {
  const fixtureDrifts = baselineRun
    ? compareRuns(currentRun, baselineRun)
    : (currentRun.fixtures ?? []).map<FixtureDrift>((fixture) => ({
        fixtureId: fixture.id,
        status: "baseline_unavailable",
        previous: null,
        current: snapshotFixture(fixture),
        delta: emptyDelta(),
        changes: emptyChanges(),
        driftRisk: "INFO",
        likelyReason:
          "Baseline run bulunamadı; bu fixture için skor drift karşılaştırması yapılamadı.",
      }));

  const summary = summarizeDrifts(currentRun, baselineRun ?? null, fixtureDrifts);
  const markdownSummary = buildMarkdownSummary(currentRun, summary, fixtureDrifts);
  const chatGptCopySummary = {
    markdownSummary,
    compactJson: {
      runId: currentRun.runId,
      status: currentRun.status,
      summary: currentRun.summary,
      scoreDriftSummary: summary,
      fixtureDrifts: fixtureDrifts
        .filter(shouldIncludeInCompactCopy)
        .map(toCompactFixtureDrift),
      failures: (currentRun.fixtures ?? [])
        .filter((fixture) => fixture.status === "failed")
        .map((fixture) => ({
          id: fixture.id,
          failures: fixture.failures ?? [],
        })),
    },
  };

  return {
    scoreDriftSummary: summary,
    fixtureDrifts,
    markdownSummary,
    chatGptCopySummary,
  };
}

export function snapshotFixture(
  fixture: DriftFixtureLike | undefined
): FixtureScoreSnapshot | null {
  if (!fixture) return null;
  const debug = fixture.debug ?? {};
  const scoreBreakdown = debug.scoreBreakdown ?? {};
  const weightedCalculation = debug.weightedCalculation ?? {};
  return {
    overallFit: toNumberOrNull(fixture.overallFit ?? debug.overallFit),
    technicalScenario: toNumberOrNull(
      fixture.technicalScenario ?? scoreBreakdown.technicalScenario?.score
    ),
    segment: toStringOrNull(fixture.segment ?? debug.segment),
    evidenceConfidence: toStringOrNull(
      fixture.evidenceConfidence ?? debug.evidenceConfidence
    ),
    englishFitScore: toNumberOrNull(scoreBreakdown.englishFit?.score),
    englishContribution: toNumberOrNull(
      weightedCalculation.englishFit?.contribution ??
        scoreBreakdown.englishFit?.weightedContribution
    ),
    motivationScore: toNumberOrNull(
      scoreBreakdown.motivation?.score ?? weightedCalculation.motivation?.score
    ),
    motivationContribution: toNumberOrNull(
      weightedCalculation.motivation?.contribution
    ),
    githubScore: toNumberOrNull(
      scoreBreakdown.githubEvidence?.score ??
        weightedCalculation.githubEvidence?.score
    ),
    githubContribution: toNumberOrNull(
      weightedCalculation.githubEvidence?.contribution
    ),
    candidateSkillMatchContribution: toNumberOrNull(
      weightedCalculation.candidateSkillMatch?.contribution ??
        weightedCalculation.candidateSkillMatchBoost ??
        debug.candidateSkillProfile?.scoreImpact
    ),
    workStyleScore: toNumberOrNull(
      scoreBreakdown.workStyle?.score ?? weightedCalculation.workStyle?.score
    ),
    caps: collectCaps(debug),
    strongSignalsCount: countStrongSignals(debug),
    weakSignalsCount: countWeakSignals(debug),
  };
}

function compareRuns(currentRun: DriftRunLike, baselineRun: DriftRunLike) {
  const currentById = new Map(
    (currentRun.fixtures ?? []).map((fixture) => [fixture.id, fixture])
  );
  const previousById = new Map(
    (baselineRun.fixtures ?? []).map((fixture) => [fixture.id, fixture])
  );
  const allIds = Array.from(
    new Set([...previousById.keys(), ...currentById.keys()])
  ).sort();

  return allIds.map<FixtureDrift>((fixtureId) => {
    const previousFixture = previousById.get(fixtureId);
    const currentFixture = currentById.get(fixtureId);
    const previous = snapshotFixture(previousFixture);
    const current = snapshotFixture(currentFixture);

    if (!previousFixture) {
      return {
        fixtureId,
        status: "new_fixture",
        previous: null,
        current,
        delta: emptyDelta(),
        changes: emptyChanges(),
        driftRisk: "INFO",
        likelyReason:
          "Fixture is new in current run; no baseline comparison available.",
      };
    }

    if (!currentFixture) {
      return {
        fixtureId,
        status: "removed_fixture",
        previous,
        current: null,
        delta: emptyDelta(),
        changes: emptyChanges(),
        driftRisk: "MEDIUM",
        likelyReason:
          "Fixture existed in baseline but is missing in current run.",
      };
    }

    const delta = buildDelta(previous, current);
    const changes = buildChanges(previous, current);
    const driftRisk = classifyDrift(previous, current, delta, changes);
    return {
      fixtureId,
      status: "compared",
      previous,
      current,
      delta,
      changes,
      driftRisk,
      likelyReason: buildLikelyReason(previous, current, delta, changes),
    };
  });
}

function buildDelta(
  previous: FixtureScoreSnapshot | null,
  current: FixtureScoreSnapshot | null
) {
  const delta = emptyDelta();
  if (!previous || !current) return delta;
  for (const key of NUMERIC_DELTA_KEYS) {
    delta[key] = numericDelta(previous[key], current[key]);
  }
  return delta;
}

function buildChanges(
  previous: FixtureScoreSnapshot | null,
  current: FixtureScoreSnapshot | null
) {
  if (!previous || !current) return emptyChanges();
  const addedCaps = current.caps.filter((cap) => !previous.caps.includes(cap));
  const removedCaps = previous.caps.filter((cap) => !current.caps.includes(cap));
  return {
    segmentChanged: previous.segment !== current.segment,
    evidenceConfidenceChanged:
      previous.evidenceConfidence !== current.evidenceConfidence,
    addedCaps,
    removedCaps,
    addedStrongSignalsCount: Math.max(
      0,
      current.strongSignalsCount - previous.strongSignalsCount
    ),
    removedStrongSignalsCount: Math.max(
      0,
      previous.strongSignalsCount - current.strongSignalsCount
    ),
    addedWeakSignalsCount: Math.max(
      0,
      current.weakSignalsCount - previous.weakSignalsCount
    ),
    removedWeakSignalsCount: Math.max(
      0,
      previous.weakSignalsCount - current.weakSignalsCount
    ),
  };
}

function classifyDrift(
  previous: FixtureScoreSnapshot | null,
  current: FixtureScoreSnapshot | null,
  delta: Record<string, number | null>,
  changes: FixtureDrift["changes"]
): DriftRisk {
  if (!previous || !current) return "INFO";
  const overallDelta = Math.abs(delta.overallFit ?? 0);
  const technicalDelta = Math.abs(delta.technicalScenario ?? 0);
  const strongSignalSwing =
    changes.addedStrongSignalsCount + changes.removedStrongSignalsCount;
  const weakSignalSwing =
    changes.addedWeakSignalsCount + changes.removedWeakSignalsCount;
  if (
    changes.segmentChanged ||
    overallDelta >= 8 ||
    technicalDelta >= 8 ||
    strongSignalSwing >= 3 ||
    weakSignalSwing >= 3
  ) {
    return "HIGH";
  }
  const importantContributionDelta = [
    "englishContribution",
    "motivationContribution",
    "githubContribution",
    "candidateSkillMatchContribution",
  ].some((key) => Math.abs(delta[key] ?? 0) >= 2);
  if (
    overallDelta >= 4 ||
    technicalDelta >= 4 ||
    changes.evidenceConfidenceChanged ||
    importantContributionDelta
  ) {
    return "MEDIUM";
  }
  return "LOW";
}

function summarizeDrifts(
  currentRun: DriftRunLike,
  baselineRun: DriftRunLike | null,
  fixtureDrifts: FixtureDrift[]
): ScoreDriftSummary {
  const compared = fixtureDrifts.filter((drift) => drift.status === "compared");
  const changedCompared = compared.filter(hasMeaningfulChange);
  const highRiskDrifts = fixtureDrifts.filter(
    (drift) => drift.driftRisk === "HIGH"
  ).length;
  const mediumRiskDrifts = fixtureDrifts.filter(
    (drift) => drift.driftRisk === "MEDIUM"
  ).length;
  const lowRiskDrifts = fixtureDrifts.filter(
    (drift) => drift.driftRisk === "LOW"
  ).length;
  const infoDrifts = fixtureDrifts.filter(
    (drift) => drift.driftRisk === "INFO"
  ).length;
  const riskLevel = !baselineRun
    ? "UNKNOWN"
    : highRiskDrifts > 0
      ? "HIGH"
      : mediumRiskDrifts > 0
        ? "MEDIUM"
        : "LOW";
  const maxOverallDelta = maxAbsDelta(compared, "overallFit");
  const maxTechnicalScenarioDelta = maxAbsDelta(compared, "technicalScenario");

  return {
    baselineAvailable: Boolean(baselineRun),
    baselineRunId: baselineRun?.runId ?? null,
    currentRunId: currentRun.runId,
    baselineStartedAt: baselineRun?.startedAt ?? null,
    currentStartedAt: currentRun.startedAt ?? null,
    baselineStatus: baselineRun?.status ?? null,
    currentStatus: currentRun.status ?? null,
    totalFixturesCompared: compared.length,
    newFixtures: fixtureDrifts.filter((drift) => drift.status === "new_fixture")
      .length,
    removedFixtures: fixtureDrifts.filter(
      (drift) => drift.status === "removed_fixture"
    ).length,
    changedFixtures: changedCompared.length,
    unchangedFixtures: compared.length - changedCompared.length,
    segmentChanges: compared.filter((drift) => drift.changes.segmentChanged)
      .length,
    evidenceConfidenceChanges: compared.filter(
      (drift) => drift.changes.evidenceConfidenceChanged
    ).length,
    maxOverallDelta,
    maxTechnicalScenarioDelta,
    highRiskDrifts,
    mediumRiskDrifts,
    lowRiskDrifts,
    infoDrifts,
    riskLevel,
    notableChanges: buildNotableChanges(fixtureDrifts),
  };
}

function buildNotableChanges(fixtureDrifts: FixtureDrift[]) {
  return fixtureDrifts
    .filter(
      (drift) =>
        drift.status !== "compared" ||
        hasMeaningfulChange(drift) ||
        drift.driftRisk === "HIGH" ||
        drift.driftRisk === "MEDIUM"
    )
    .sort(compareNotability)
    .slice(0, 8)
    .map((drift) => ({
      fixtureId: drift.fixtureId,
      driftRisk: drift.driftRisk,
      summary: summarizeFixtureDrift(drift),
      likelyReason: drift.likelyReason,
    }));
}

function compareNotability(a: FixtureDrift, b: FixtureDrift) {
  return (
    riskRank(b.driftRisk) - riskRank(a.driftRisk) ||
    Number(b.changes.segmentChanged) - Number(a.changes.segmentChanged) ||
    Math.abs(b.delta.overallFit ?? 0) - Math.abs(a.delta.overallFit ?? 0) ||
    Math.abs(b.delta.technicalScenario ?? 0) -
      Math.abs(a.delta.technicalScenario ?? 0)
  );
}

function buildLikelyReason(
  previous: FixtureScoreSnapshot | null,
  current: FixtureScoreSnapshot | null,
  delta: Record<string, number | null>,
  changes: FixtureDrift["changes"]
) {
  if (!previous || !current) return "Score comparison unavailable.";
  if (changes.segmentChanged) {
    return "Segment changed due to overall or technical scenario drift.";
  }
  if (
    current.motivationScore === 0 &&
    previous.motivationScore !== 0 &&
    (previous.motivationContribution ?? 0) !==
      (current.motivationContribution ?? 0)
  ) {
    return "Motivation contribution changed to 0 after insufficient/nonsense motivation guardrail.";
  }
  if (delta.motivationScore || delta.motivationContribution) {
    return "Motivation score/contribution changed; likely caused by motivation guardrail or quality gate.";
  }
  if (delta.githubScore && !delta.githubContribution) {
    return "GitHub/project evidence display changed, but contribution remains 0; overall unaffected.";
  }
  if (delta.githubContribution) {
    return "GitHub/project evidence contribution changed; inspect weighting guardrail.";
  }
  if (delta.englishContribution || delta.englishFitScore) {
    return "English Fit contribution changed; check english scoreImpact and bounded contribution.";
  }
  if (delta.technicalScenario) {
    return "Technical scenario score changed; inspect scenario scoring signals and answerQualityGate.";
  }
  if (changes.evidenceConfidenceChanged) {
    return "Evidence confidence changed while segment stayed stable; inspect evidence gates and verification notes.";
  }
  if (delta.overallFit) {
    return "Overall changed while primary components look stable; inspect rounding and weightedCalculation total/rawTotal.";
  }
  return "No meaningful score drift detected.";
}

function buildMarkdownSummary(
  currentRun: DriftRunLike,
  summary: ScoreDriftSummary,
  fixtureDrifts: FixtureDrift[]
) {
  const notableLines = summary.notableChanges.length
    ? summary.notableChanges.map(
        (change, index) =>
          `${index + 1}. ${change.fixtureId}: ${change.summary}. Reason: ${change.likelyReason}`
      )
    : ["1. No notable score drift detected."];
  const fixtureTotal = currentRun.summary?.total ?? currentRun.fixtures?.length ?? 0;
  const fixturePassed = currentRun.summary?.passed ?? 0;
  return [
    "NEDA Regression Result",
    `Status: ${String(currentRun.status ?? "unknown").toUpperCase()}`,
    `Fixtures: ${fixturePassed}/${fixtureTotal}`,
    `Current run: ${currentRun.runId}`,
    `Baseline run: ${summary.baselineRunId ?? "not available"}`,
    "",
    "Score Drift Summary",
    `Risk: ${summary.riskLevel}`,
    `Compared fixtures: ${summary.totalFixturesCompared}`,
    `New fixtures: ${summary.newFixtures}`,
    `Removed fixtures: ${summary.removedFixtures}`,
    `Changed fixtures: ${summary.changedFixtures}`,
    `Segment changes: ${summary.segmentChanges}`,
    `Evidence confidence changes: ${summary.evidenceConfidenceChanges}`,
    `Max overall delta: ${summary.maxOverallDelta ?? "n/a"}`,
    `Max technical delta: ${summary.maxTechnicalScenarioDelta ?? "n/a"}`,
    `High risk drifts: ${summary.highRiskDrifts}`,
    `Medium risk drifts: ${summary.mediumRiskDrifts}`,
    "",
    "Notable changes:",
    ...notableLines,
    "",
    "Interpretation hint:",
    "- PASS means fixture expectations still hold.",
    "- Drift shows how much scoring behavior changed compared with the selected baseline.",
    "- Stored candidate evaluations are not automatically updated by this run.",
  ].join("\n");
}

function summarizeFixtureDrift(drift: FixtureDrift) {
  if (drift.status === "new_fixture") return "new fixture; no baseline";
  if (drift.status === "removed_fixture") return "removed fixture";
  if (drift.status === "baseline_unavailable") return "baseline unavailable";
  return [
    `overall ${formatChange(drift.previous?.overallFit, drift.current?.overallFit, drift.delta.overallFit)}`,
    `technical ${formatChange(drift.previous?.technicalScenario, drift.current?.technicalScenario, drift.delta.technicalScenario)}`,
    `segment ${drift.previous?.segment ?? "n/a"} -> ${drift.current?.segment ?? "n/a"}`,
    `risk ${drift.driftRisk}`,
  ].join(", ");
}

function toCompactFixtureDrift(drift: FixtureDrift) {
  return {
    fixtureId: drift.fixtureId,
    status: drift.status,
    previousOverallFit: drift.previous?.overallFit ?? null,
    currentOverallFit: drift.current?.overallFit ?? null,
    overallDelta: drift.delta.overallFit ?? null,
    previousTechnicalScenario: drift.previous?.technicalScenario ?? null,
    currentTechnicalScenario: drift.current?.technicalScenario ?? null,
    technicalScenarioDelta: drift.delta.technicalScenario ?? null,
    previousSegment: drift.previous?.segment ?? null,
    currentSegment: drift.current?.segment ?? null,
    previousEvidenceConfidence: drift.previous?.evidenceConfidence ?? null,
    currentEvidenceConfidence: drift.current?.evidenceConfidence ?? null,
    segmentChanged: drift.changes.segmentChanged,
    evidenceConfidenceChanged: drift.changes.evidenceConfidenceChanged,
    driftRisk: drift.driftRisk,
    likelyReason: drift.likelyReason,
  };
}

function shouldIncludeInCompactCopy(drift: FixtureDrift) {
  return (
    drift.status !== "compared" ||
    drift.driftRisk === "HIGH" ||
    drift.driftRisk === "MEDIUM" ||
    hasMeaningfulChange(drift)
  );
}

function hasMeaningfulChange(drift: FixtureDrift) {
  if (drift.status !== "compared") return false;
  return (
    drift.changes.segmentChanged ||
    drift.changes.evidenceConfidenceChanged ||
    Object.values(drift.delta).some((value) => value !== null && value !== 0) ||
    drift.changes.addedCaps.length > 0 ||
    drift.changes.removedCaps.length > 0 ||
    drift.changes.addedStrongSignalsCount > 0 ||
    drift.changes.removedStrongSignalsCount > 0 ||
    drift.changes.addedWeakSignalsCount > 0 ||
    drift.changes.removedWeakSignalsCount > 0
  );
}

function maxAbsDelta(drifts: FixtureDrift[], key: string) {
  if (drifts.length === 0) return null;
  return drifts.reduce(
    (max, drift) => Math.max(max, Math.abs(drift.delta[key] ?? 0)),
    0
  );
}

function formatChange(
  previous: number | string | null | undefined,
  current: number | string | null | undefined,
  delta?: number | null
) {
  const deltaText =
    typeof delta === "number" && delta !== 0
      ? ` (${delta > 0 ? "+" : ""}${delta})`
      : "";
  return `${previous ?? "n/a"} -> ${current ?? "n/a"}${deltaText}`;
}

function emptyDelta() {
  return Object.fromEntries(
    NUMERIC_DELTA_KEYS.map((key) => [key, null])
  ) as Record<string, number | null>;
}

function emptyChanges(): FixtureDrift["changes"] {
  return {
    segmentChanged: false,
    evidenceConfidenceChanged: false,
    addedCaps: [],
    removedCaps: [],
    addedStrongSignalsCount: 0,
    removedStrongSignalsCount: 0,
    addedWeakSignalsCount: 0,
    removedWeakSignalsCount: 0,
  };
}

function numericDelta(previous: number | null, current: number | null) {
  if (previous === null || current === null) return null;
  return roundTo(current - previous, 2);
}

function roundTo(value: number, digits: number) {
  const multiplier = 10 ** digits;
  return Math.round(value * multiplier) / multiplier;
}

function toNumberOrNull(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function toStringOrNull(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function collectCaps(debug: Record<string, any>) {
  const caps = new Set<string>();
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (
        (key === "cap" || key === "caps" || key.endsWith("Caps")) &&
        Array.isArray(child)
      ) {
        child
          .filter((item): item is string => typeof item === "string")
          .forEach((item) => caps.add(item));
      }
      visit(child);
    }
  };
  visit(debug);
  return Array.from(caps).sort();
}

function countStrongSignals(debug: Record<string, any>) {
  return (
    normalizeArray(debug.detectedSignals?.strongSignals).length +
    normalizeArray(debug.expectedStrongSignalsMatched).length
  );
}

function countWeakSignals(debug: Record<string, any>) {
  return normalizeArray(debug.weakSignalsDetected).length;
}

function normalizeArray(value: unknown) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null) return [];
  return [value];
}

function riskRank(risk: DriftRisk) {
  return { UNKNOWN: 0, INFO: 1, LOW: 2, MEDIUM: 3, HIGH: 4 }[risk];
}
