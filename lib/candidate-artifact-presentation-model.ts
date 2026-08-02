import {
  candidateArtifactDownloadDescriptor,
  candidateArtifactInlineText,
  isCandidateArtifactDownloadFirst,
  resolveCandidateArtifactPresentationContract,
  type CandidateArtifactDownloadDescriptor,
} from "@/lib/candidate-artifact-download";
import type {
  CandidateArtifactDto,
  CandidateScenarioWorkPackDto,
} from "@/lib/candidate-scenario-package.types";

type CandidateArtifact = CandidateArtifactDto;

export type CandidateArtifactNotePreview = {
  markdown?: string;
  sections: Array<{ heading?: string; body: string }>;
  rows: Array<{ label: string; value: string }>;
};

export type CandidateReproObservationPreview = {
  observationId: string;
  input: string | null;
  steps: string[];
  observedBehavior: string;
  environment: string | null;
  expectedBehavior: string | null;
  sourceRef: string | null;
  notes: string | null;
};

export type CandidateArtifactTablePreview = {
  tableName?: string;
  description?: string;
  columns: Array<{
    name: string;
    type?: string;
    nullable?: boolean;
    description?: string;
  }>;
  rows: Array<Record<string, unknown>>;
};

export type CandidateArtifactApiPreview = {
  method?: string;
  path?: string;
  request?: unknown;
  successResponse?: unknown;
  errorResponse?: unknown;
};

export type CandidateVisualArtifactPreview =
  | {
      kind: "screen_mock";
      device?: string;
      screenName?: string;
      context?: string;
      visibleElements: string[];
      states: Array<{
        state?: string;
        behavior?: string;
        trigger?: string | null;
      }>;
      annotations: string[];
      problems: string[];
      accessibilityNotes: string[];
      microcopyNotes: string[];
    }
  | {
      kind: "wireframe_cards";
      screenName?: string;
      layoutBlocks: string[];
      hierarchyNotes: string[];
      frictionPoints: string[];
      proposedFocusAreas: string[];
    }
  | {
      kind: "flow_map";
      steps: string[];
      edges: string[];
      branchStates: string[];
      breakpoints: string[];
      platformDifferences: string[];
    }
  | {
      kind: "state_cards";
      cards: Array<{
        stateName: string;
        platform?: string;
        currentBehavior: string;
        issue?: string;
        userImpact?: string;
        designDecisionNeeded?: string;
      }>;
    }
  | {
      kind: "component_audit";
      componentName: string;
      currentVariants: string[];
      inconsistency?: string;
      designSystemDecision?: string;
      accessibilityImpact?: string;
      reuseRule?: string;
    }
  | {
      kind: "accessibility_issue_cards";
      issues: Array<{
        issue?: string;
        affectedScreen?: string;
        evidence?: string;
        userImpact?: string;
        proposedFix?: string;
        severity?: string;
      }>;
    }
  | {
      kind: "decision_board";
      decision?: string;
      options: string[];
      tradeOffs: string[];
      recommendedDirection?: string;
      rationale?: string;
    };

export type CandidateArtifactPreview =
  | {
      state: "rendered";
      renderer:
        | "repro_observation"
        | "visual"
        | "table"
        | "api"
        | "code"
        | "response_pair"
        | "conversation"
        | "document"
        | "note";
      reason: null;
      semanticLabels: string[];
      data: unknown;
    }
  | {
      state: "suppressed";
      renderer: null;
      reason: "download_first" | "download_only";
      semanticLabels: [];
      data: null;
    }
  | {
      state: "empty";
      renderer: null;
      reason: "no_supported_preview";
      semanticLabels: [];
      data: null;
    };

export type CandidateArtifactPresentationModel = {
  display: {
    title: string;
    description: string;
    typeLabel: string;
    metadata: {
      languageOrFormat: string;
      evidenceTier: "core" | "supporting";
      downloadable: boolean;
    };
  };
  preview: CandidateArtifactPreview;
  download: CandidateArtifactDownloadDescriptor | null;
};

