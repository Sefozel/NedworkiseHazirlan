import type { CandidateArtifactDto } from "@/lib/candidate-scenario-package.types";
import {
  getArtifactContract,
  type ArtifactDownloadStrategy,
  type ArtifactPresentationContract,
} from "@/lib/artifact-contract-registry";

type CandidateArtifact = CandidateArtifactDto;

export const MAX_INLINE_TEXT_PREVIEW_CHARS = 1600;
export const MAX_INLINE_TEXT_PREVIEW_LINES = 12;

export type CandidateArtifactDownloadDescriptor = {
  fileName: string;
  mimeType: string;
  formatLabel: string;
  content: string;
  recordSummary?: string;
};

type DescriptorPayload = Omit<CandidateArtifactDownloadDescriptor, "fileName"> & {
  extension: string;
};

export function resolveCandidateArtifactPresentationContract(
  artifactType: unknown
): ArtifactPresentationContract | null {
  return getArtifactContract(artifactType)?.presentation ?? null;
}

export function candidateArtifactDownloadDescriptor(
  artifact: CandidateArtifact
): CandidateArtifactDownloadDescriptor | null {
  if (artifact.candidateVisible !== true || artifact.downloadable !== true) {
    return null;
  }
  const presentation =
    resolveCandidateArtifactPresentationContract(artifact.type);
  if (
    !presentation ||
    presentation.download.availability !== "conditional" ||
    !presentation.download.requiresCandidateVisible ||
    !presentation.download.requiresDownloadable
  ) {
    return null;
  }
  const payload = descriptorPayload(
    artifact,
    presentation.download.strategy
  );
  if (!payload) return null;
  return {
    fileName: candidateArtifactFileName(artifact, payload.extension),
    mimeType: payload.mimeType,
    formatLabel: payload.formatLabel,
    content: payload.content,
    recordSummary: payload.recordSummary,
  };
}

export function isCandidateArtifactDownloadFirst(artifact: CandidateArtifact) {
  const presentation =
    resolveCandidateArtifactPresentationContract(artifact.type);
  return (
    artifact.candidateVisible === true &&
    artifact.downloadable === true &&
    presentation?.download.availability === "conditional" &&
    presentation?.download.downloadFirst === true
  );
}

export function candidateArtifactInlineText(
  artifact: CandidateArtifact
): string | null {
  if (isCandidateArtifactDownloadFirst(artifact)) return null;
  if (!isInlineTextArtifact(artifact)) return null;
  const document = documentPayload(artifact);
  if (!document?.text.trim()) return null;
  const lineCount = document.text
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim()).length;
  if (
    document.text.length > MAX_INLINE_TEXT_PREVIEW_CHARS ||
    lineCount > MAX_INLINE_TEXT_PREVIEW_LINES
  ) {
    return null;
  }
  return document.text;
}

export function candidateArtifactMaterialLabel(artifact: CandidateArtifact) {
  const descriptor = candidateArtifactDownloadDescriptor(artifact);
  return descriptor ? `${artifact.title} — ${descriptor.fileName}` : artifact.title;
}

function descriptorPayload(
  artifact: CandidateArtifact,
  strategy: ArtifactDownloadStrategy
): DescriptorPayload | null {
  const raw = asRecord(artifact.content);
  let typedPayload: DescriptorPayload | null = null;
  if (strategy === "csv") {
    typedPayload = tablePayload(raw);
  } else if (strategy === "log_text") {
    typedPayload = logPayload(raw);
  } else if (strategy === "api_json" && raw) {
    typedPayload = apiPayload(raw);
  } else if (strategy === "schema_json" && raw) {
    typedPayload = databasePayload(artifact, raw);
  } else if (strategy === "source_file" && raw) {
    typedPayload = sourceCodePayload(artifact, raw);
  } else if (strategy === "configuration_file" && raw) {
    typedPayload = configurationPayload(artifact, raw);
  } else if (strategy === "repro_observation_json" && raw) {
    return reproObservationPayload(raw);
  } else if (strategy === "existing_test_case_json" && raw) {
    return existingTestCasePayload(raw);
  }
  if (typedPayload) return typedPayload;

  const document = strategy === "text_markdown_or_structured_json"
    ? documentPayload(artifact)
    : null;
  if (document) {
    return {
      extension: document.extension,
      mimeType: document.extension === "md"
        ? "text/markdown;charset=utf-8"
        : "text/plain;charset=utf-8",
      formatLabel: document.extension === "md" ? "Markdown" : "Metin",
      content: document.text,
      recordSummary: document.recordSummary,
    };
  }

  if (!raw) return null;
  const primary = structuredPrimaryPayload(artifact, raw);
  if (!primary) return null;
  return jsonPayload(primary.payload, primary.recordSummary);
}

