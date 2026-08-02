import {
  canonicalizeScenarioAnswer,
  evaluateScenarioSubmissionReadiness,
  hasScenarioAnswerContent,
  type CanonicalScenarioAnswer,
  type ScenarioAnswerSubmission,
  type ScenarioSubmissionReadiness,
} from "@/lib/scenario-answer-contract";
import { parseScenarioWorkPack } from "@/lib/scenario-work-pack";

export type ScenarioApplicationAnswerValidation =
  | {
      status: "contract_unavailable";
    }
  | {
      status: "answers_invalid";
      readiness: ScenarioSubmissionReadiness;
    }
  | {
      status: "valid";
      answers: CanonicalScenarioAnswer[];
      readiness: ScenarioSubmissionReadiness;
    };

export function validateScenarioApplicationAnswers({
  scenarioDataPackJson,
  answers,
}: {
  scenarioDataPackJson?: string | null;
  answers: ReadonlyArray<ScenarioAnswerSubmission>;
}): ScenarioApplicationAnswerValidation {
  if (!hasStoredAnswerSections(scenarioDataPackJson)) {
    return { status: "contract_unavailable" };
  }
  const workPack = parseScenarioWorkPack(scenarioDataPackJson);
  if (!workPack || workPack.answerSections.length === 0) {
    return { status: "contract_unavailable" };
  }

  const readiness = evaluateScenarioSubmissionReadiness(
    workPack.answerSections,
    answers
  );
  if (!readiness.contractValid || readiness.requiredSectionCount === 0) {
    return { status: "contract_unavailable" };
  }
  if (!readiness.ready) {
    return { status: "answers_invalid", readiness };
  }

  const answerBySectionId = new Map(
    answers.map((answer) => [answer.answerSectionId.trim(), answer])
  );
  const canonicalAnswers = workPack.answerSections.flatMap((section) => {
    const answer = answerBySectionId.get(section.id.trim());
    return answer && hasScenarioAnswerContent(answer)
      ? [canonicalizeScenarioAnswer(section, answer)]
      : [];
  });

  return {
    status: "valid",
    answers: canonicalAnswers,
    readiness,
  };
}

function hasStoredAnswerSections(value?: string | null) {
  if (!value) return false;
  try {
    const parsed = JSON.parse(value) as { answerSections?: unknown };
    return Array.isArray(parsed.answerSections) && parsed.answerSections.length > 0;
  } catch {
    return false;
  }
}