export function buildCandidateArtifactPresentationModel(
  artifact: CandidateArtifact
): CandidateArtifactPresentationModel {
  if (!isCandidateVisibleMaterial(artifact)) {
    throw new Error("Candidate presentation requires a candidate-visible artifact.");
  }
  const presentation =
    resolveCandidateArtifactPresentationContract(artifact.type);
  if (!presentation) {
    throw new Error(`Unknown candidate artifact type: ${String(artifact.type)}`);
  }
  const descriptor = candidateArtifactDownloadDescriptor(artifact);
  const downloadFirst =
    presentation.preview.suppressedWhenDownloadFirst === true &&
    isCandidateArtifactDownloadFirst(artifact);
  const preview = downloadFirst
    ? suppressedPreview("download_first")
    : resolveCandidateArtifactPreview(
        artifact,
        presentation.preview.rendererCapability,
        descriptor
      );
  return {
    display: {
      title: candidateArtifactTitle(artifact),
      description: artifact.description,
      typeLabel: candidateArtifactBadgeLabel(artifact),
      metadata: {
        languageOrFormat: artifact.languageOrFormat,
        evidenceTier: artifact.evidenceTier ?? "core",
        downloadable: artifact.downloadable,
      },
    },
    preview,
    download: descriptor,
  };
}

export function candidateVisibleArtifacts(
  dataPack: CandidateScenarioWorkPackDto
) {
  return dataPack.artifacts.filter(isCandidateVisibleMaterial);
}

export function candidateArtifactsInPresentationOrder(
  dataPack: CandidateScenarioWorkPackDto
) {
  const visible = candidateVisibleArtifacts(dataPack);
  return [
    ...visible.filter((artifact) => artifact.evidenceTier !== "supporting"),
    ...visible.filter((artifact) => artifact.evidenceTier === "supporting"),
  ];
}

export function isCandidateVisibleMaterial(
  artifact: CandidateArtifact
): artifact is CandidateArtifact {
  return artifact.candidateVisible === true;
}

export function passiveSyntheticDataNotice(value: string) {
  const normalized = value.trim();
  if (!normalized) {
    return "Bu senaryodaki veriler anonimleştirilmiş/sentetiktir.";
  }
  if (/anonim|sentetik|synthetic/i.test(normalized)) return normalized;
  return "Bu senaryodaki veriler anonimleştirilmiş/sentetiktir.";
}

function resolveCandidateArtifactPreview(
  artifact: CandidateArtifact,
  capability: string,
  descriptor: CandidateArtifactDownloadDescriptor | null
): CandidateArtifactPreview {
  const allowsContentShapeFallback = capability === "content_shape_or_empty";
  const allowsInlineContent = capability === "inline_text_or_content_shape";
  const repro =
    capability === "typed_repro_observation"
      ? artifactReproObservationContent(artifact)
      : null;
  if (repro) return renderedPreview("repro_observation", repro);

  const visual =
    capability === "typed_visual" || allowsContentShapeFallback
      ? artifactVisualContent(artifact)
      : null;
  if (visual) return renderedPreview("visual", visual);

  const table =
    capability === "typed_table" || allowsContentShapeFallback
      ? artifactTableContent(artifact)
      : null;
  if (table) return renderedPreview("table", table);

  const api =
    capability === "typed_api" || allowsContentShapeFallback
      ? artifactApiContent(artifact)
      : null;
  if (api) return renderedPreview("api", api);

  const code =
    capability === "typed_code" || allowsContentShapeFallback
      ? artifactCodeContent(artifact)
      : null;
  if (code) return renderedPreview("code", code);

  const responsePair =
    allowsInlineContent || allowsContentShapeFallback
      ? artifactResponsePairContent(artifact)
      : null;
  if (responsePair) return renderedPreview("response_pair", responsePair);

  const conversation =
    allowsInlineContent || allowsContentShapeFallback
      ? artifactConversationContent(artifact)
      : null;
  if (conversation) return renderedPreview("conversation", conversation);

  const inlineText = candidateArtifactInlineText(artifact);
  const document =
    allowsInlineContent || allowsContentShapeFallback
      ? artifactDocumentContent(artifact)
      : null;
  if (inlineText && document) return renderedPreview("document", document);

  const note =
    allowsInlineContent || allowsContentShapeFallback
      ? artifactNoteContent(artifact)
      : null;
  if (inlineText && note) return renderedPreview("note", note);

  return descriptor
    ? suppressedPreview("download_only")
    : {
        state: "empty",
        renderer: null,
        reason: "no_supported_preview",
        semanticLabels: [],
        data: null,
      };
}

