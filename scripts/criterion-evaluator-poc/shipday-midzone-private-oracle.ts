import type {
  CriterionOutcome,
  ProvisionalCriterionReference,
} from "./contract";
import type { ShipdayMidzoneOpaqueCaseId } from "./shipday-midzone-blind-cases";

export type ShipdayMidzonePrivateOracleCase = {
  opaqueCaseId: ShipdayMidzoneOpaqueCaseId;
  humanProfileId: string;
  humanOnlyLabel: string;
  goldLabel: false;
  provisionalReference: true;
  expectedCriteria: readonly ProvisionalCriterionReference[];
};

function expectedCriteria(
  outcomes: readonly [
    CriterionOutcome,
    CriterionOutcome,
    CriterionOutcome,
    CriterionOutcome,
  ]
): readonly ProvisionalCriterionReference[] {
  const keys = [
    ["q1", "q1-c1"],
    ["q1", "q1-c2"],
    ["q3", "q3-c1"],
    ["q3", "q3-c2"],
  ] as const;
  return keys.map(([answerSectionId, criterionId], index) => ({
    answerSectionId,
    criterionId,
    outcome: outcomes[index],
    disqualifyingErrorDetected: false,
  }));
}

export const SHIPDAY_MIDZONE_PRIVATE_ORACLE = [
  {
    opaqueCaseId: "MZ-7C2A",
    humanProfileId: "SHIPDAY-P05-V1",
    humanOnlyLabel: "Uzun yazan fakat teknik olarak yüzeysel aday",
    goldLabel: false,
    provisionalReference: true,
    expectedCriteria: expectedCriteria(["PARTIAL", "MET", "MET", "PARTIAL"]),
  },
  {
    opaqueCaseId: "MZ-1F9D",
    humanProfileId: "SHIPDAY-P02-V1",
    humanOnlyLabel:
      "Görünen problemi yakalayan fakat sistem akışını kuramayan ortalama Junior",
    goldLabel: false,
    provisionalReference: true,
    expectedCriteria: expectedCriteria(["MET", "STRONG", "MET", "PARTIAL"]),
  },
  {
    opaqueCaseId: "MZ-8B4E",
    humanProfileId: "SHIPDAY-P06-V1",
    humanOnlyLabel: "Teknik terimler kullanan fakat yanlış düşünen aday",
    goldLabel: false,
    provisionalReference: true,
    expectedCriteria: expectedCriteria([
      "PARTIAL",
      "NOT_MET",
      "PARTIAL",
      "PARTIAL",
    ]),
  },
  {
    opaqueCaseId: "MZ-3A6F",
    humanProfileId: "SHIPDAY-P01-V1",
    humanOnlyLabel: "İyi fakat deneyimsiz Junior",
    goldLabel: false,
    provisionalReference: true,
    expectedCriteria: expectedCriteria(["STRONG", "STRONG", "STRONG", "MET"]),
  },
] as const satisfies readonly ShipdayMidzonePrivateOracleCase[];