function reproObservationPayload(
  raw: Record<string, unknown>
): DescriptorPayload | null {
  if (!Array.isArray(raw.reproObservations) || raw.reproObservations.length === 0) {
    return null;
  }
  const reproObservations = raw.reproObservations.map((value) => {
    const record = asRecord(value);
    if (!record) return null;
    const observationId = stringValue(record.observationId);
    const observedBehavior = stringValue(record.observedBehavior);
    const steps = stringArray(record.steps);
    if (!observationId || !observedBehavior || steps.length === 0) return null;
    return {
      observationId,
      input: stringValue(record.input) ?? null,
      steps,
      observedBehavior,
      environment: stringValue(record.environment) ?? null,
      expectedBehavior: stringValue(record.expectedBehavior) ?? null,
      sourceRef: stringValue(record.sourceRef) ?? null,
      notes: stringValue(record.notes) ?? null,
    };
  });
  if (reproObservations.some((record) => record === null)) return null;
  return {
    ...jsonPayload({ reproObservations }),
    recordSummary: `${reproObservations.length} gözlem`,
  };
}

function existingTestCasePayload(
  raw: Record<string, unknown>
): DescriptorPayload | null {
  if (!Array.isArray(raw.existingTestCases) || raw.existingTestCases.length === 0) {
    return null;
  }
  const existingTestCases = raw.existingTestCases.map((value) => {
    const record = asRecord(value);
    if (!record) return null;
    const testId = stringValue(record.testId);
    const expected = stringValue(record.expected);
    if (!testId || !expected) return null;
    return {
      testId,
      name: stringValue(record.name) ?? null,
      input: stringValue(record.input) ?? null,
      expected,
      actual: stringValue(record.actual) ?? null,
      assertion: stringValue(record.assertion) ?? null,
      status: stringValue(record.status) ?? null,
      sourceRef: stringValue(record.sourceRef) ?? null,
      evaluatorNotes: stringValue(record.evaluatorNotes) ?? null,
    };
  });
  if (existingTestCases.some((record) => record === null)) return null;
  return {
    ...jsonPayload({ existingTestCases }),
    recordSummary: `${existingTestCases.length} test`,
  };
}

function tablePayload(raw: Record<string, unknown> | null): DescriptorPayload | null {
  if (!raw || !Array.isArray(raw.columns) || !Array.isArray(raw.rows)) return null;
  const columns = raw.columns
    .map(asRecord)
    .filter((column): column is Record<string, unknown> => Boolean(column))
    .map((column) => {
      const name = stringValue(column.name) ?? stringValue(column.id);
      return name ? { name } : null;
    })
    .filter((column): column is { name: string } => Boolean(column));
  const rows = raw.rows
    .map(asRecord)
    .filter((row): row is Record<string, unknown> => Boolean(row));
  if (!columns.length) return null;
  const csvLines = [
    columns.map((column) => csvEscape(column.name)).join(","),
    ...rows.map((row) =>
      columns.map((column) => csvEscape(row[column.name])).join(",")
    ),
  ];
  return {
    extension: "csv",
    mimeType: "text/csv;charset=utf-8",
    formatLabel: "CSV",
    content: `\uFEFF${csvLines.join("\r\n")}\r\n`,
    recordSummary: `${rows.length} satır × ${columns.length} kolon`,
  };
}