function renderedPreview(
  renderer: CandidateArtifactPreview["renderer"],
  data: unknown
): CandidateArtifactPreview {
  if (!renderer) {
    throw new Error("Candidate preview renderer is required.");
  }
  return {
    state: "rendered",
    renderer,
    reason: null,
    semanticLabels: previewSemanticLabels(renderer, data),
    data,
  };
}

function previewSemanticLabels(
  renderer: Exclude<CandidateArtifactPreview["renderer"], null>,
  data: unknown
) {
  if (renderer === "repro_observation") {
    const observations = data as CandidateReproObservationPreview[];
    return uniqueStrings([
      ...(observations.some((item) => item.input) ? ["Girdi"] : []),
      "Gözlenen davranış",
      ...(observations.some((item) => item.environment) ? ["Ortam"] : []),
      ...(observations.some((item) => item.expectedBehavior)
        ? ["Genel beklenen davranış"]
        : []),
      ...(observations.some((item) => item.notes) ? ["Not"] : []),
    ]);
  }
  if (renderer === "visual") {
    return visualSemanticLabels(data as CandidateVisualArtifactPreview);
  }
  if (renderer === "table") {
    const table = data as CandidateArtifactTablePreview;
    return table.columns.length
      ? ["Veri açıklamasını göster", "Kolon", "Tip", "Null", "Açıklama"]
      : [];
  }
  if (renderer === "api") {
    const api = data as CandidateArtifactApiPreview;
    return [
      ...(hasObjectSummaryValue(api.request) ? ["İstek"] : []),
      ...(hasObjectSummaryValue(api.successResponse)
        ? ["Başarılı yanıt"]
        : []),
      ...(hasObjectSummaryValue(api.errorResponse) ? ["Hata yanıtı"] : []),
    ];
  }
  if (renderer === "response_pair") {
    const responsePair = data as {
      prompt?: string;
      responses: Array<{ label?: string; message?: string }>;
    };
    return [
      ...(responsePair.prompt ? ["Kullanıcı sorusu"] : []),
      ...responsePair.responses
        .filter((response) => response.message?.trim())
        .map(
          (response, index) =>
            response.label ?? `Yanıt ${String.fromCharCode(65 + index)}`
        ),
    ];
  }
  if (renderer === "document") {
    const document = data as {
      documentSections: Array<{ heading?: string; body?: string }>;
    };
    return document.documentSections
      .filter((section) => section.body?.trim())
      .map((section, index) => section.heading ?? `Not ${index + 1}`);
  }
  if (renderer === "note") {
    const note = data as CandidateArtifactNotePreview;
    return [
      ...note.sections
        .filter((section) => section.body.trim())
        .flatMap((section) => (section.heading ? [section.heading] : [])),
      ...note.rows.map((row) => row.label),
    ];
  }
  return [];
}

