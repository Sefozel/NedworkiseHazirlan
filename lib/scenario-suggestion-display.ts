export type ScenarioSuggestionDisplayMode =
  | "AI_READY"
  | "AI_PENDING"
  | "DEFAULT_ONLY";

type DisplaySuggestion = {
  id: string;
  source: string;
};

type DisplayGenerationJob = {
  status: string;
  resultScenarioIds?: string[];
} | null;

export function getScenarioSuggestionDisplayModel<T extends DisplaySuggestion>({
  generationJob,
  suggestions,
}: {
  generationJob: DisplayGenerationJob;
  suggestions: T[];
}) {
  const resultIds = generationJob?.resultScenarioIds ?? [];
  const resultIdSet = new Set(resultIds);
  const status = generationJob?.status;
  const hasReadyAiResult = status === "READY" && resultIds.length > 0;

  if (hasReadyAiResult) {
    return {
      mode: "AI_READY" as const,
      title: "Role özel AI önerileri",
      description: "NEDA'nın role özel olarak hazırladığı yeni öneriler.",
      cardSourceLabel: "AI üretimi",
      suggestions: suggestions.filter(
        (suggestion) =>
          suggestion.source === "AI" && resultIdSet.has(suggestion.id)
      ),
    };
  }

  if (
    status === "QUEUED" ||
    status === "GENERATING" ||
    status === "RETRY_WAIT"
  ) {
    return defaultDisplayModel("AI_PENDING", suggestions);
  }

  return defaultDisplayModel("DEFAULT_ONLY", suggestions);
}

function defaultDisplayModel<T extends DisplaySuggestion>(
  mode: "AI_PENDING" | "DEFAULT_ONLY",
  suggestions: T[]
) {
  return {
    mode,
    title: "Hazır öneriler",
    description:
      mode === "AI_PENDING"
        ? "AI önerileri hazırlanırken güvenle kullanabileceğiniz varsayılan öneriler."
        : "NEDA varsayılan senaryo motoruyla hazırlanan öneriler.",
    cardSourceLabel: "Varsayılan motor",
    suggestions: suggestions.filter((suggestion) => suggestion.source !== "AI"),
  };
}