function logPayload(raw: Record<string, unknown> | null): DescriptorPayload | null {
  if (!raw || !Array.isArray(raw.logLines) || raw.logLines.length === 0) return null;
  const lines: Array<{
    timestamp: string | null;
    level: string | null;
    message: string;
    correlationId: string | null;
  }> = [];
  for (const item of raw.logLines) {
    const line = asRecord(item);
    if (!line || typeof line.message !== "string" || !line.message.trim()) {
      return null;
    }
    if (!isNullableString(line.timestamp) || !isNullableString(line.level)) {
      return null;
    }
    if (!isNullableString(line.correlationId)) return null;
    lines.push({
      timestamp: line.timestamp ?? null,
      level: line.level ?? null,
      message: line.message,
      correlationId: line.correlationId ?? null,
    });
  }
  return {
    extension: "jsonl",
    mimeType: "application/x-ndjson;charset=utf-8",
    formatLabel: "JSONL",
    content: `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`,
    recordSummary: `${lines.length} kayıt`,
  };
}

function apiPayload(raw: Record<string, unknown>): DescriptorPayload | null {
  const method = stringValue(raw.method);
  const path = stringValue(raw.path);
  const query = stringArray(raw.query);
  const requestSchema = raw.request ?? raw.requestSchema ?? null;
  const successResponseSchema =
    raw.successResponse ?? raw.successResponseSchema ?? null;
  const errorResponseSchema = raw.errorResponse ?? raw.errorResponseSchema ?? null;
  const notes = stringArray(raw.notes);
  if (!method && !path && requestSchema === null && successResponseSchema === null) {
    return null;
  }
  return jsonPayload(
    {
      method,
      path,
      query,
      requestSchema,
      successResponseSchema,
      errorResponseSchema,
      notes,
    },
    method || path ? [method, path].filter(Boolean).join(" ") : undefined
  );
}

function databasePayload(
  artifact: CandidateArtifact,
  raw: Record<string, unknown>
): DescriptorPayload | null {
  const code = stringValue(raw.code);
  const language = [stringValue(raw.language), artifact.languageOrFormat]
    .filter(Boolean)
    .join(" ");
  if (code && /\bsql\b/i.test(language)) {
    return {
      extension: "sql",
      mimeType: "application/sql;charset=utf-8",
      formatLabel: "SQL",
      content: code,
      recordSummary: lineSummary(code),
    };
  }
  const tables = arrayValue(raw.tables);
  const relationships = arrayValue(raw.relationships);
  if (!tables.length && !relationships.length) return null;
  return jsonPayload(
    { tables, relationships },
    tables.length ? `${tables.length} tablo` : undefined
  );
}

function sourceCodePayload(
  artifact: CandidateArtifact,
  raw: Record<string, unknown>
): DescriptorPayload | null {
  const code = stringValue(raw.code);
  if (code === undefined || code === "") return null;
  const language = [stringValue(raw.language), artifact.languageOrFormat]
    .filter(Boolean)
    .join(" ");
  const format = codeFormat(language, artifact.fileName);
  return {
    extension: format.extension,
    mimeType: format.mimeType,
    formatLabel: format.label,
    content: code,
    recordSummary: lineSummary(code),
  };
}

function configurationPayload(
  artifact: CandidateArtifact,
  raw: Record<string, unknown>
): DescriptorPayload | null {
  const code = stringValue(raw.code);
  const format = [stringValue(raw.language), artifact.languageOrFormat]
    .filter(Boolean)
    .join(" ");
  if (code && /ya?ml/i.test(format)) {
    return {
      extension: "yaml",
      mimeType: "application/yaml;charset=utf-8",
      formatLabel: "YAML",
      content: code,
      recordSummary: lineSummary(code),
    };
  }
  if (code && /toml/i.test(format)) {
    return {
      extension: "toml",
      mimeType: "application/toml;charset=utf-8",
      formatLabel: "TOML",
      content: code,
      recordSummary: lineSummary(code),
    };
  }
  if (code && /json/i.test(format)) {
    try {
      return jsonPayload(JSON.parse(code));
    } catch {
      return {
        extension: "txt",
        mimeType: "text/plain;charset=utf-8",
        formatLabel: "Metin",
        content: code,
        recordSummary: lineSummary(code),
      };
    }
  }
  const entries = arrayValue(raw.configurationEntries);
  if (!entries.length) return null;
  return jsonPayload(
    { configurationEntries: entries },
    `${entries.length} kayıt`
  );
}