function visualSemanticLabels(visual: CandidateVisualArtifactPreview) {
  if (visual.kind === "screen_mock") {
    return [
      ...(visual.annotations.length || visual.microcopyNotes.length
        ? ["Notlar"]
        : []),
      ...(visual.problems.length ? ["Sorunlar"] : []),
      ...(visual.accessibilityNotes.length ? ["Erişilebilirlik"] : []),
    ];
  }
  if (visual.kind === "flow_map") {
    return [
      ...(visual.branchStates.length ? ["Dallanma"] : []),
      ...(visual.edges.length ? ["Kopma noktası"] : []),
      ...(visual.breakpoints.length || visual.platformDifferences.length
        ? ["Platform farkı"]
        : []),
    ];
  }
  if (visual.kind === "wireframe_cards") {
    return [
      ...(visual.layoutBlocks.length
        ? [visual.screenName ?? "Wireframe"]
        : []),
      ...(visual.hierarchyNotes.length ? ["Hiyerarşi"] : []),
      ...(visual.frictionPoints.length ? ["Sürtünme"] : []),
      ...(visual.proposedFocusAreas.length ? ["Odak alanı"] : []),
    ];
  }
  if (visual.kind === "component_audit") {
    return [
      ...(visual.currentVariants.length ? [visual.componentName] : []),
      ...(visual.inconsistency ? ["Tutarsızlık"] : []),
      ...(visual.designSystemDecision ? ["Tasarım sistemi kararı"] : []),
      ...(visual.accessibilityImpact ? ["Erişilebilirlik etkisi"] : []),
      ...(visual.reuseRule ? ["Yeniden kullanım kuralı"] : []),
    ];
  }
  if (visual.kind === "decision_board") {
    return [
      ...(visual.decision ? ["Karar"] : []),
      ...(visual.options.length ? ["Seçenekler"] : []),
      ...(visual.tradeOffs.length ? ["Trade-off"] : []),
      ...(visual.recommendedDirection ? ["Önerilen yön"] : []),
      ...(visual.rationale ? ["Gerekçe"] : []),
    ];
  }
  return [];
}

function hasObjectSummaryValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return Boolean(value.trim());
  if (typeof value !== "object") return true;
  if (Array.isArray(value)) return value.length > 0;
  return Object.values(value).some((item) => hasObjectSummaryValue(item));
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values));
}

function suppressedPreview(
  reason: "download_first" | "download_only"
): CandidateArtifactPreview {
  return {
    state: "suppressed",
    renderer: null,
    reason,
    semanticLabels: [],
    data: null,
  };
}

