import type { ScenarioDataPackV1 } from "@/lib/scenario-data-pack";

type CandidateObservationSource = Pick<
  ScenarioDataPackV1,
  "candidateBrief" | "reportedObservations"
>;

export function candidateReportedObservations(
  dataPack: CandidateObservationSource
): string[] {
  if (dataPack.reportedObservations !== undefined) {
    return dedupeTrimmed(dataPack.reportedObservations);
  }

  const problem = dataPack.candidateBrief.problem.trim();
  return problem ? [problem] : [];
}

function dedupeTrimmed(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}