function documentPayload(artifact: CandidateArtifact): {
  text: string;
  extension: "md" | "txt";
  recordSummary?: string;
} | null {
  if (typeof artifact.content === "string") {
    return artifact.content.trim()
      ? { text: artifact.content, extension: "txt", recordSummary: lineSummary(artifact.content) }
      : null;
  }
  const raw = asRecord(artifact.content);
  if (!raw) return null;
  const sectionSource = Array.isArray(raw.documentSections)
    ? raw.documentSections
    : Array.isArray(raw.sections)
      ? raw.sections
      : [];
  const sections = sectionSource
    .map(asRecord)
    .filter((section): section is Record<string, unknown> => Boolean(section))
    .map((section) => ({
      heading: stringValue(section.heading) ?? stringValue(section.title),
      body:
        stringValue(section.body) ??
        stringValue(section.text) ??
        stringValue(section.markdown) ??
        stringValue(section.content),
    }))
    .filter((section): section is { heading: string | undefined; body: string } =>
      Boolean(section.body?.trim())
    );
  if (sections.length) {
    return {
      text: sections
        .map((section) =>
          [section.heading ? `## ${section.heading}` : "", section.body]
            .filter(Boolean)
            .join("\n\n")
        )
        .join("\n\n"),
      extension: "md",
      recordSummary: `${sections.length} bölüm`,
    };
  }
  const textKeys = [
    "markdown",
    "body",
    "text",
    "note",
    "brief",
    "instructions",
    "instruction",
    "summary",
    "context",
    "customerNote",
    "feedback",
    "message",
    "description",
  ];
  for (const key of textKeys) {
    const value = stringValue(raw[key]);
    if (!value?.trim()) continue;
    return {
      text: value,
      extension: key === "markdown" ? "md" : "txt",
      recordSummary: lineSummary(value),
    };
  }
  const requirements = stringArray(raw.requirements);
  if (requirements.length) {
    return {
      text: requirements.map((item) => `- ${item}`).join("\n"),
      extension: "md",
      recordSummary: `${requirements.length} madde`,
    };
  }
  return null;
}

function structuredPrimaryPayload(
  artifact: CandidateArtifact,
  raw: Record<string, unknown>
): { payload: Record<string, unknown>; recordSummary?: string } | null {
  const candidates: Array<[string, unknown]> = [];
  const add = (key: string) => {
    const value = raw[key];
    if (hasPrimaryValue(value)) candidates.push([key, value]);
  };
  const addFirst = (targetKey: string, ...sourceKeys: string[]) => {
    for (const sourceKey of sourceKeys) {
      const value = raw[sourceKey];
      if (!hasPrimaryValue(value)) continue;
      candidates.push([targetKey, value]);
      return;
    }
  };

  switch (artifact.type) {
    case "observability":
      add("timelineEvents");
      break;
    case "architecture":
      add("architectureComponents");
      break;
    case "testing":
      add("requirements");
      add("testCases");
      break;
    case "ui_ux":
      add("component");
      add("states");
      add("fields");
      break;
    case "data":
      add("fields");
      add("requirements");
      break;
    case "screen_mock":
      add("device");
      add("screenName");
      add("context");
      add("visibleElements");
      add("states");
      add("accessibilityNotes");
      add("microcopyNotes");
      break;
    case "wireframe_cards":
      add("screenName");
      add("layoutBlocks");
      add("hierarchyNotes");
      add("frictionPoints");
      break;
    case "flow_map":
      addFirst("steps", "steps", "flowSteps");
      addFirst("edges", "edges", "flowEdges");
      add("branchStates");
      add("breakpoints");
      add("platformDifferences");
      break;
    case "state_cards":
      add("cards");
      break;
    case "component_audit":
      add("componentName");
      add("currentVariants");
      add("inconsistency");
      add("accessibilityImpact");
      add("reuseRule");
      break;
    case "accessibility_issue_cards":
      addFirst("issues", "issues", "accessibilityIssues");
      break;
    case "decision_board":
      add("decision");
      add("options");
      add("tradeOffs");
      break;
    case "ai_ml":
      add("aiMlExamples");
      add("turns");
      add("responses");
      break;
    case "device_system":
      add("states");
      add("fields");
      break;
    case "security":
      add("requirements");
      add("notes");
      break;
    default:
      break;
  }
  if (!candidates.length) return null;
  const payload = Object.fromEntries(candidates);
  const firstArray = candidates.find(([, value]) => Array.isArray(value));
  return {
    payload,
    recordSummary: firstArray
      ? `${(firstArray[1] as unknown[]).length} kayıt`
      : undefined,
  };
}