function candidateArtifactTitle(artifact: CandidateArtifact) {
  const title = artifact.title
    .replace(/\bjson\b/gi, "")
    .replace(/\bcsv\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const normalized = normalizeCandidateMaterialText(title);
  if (/ece.?den gelen kisa is baglami/i.test(normalized)) {
    return "Kısa iş bağlamı";
  }
  if (/musteri notu/i.test(normalized)) {
    return "Müşteri geri bildirimi";
  }
  return title || artifactDisplayLabel(artifact);
}

function candidateArtifactBadgeLabel(artifact: CandidateArtifact) {
  const label = artifactDisplayLabel(artifact);
  if (
    /degerlendirme notu|rubrik|json/i.test(
      normalizeCandidateMaterialText(label)
    )
  ) {
    return "Ek bilgi";
  }
  return label;
}

function artifactDisplayLabel(artifact: CandidateArtifact) {
  const subtype = artifact.subtype.toLocaleLowerCase("tr-TR");
  if (artifact.type === "ai_ml" || artifact.type === "document") {
    if (/response_pair|comparison|karşılaştır|karsilastir/.test(subtype)) {
      return "Karşılaştırma materyali";
    }
    if (/conversation|transcript|chatbot/.test(subtype)) {
      return "Konuşma materyali";
    }
    if (/rubric|rubrik|quality/.test(subtype)) return "Kısa rubrik";
    if (/taxonomy|taksonomi|issue/.test(subtype)) {
      return "Sorun türleri taksonomisi";
    }
    if (/instruction|yönerge|yonerge/.test(subtype)) {
      return "Değerlendirme yönergesi";
    }
    if (/evaluation|feedback|note/.test(subtype)) {
      return "Değerlendirme notu";
    }
  }
  const labels: Record<string, string> = {
    screen_mock: "Ekran mock'u",
    wireframe_cards: "Wireframe kartları",
    flow_map: "Akış haritası",
    state_cards: "Durum kartları",
    component_audit: "Bileşen denetimi",
    accessibility_issue_cards: "Erişilebilirlik kartları",
    decision_board: "Karar panosu",
    data: "Örnek veri",
    database: "Veri modeli",
    code: /frontend|adapter|typescript|ui|map|terrain|layer/i.test(subtype)
      ? "Frontend adapter"
      : "Kod / adapter",
    api: "API sözleşmesi",
    observability: "Log ve metrik",
    infrastructure: "Yapılandırma",
    ui_ux: "UI durumları",
    repro_observation: "Yeniden üretim gözlemleri",
    existing_test_case: "Mevcut test kanıtı",
    testing: "Test senaryoları",
    architecture: "Sistem akışı",
    product_research: "Ürün sinyalleri",
    security: "Güvenlik bulgusu",
    ai_ml: "Model değerlendirme",
    device_system: "Cihaz telemetrisi",
    document: "Teknik not",
  };
  return labels[artifact.type] ?? artifact.title;
}

function artifactNoteContent(
  artifact: CandidateArtifact
): CandidateArtifactNotePreview | null {
  const content = artifact.content;
  if (typeof content === "string") {
    const markdown = cleanCandidateBlockText(content);
    return markdown ? { markdown, sections: [], rows: [] } : null;
  }
  if (!isRecord(content)) return null;
  const sections = noteSectionsFromContent(content);
  const markdown = markdownFromContent(content);
  const rows = noteRowsFromContent(content);
  if (!markdown && sections.length === 0 && rows.length === 0) return null;
  return { markdown, sections, rows };
}

function noteSectionsFromContent(raw: Record<string, unknown>) {
  const source = Array.isArray(raw.documentSections)
    ? raw.documentSections
    : Array.isArray(raw.sections)
      ? raw.sections
      : [];
  return source
    .filter(isRecord)
    .map((section) => ({
      heading:
        typeof section.heading === "string"
          ? section.heading
          : typeof section.title === "string"
            ? section.title
            : undefined,
      body:
        typeof section.body === "string"
          ? section.body
          : typeof section.text === "string"
            ? section.text
            : typeof section.markdown === "string"
              ? section.markdown
              : typeof section.content === "string"
                ? section.content
                : "",
    }))
    .map((section) => ({
      ...section,
      body: cleanCandidateBlockText(section.body),
    }))
    .filter((section) => Boolean(section.body));
}

function markdownFromContent(raw: Record<string, unknown>) {
  for (const key of [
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
  ]) {
    const value = raw[key];
    if (typeof value !== "string") continue;
    const cleaned = cleanCandidateBlockText(value);
    if (cleaned) return cleaned;
  }
  return undefined;
}

function noteRowsFromContent(raw: Record<string, unknown>) {
  const rows: Array<{ label: string; value: string }> = [];
  const seen = new Set<string>();
  for (const [key, value] of Object.entries(raw)) {
    if (isEvaluatorOnlyArtifactKey(key) || isStructuralArtifactKey(key)) {
      continue;
    }
    const rendered = noteRowValue(value);
    if (!rendered) continue;
    const label = friendlyNoteKeyLabel(key);
    const dedupeKey = `${label}:${rendered}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    rows.push({ label, value: rendered });
  }
  return rows;
}

function isStructuralArtifactKey(key: string) {
  return [
    "kind",
    "code",
    "content",
    "fileName",
    "filename",
    "codeFilename",
    "language",
    "format",
    "languageOrFormat",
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
    "documentSections",
    "sections",
    "columns",
    "rows",
    "turns",
    "responses",
    "cards",
    "states",
    "request",
    "successResponse",
    "errorResponse",
  ].includes(key);
}

function isEvaluatorOnlyArtifactKey(key: string) {
  return /expectedFindings|hiddenEvaluator|strongSignals|weakSignals|scoringRubric|recommendedDirection|rationale|scenarioDataPackEvaluationJson|answerKey|expectedAnswer|rubric|evaluator/i.test(
    key
  );
}

function noteRowValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return cleanCandidateBlockText(value);
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (!Array.isArray(value)) return "";
  const items = value
    .map((item) =>
      typeof item === "string" ||
      typeof item === "number" ||
      typeof item === "boolean"
        ? cleanCandidateBlockText(String(item))
        : ""
    )
    .filter(Boolean);
  return items.length ? items.map((item) => `- ${item}`).join("\n") : "";
}

function friendlyNoteKeyLabel(key: string) {
  const labels: Record<string, string> = {
    prompt: "Yönerge",
    responseMode: "Yanıt biçimi",
    task: "Görev",
    expectedDeliverables: "Beklenen çıktı",
    checklist: "Kontrol listesi",
    acceptanceCriteria: "Kabul ölçütleri",
    qualityNotes: "Kalite notları",
    title: "Başlık",
    type: "Tür",
    subtype: "Alt tür",
  };
  return (
    labels[key] ??
    key
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function cleanCandidateBlockText(value: string) {
  const trimmed = value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
  if (!trimmed) return "";
  if (
    /^(null|undefined|n\/a|na|empty|unavailable|candidate_hidden)$/i.test(
      trimmed
    )
  ) {
    return "";
  }
  if (/^\{[\s\S]*\}$/.test(trimmed) || /^\[[\s\S]*\]$/.test(trimmed)) {
    return "";
  }
  return trimmed;
}

function normalizeCandidateMaterialText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function artifactReproObservationContent(
  artifact: CandidateArtifact
): CandidateReproObservationPreview[] | null {
  if (artifact.type !== "repro_observation" || !isRecord(artifact.content)) {
    return null;
  }
  if (
    artifact.content.kind !== "repro_observation" ||
    !Array.isArray(artifact.content.reproObservations)
  ) {
    return null;
  }
  const observations = artifact.content.reproObservations.flatMap((value) => {
    if (
      !isRecord(value) ||
      typeof value.observationId !== "string" ||
      !value.observationId.trim() ||
      typeof value.observedBehavior !== "string" ||
      !value.observedBehavior.trim()
    ) {
      return [];
    }
    const steps = stringArray(value.steps).filter((step) => step.trim());
    if (steps.length === 0) return [];
    return [
      {
        observationId: value.observationId,
        input: typeof value.input === "string" ? value.input : null,
        steps,
        observedBehavior: value.observedBehavior,
        environment:
          typeof value.environment === "string" ? value.environment : null,
        expectedBehavior:
          typeof value.expectedBehavior === "string"
            ? value.expectedBehavior
            : null,
        sourceRef: typeof value.sourceRef === "string" ? value.sourceRef : null,
        notes: typeof value.notes === "string" ? value.notes : null,
      },
    ];
  });
  return observations.length > 0 ? observations : null;
}

function artifactVisualContent(
  artifact: CandidateArtifact
): CandidateVisualArtifactPreview | null {
  if (!isRecord(artifact.content)) return null;
  const raw = artifact.content;
  const kind = typeof raw.kind === "string" ? raw.kind : artifact.type;
  if (kind === "screen_mock") {
    return {
      kind,
      device: stringOrUndefined(raw.device),
      screenName: stringOrUndefined(raw.screenName),
      context: stringOrUndefined(raw.context),
      visibleElements: stringArray(raw.visibleElements),
      states: Array.isArray(raw.states)
        ? raw.states.filter(isRecord).map((state) => ({
            state: stringOrUndefined(state.state),
            behavior: stringOrUndefined(state.behavior),
            trigger: typeof state.trigger === "string" ? state.trigger : null,
          }))
        : [],
      annotations: stringArray(raw.annotations),
      problems: stringArray(raw.problems),
      accessibilityNotes: stringArray(raw.accessibilityNotes),
      microcopyNotes: stringArray(raw.microcopyNotes),
    };
  }
  if (kind === "wireframe_cards") {
    return {
      kind,
      screenName: stringOrUndefined(raw.screenName),
      layoutBlocks: stringArray(raw.layoutBlocks),
      hierarchyNotes: stringArray(raw.hierarchyNotes),
      frictionPoints: stringArray(raw.frictionPoints),
      proposedFocusAreas: stringArray(raw.proposedFocusAreas),
    };
  }
  if (kind === "flow_map") {
    return {
      kind,
      steps: stringArray(raw.steps),
      edges: stringArray(raw.edges),
      branchStates: stringArray(raw.branchStates),
      breakpoints: stringArray(raw.breakpoints),
      platformDifferences: stringArray(raw.platformDifferences),
    };
  }
  if (kind === "state_cards") {
    const cards = Array.isArray(raw.cards) ? raw.cards : [];
    return {
      kind,
      cards: cards.filter(isRecord).map((card) => ({
        stateName: String(card.stateName ?? "State"),
        platform: stringOrUndefined(card.platform),
        currentBehavior: String(card.currentBehavior ?? ""),
        issue: stringOrUndefined(card.issue),
        userImpact: stringOrUndefined(card.userImpact),
        designDecisionNeeded: stringOrUndefined(card.designDecisionNeeded),
      })),
    };
  }
  if (kind === "component_audit") {
    return {
      kind,
      componentName: String(raw.componentName ?? artifact.title),
      currentVariants: stringArray(raw.currentVariants),
      inconsistency: stringOrUndefined(raw.inconsistency),
      designSystemDecision: stringOrUndefined(raw.designSystemDecision),
      accessibilityImpact: stringOrUndefined(raw.accessibilityImpact),
      reuseRule: stringOrUndefined(raw.reuseRule),
    };
  }
  if (kind === "accessibility_issue_cards") {
    const issues = Array.isArray(raw.issues) ? raw.issues : [];
    return {
      kind,
      issues: issues.filter(isRecord).map((issue) => ({
        issue: stringOrUndefined(issue.issue),
        affectedScreen: stringOrUndefined(issue.affectedScreen),
        evidence: stringOrUndefined(issue.evidence),
        userImpact: stringOrUndefined(issue.userImpact),
        proposedFix: stringOrUndefined(issue.proposedFix),
        severity: stringOrUndefined(issue.severity),
      })),
    };
  }
  if (kind === "decision_board") {
    return {
      kind,
      decision: stringOrUndefined(raw.decision),
      options: stringArray(raw.options),
      tradeOffs: stringArray(raw.tradeOffs),
      recommendedDirection: stringOrUndefined(raw.recommendedDirection),
      rationale: stringOrUndefined(raw.rationale),
    };
  }
  return null;
}

function artifactTableContent(
  artifact: CandidateArtifact
): CandidateArtifactTablePreview | null {
  if (!isRecord(artifact.content)) return null;
  const raw = artifact.content;
  if (!Array.isArray(raw.columns) || !Array.isArray(raw.rows)) return null;
  if (raw.columns.length === 0 && raw.rows.length === 0) return null;
  if (
    !["data", "database"].includes(artifact.type) &&
    raw.rows.length === 0
  ) {
    return null;
  }
  return raw as CandidateArtifactTablePreview;
}

function artifactApiContent(
  artifact: CandidateArtifact
): CandidateArtifactApiPreview | null {
  if (!isRecord(artifact.content)) return null;
  const raw = artifact.content;
  if (typeof raw.path !== "string" && typeof raw.method !== "string") {
    return null;
  }
  return raw as CandidateArtifactApiPreview;
}

function artifactCodeContent(artifact: CandidateArtifact) {
  if (!isRecord(artifact.content) || typeof artifact.content.code !== "string") {
    return null;
  }
  const code = artifact.content.code.trim();
  if (!code || !isRenderableCodeArtifact(artifact, artifact.content)) {
    return null;
  }
  return { fileName: artifactCodeFileName(artifact.content), code };
}

function isRenderableCodeArtifact(
  artifact: CandidateArtifact,
  raw: Record<string, unknown>
) {
  const fileName = artifactCodeFileName(raw);
  const format = [
    artifact.languageOrFormat,
    raw.language,
    raw.format,
    raw.codeLanguage,
    raw.kind,
  ]
    .filter((value): value is string => typeof value === "string")
    .join(" ");
  const identity = normalizeCandidateMaterialText(
    [artifact.type, artifact.subtype, artifact.title, fileName, format].join(" ")
  );
  const hasCodeType =
    artifact.type === "code" ||
    /\b(code|source code|source|adapter|component|page|service logic)\b/.test(
      identity
    );
  const hasCodeFile = Boolean(
    fileName &&
      /\.(tsx?|jsx?|css|scss|sql|py|java|go|rs|php|rb|yaml|yml|json)$/i.test(
        fileName
      )
  );
  const hasCodeFormat =
    /typescript|javascript|tsx|jsx|css|sql|python|java|go|rust|yaml|source|code/i.test(
      format
    );
  if (
    isDocumentLikeArtifact(artifact) &&
    !hasCodeFile &&
    artifact.type !== "code"
  ) {
    return false;
  }
  return hasCodeType || hasCodeFile || hasCodeFormat;
}

function artifactCodeFileName(raw: Record<string, unknown>) {
  for (const key of ["fileName", "filename", "codeFilename"]) {
    const value = raw[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function isDocumentLikeArtifact(artifact: CandidateArtifact) {
  const identity = normalizeCandidateMaterialText(
    [
      artifact.type,
      artifact.subtype,
      artifact.title,
      artifact.description,
      artifact.languageOrFormat,
    ].join(" ")
  );
  return /\b(document|technical note|note|brief|instruction|checklist|decision note|quality note|review brief|task note|text|markdown|dokuman|teknik not|not|brif|yonerge|kontrol listesi|kalite notu)\b/.test(
    identity
  );
}

function artifactResponsePairContent(artifact: CandidateArtifact) {
  if (
    !isRecord(artifact.content) ||
    artifact.content.kind !== "response_pair" ||
    !Array.isArray(artifact.content.responses)
  ) {
    return null;
  }
  return {
    prompt:
      typeof artifact.content.prompt === "string"
        ? artifact.content.prompt
        : undefined,
    responses: artifact.content.responses
      .filter(isRecord)
      .map((response, index) => ({
        label:
          typeof response.label === "string"
            ? response.label
            : `Yanıt ${String.fromCharCode(65 + index)}`,
        speaker:
          typeof response.speaker === "string" &&
          !/^user$/i.test(response.speaker)
            ? response.speaker
            : "Chatbot",
        message:
          typeof response.message === "string"
            ? response.message
            : typeof response.text === "string"
              ? response.text
              : "",
      })),
  };
}

function artifactConversationContent(artifact: CandidateArtifact) {
  if (!isRecord(artifact.content) || !Array.isArray(artifact.content.turns)) {
    return null;
  }
  return {
    turns: artifact.content.turns.filter(isRecord).map((turn) => ({
      turn_id: typeof turn.turn_id === "string" ? turn.turn_id : undefined,
      speaker: typeof turn.speaker === "string" ? turn.speaker : undefined,
      message: typeof turn.message === "string" ? turn.message : undefined,
      expected_review_focus:
        typeof turn.expected_review_focus === "string"
          ? turn.expected_review_focus
          : undefined,
    })),
    expectedReviewFocus: Array.isArray(artifact.content.expectedReviewFocus)
      ? artifact.content.expectedReviewFocus.filter(
          (item): item is string => typeof item === "string"
        )
      : undefined,
  };
}

export function artifactDocumentContent(artifact: CandidateArtifact) {
  if (!isRecord(artifact.content)) return null;
  const source = Array.isArray(artifact.content.documentSections)
    ? artifact.content.documentSections
    : Array.isArray(artifact.content.sections)
      ? artifact.content.sections
      : null;
  if (!source) return null;
  const documentSections = source
    .filter(isRecord)
    .map((section) => ({
      heading:
        typeof section.heading === "string"
          ? section.heading
          : typeof section.title === "string"
            ? section.title
            : undefined,
      body:
        typeof section.body === "string"
          ? cleanCandidateBlockText(section.body)
          : typeof section.text === "string"
            ? cleanCandidateBlockText(section.text)
            : typeof section.markdown === "string"
              ? cleanCandidateBlockText(section.markdown)
              : typeof section.content === "string"
                ? cleanCandidateBlockText(section.content)
                : undefined,
    }))
    .filter((section) => Boolean(section.body));
  return documentSections.length ? { documentSections } : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function stringOrUndefined(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
