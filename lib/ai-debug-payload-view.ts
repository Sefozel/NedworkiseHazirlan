import type { AiDebugPayloadEvent } from "@/lib/ai-debug-payloads.types";

export type AiDebugInspectorTab =
  | "openai_requests"
  | "openai_responses"
  | "system_outputs";

export type AiDebugJsonBlock = {
  key: string;
  label: string;
  value: unknown;
};

export function getAiDebugPayloadBlocksForTab(
  event: AiDebugPayloadEvent,
  tab: AiDebugInspectorTab
): AiDebugJsonBlock[] {
  if (tab === "openai_requests") {
    if (event.provider !== "openai") return [];
    const request = event.openaiRequest ?? {
      requestPayload: event.requestPayload,
      requestMessages: event.requestMessages,
      tools: readPath(event.requestPayload, ["tools"]),
      responseFormat:
        readPath(event.requestPayload, ["text", "format"]) ??
        readPath(event.requestPayload, ["response_format"]),
      modelConfig: {
        model: event.model,
        temperature: readPath(event.requestPayload, ["temperature"]),
        top_p: readPath(event.requestPayload, ["top_p"]),
        store: readPath(event.requestPayload, ["store"]),
      },
    };
    return compactBlocks([
      ["requestPayload", "Request payload", request.requestPayload],
      ["requestMessages", "Request messages / prompt", request.requestMessages],
      ["systemPrompt", "System prompt", request.systemPrompt],
      ["userPrompt", "User prompt", request.userPrompt],
      ["tools", "Tools", request.tools],
      ["responseFormat", "Response format", request.responseFormat],
      ["modelConfig", "Model config", request.modelConfig],
    ]);
  }

  if (tab === "openai_responses") {
    if (event.provider !== "openai") return [];
    const response: NonNullable<AiDebugPayloadEvent["openaiResponse"]> =
      event.openaiResponse ?? {
        responseRaw: event.responseRaw,
        responseParsed: event.responseParsed,
        usage: extractUsage(event.responseRaw),
        finishReason: extractFinishReason(event.responseRaw),
        parseError: event.status === "failed" ? event.error : undefined,
      };
    return compactBlocks([
      ["responseRaw", "Response raw", response.responseRaw],
      ["responseParsed", "Response parsed", response.responseParsed],
      ["toolResults", "Tool results", response.toolResults],
      ["usage", "Usage / token bilgisi", response.usage],
      ["finishReason", "Finish reason", response.finishReason],
      ["parseError", "Parse / response error", response.parseError],
      ["error", "Error", event.error],
    ]);
  }

  const system = event.systemOutput ?? {
    normalizedOutput: event.normalizedOutput,
    finalUsedOutput: event.normalizedOutput,
    validationMode: event.metadata?.validationMode,
    validationResult:
      event.stage === "work_pack_validation" ? event.normalizedOutput : undefined,
    validationWarnings: event.metadata?.warnings,
    candidateVisiblePackage:
      event.stage === "final_candidate_package" ? event.normalizedOutput : undefined,
    filteredCandidateHiddenFields:
      event.stage === "final_candidate_package" ? event.metadata?.warnings : undefined,
    uiFieldValues: event.metadata,
  };
  return compactBlocks([
    ["phaseDiagnostics", "Phase-aware outcome / diagnostics", system.phaseDiagnostics],
    ["initialAiOutput", "Initial AI output", system.initialAiOutput],
    ["initialValidation", "Initial validation", system.initialValidation],
    ["repairRequest", "Repair request", system.repairRequest],
    ["repairResponse", "Repair provider response", system.repairResponse],
    ["repairMergeResult", "Repair merge result", system.repairMergeResult],
    ["finalValidation", "Final validation", system.finalValidation],
    [
      "finalUsedPreviewOutput",
      "Final used safe preview output",
      system.finalUsedPreviewOutput,
    ],
    ["normalizedOutput", "Normalized output", system.normalizedOutput],
    ["finalUsedOutput", "Final used output", system.finalUsedOutput],
    ["validationMode", "Validation mode", system.validationMode],
    ["validationResult", "Validation result", system.validationResult],
    ["validationWarnings", "Validation warnings", system.validationWarnings],
    [
      "candidateVisiblePackage",
      "Adaya gidecek final görünür paket",
      system.candidateVisiblePackage,
    ],
    [
      "filteredCandidateHiddenFields",
      "Candidate hidden field leakage / filtreleme uyarıları",
      system.filteredCandidateHiddenFields,
    ],
    ["uiFieldValues", "UI’da kullanılan metadata / field values", system.uiFieldValues],
    ["error", "Error", event.error],
  ]);
}

function compactBlocks(
  entries: Array<[key: string, label: string, value: unknown]>
): AiDebugJsonBlock[] {
  return entries
    .filter(([, , value]) => value !== undefined)
    .map(([key, label, value]) => ({ key, label, value }));
}

function readPath(value: unknown, path: string[]) {
  let current = value;
  for (const key of path) {
    if (!current || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function extractUsage(value: unknown) {
  return (
    readPath(value, ["usage"]) ??
    readPath(value, ["response", "usage"]) ??
    readPath(value, ["metadata", "tokenUsage"])
  );
}

function extractFinishReason(value: unknown) {
  const output = readPath(value, ["output"]);
  if (Array.isArray(output)) {
    const reasons = output
      .map((item) => readPath(item, ["finish_reason"]) ?? readPath(item, ["status"]))
      .filter(Boolean);
    return reasons.length ? reasons.join(", ") : undefined;
  }
  const reason =
    readPath(value, ["finish_reason"]) ??
    readPath(value, ["choices", "0", "finish_reason"]) ??
    readPath(value, ["status"]);
  return typeof reason === "string" ? reason : undefined;
}