function candidateArtifactFileName(
  artifact: CandidateArtifact,
  extension: string
) {
  const source =
    artifact.fileName?.trim() ||
    artifact.title?.trim() ||
    artifact.subtype?.trim() ||
    `artifact-${artifact.id}`;
  const basename = source
    .split(/[\\/]/)
    .pop()
    ?.replace(/[\u0000-\u001f\u007f]/g, "")
    .trim() ?? "";
  let withoutExtension = basename;
  while (/\.[a-z0-9]{1,10}$/i.test(withoutExtension)) {
    withoutExtension = withoutExtension.replace(/\.[a-z0-9]{1,10}$/i, "");
  }
  const safeBase = slugifyFilePart(withoutExtension) ||
    slugifyFilePart(artifact.subtype) ||
    slugifyFilePart(`artifact-${artifact.id}`) ||
    "artifact";
  return `${safeBase}.${extension.replace(/^\.+/, "")}`;
}

function slugifyFilePart(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

function codeFormat(language: string, fileName?: string) {
  const value = `${language} ${fileName ?? ""}`.toLocaleLowerCase("en-US");
  if (/\btsx\b|\.tsx\b/.test(value)) return codeType("tsx", "TypeScript TSX", "text/tsx");
  if (/\btypescript\b|\.ts\b/.test(value)) return codeType("ts", "TypeScript", "text/typescript");
  if (/\bjsx\b|\.jsx\b/.test(value)) return codeType("jsx", "JavaScript JSX", "text/jsx");
  if (/\bjavascript\b|\.js\b/.test(value)) return codeType("js", "JavaScript", "text/javascript");
  if (/\bpython\b|\.py\b/.test(value)) return codeType("py", "Python", "text/x-python");
  if (/\bsql\b|\.sql\b/.test(value)) return codeType("sql", "SQL", "application/sql");
  if (/\bhtml\b|\.html\b/.test(value)) return codeType("html", "HTML", "text/html");
  if (/\bcss\b|\.css\b/.test(value)) return codeType("css", "CSS", "text/css");
  return codeType("txt", "Metin", "text/plain");
}

function codeType(extension: string, label: string, mimeType: string) {
  return { extension, label, mimeType: `${mimeType};charset=utf-8` };
}

function jsonPayload(
  value: unknown,
  recordSummary?: string
): DescriptorPayload {
  return {
    extension: "json",
    mimeType: "application/json;charset=utf-8",
    formatLabel: "JSON",
    content: `${JSON.stringify(value, null, 2)}\n`,
    recordSummary,
  };
}

function csvEscape(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function lineSummary(value: string) {
  if (!value) return undefined;
  return `${value.split(/\r\n|\r|\n/).length} satır`;
}

function isInlineTextArtifact(artifact: CandidateArtifact) {
  const presentation =
    resolveCandidateArtifactPresentationContract(artifact.type);
  if (
    presentation?.preview.rendererCapability !==
    "inline_text_or_content_shape"
  ) {
    return false;
  }
  if (artifact.type === "document") return true;
  if (artifact.type === "ai_ml") {
    return asRecord(artifact.content)?.kind === "document";
  }
  return (
    artifact.type === "product_research" &&
    /note|brief|meeting|requirement|not|brif|toplanti|gereksinim/i.test(
      artifact.subtype
    )
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function arrayValue(value: unknown) {
  return Array.isArray(value) ? value : [];
}

function isNullableString(value: unknown): value is string | null | undefined {
  return value === null || value === undefined || typeof value === "string";
}

function hasPrimaryValue(value: unknown) {
  if (value === null || value === undefined || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}
