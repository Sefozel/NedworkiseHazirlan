import type { ScenarioDataPackBuildInput } from "@/lib/scenario-work-pack";
import {
  extractWorkActivity,
  type WorkActivityExtraction,
} from "@/lib/work-sample/work-activity-extractor";
import {
  recommendWorkSampleFormats,
  WORK_SAMPLE_FORMAT_MATRIX_VERSION,
  type CreativeArtifactType,
  type WorkSampleFormatRecommendation,
} from "@/lib/work-sample/work-sample-format-matrix";

export const CREATIVE_WORK_SAMPLE_PLANNER_VERSION =
  "creative-work-sample-planner-v2" as const;

export type CreativeArtifactPlan = {
  id: string;
  artifactType: CreativeArtifactType;
  title: string;
  purpose: string;
  candidateValue: string;
  required: boolean;
  priority: number;
  source: "role_matrix" | "sector_matrix" | "job_evidence" | "fallback";
};

export type CreativeWorkSamplePlan = {
  version: typeof CREATIVE_WORK_SAMPLE_PLANNER_VERSION;
  matrixVersion: typeof WORK_SAMPLE_FORMAT_MATRIX_VERSION;
  extraction: WorkActivityExtraction;
  recommendation: WorkSampleFormatRecommendation;
  strategy: WorkSampleFormatRecommendation["strategy"];
  scenarioFormats: string[];
  artifacts: CreativeArtifactPlan[];
  forbiddenDomainTerms: string[];
  creativeBrief: string;
  validatorHints: string[];
};

export function buildCreativeWorkSamplePlan(
  inputOrExtraction: ScenarioDataPackBuildInput | WorkActivityExtraction
): CreativeWorkSamplePlan {
  const extraction =
    "version" in inputOrExtraction &&
    inputOrExtraction.version === "work-activity-extractor-v2"
      ? inputOrExtraction
      : extractWorkActivity(inputOrExtraction as ScenarioDataPackBuildInput);
  const recommendation = recommendWorkSampleFormats(extraction);
  const artifactTypes = chooseArtifacts(extraction, recommendation);
  const artifacts = artifactTypes.map((artifactType, index) =>
    artifactPlanFor(artifactType, extraction, index)
  );
  return {
    version: CREATIVE_WORK_SAMPLE_PLANNER_VERSION,
    matrixVersion: WORK_SAMPLE_FORMAT_MATRIX_VERSION,
    extraction,
    recommendation,
    strategy: recommendation.strategy,
    scenarioFormats: recommendation.preferredScenarioFormats.slice(0, 4),
    artifacts,
    forbiddenDomainTerms: extraction.forbiddenDomainTerms,
    creativeBrief: [
      extraction.creativeBrief,
      "Do not reduce every job into a spreadsheet/table.",
      "Generate the structure of the work sample before filling content.",
      "Candidate should feel they are doing a realistic slice of the job.",
    ].join(" "),
    validatorHints: [
      "Benchmark-only or matrix-only concepts cannot become primary material without job evidence.",
      "Tables are acceptable only when the role naturally works with data/table artifacts.",
      "Visual/product/design roles should receive screen, flow, component, state or decision artifacts.",
      "Block only major role mismatch, clear domain leak, unrenderable material or unsolvable work sample.",
    ],
  };
}

function chooseArtifacts(
  extraction: WorkActivityExtraction,
  recommendation: WorkSampleFormatRecommendation
): CreativeArtifactType[] {
  const preferred = recommendation.preferredArtifactTypes.filter(
    (item) => !recommendation.avoidArtifactTypes.includes(item)
  );
  if (extraction.roleFamily === "UX_UI_DESIGN") {
    return ensureMinimumVisualArtifacts(preferred, recommendation.secondaryArtifactTypes);
  }
  if (extraction.roleFamily === "PRODUCT_MANAGEMENT") {
    return unique([
      "decision_board" as CreativeArtifactType,
      "product_research" as CreativeArtifactType,
      ...preferred,
    ]).slice(0, 4);
  }
  if (extraction.roleFamily === "AI_EVALUATION") {
    return ["ai_ml", "document"] as CreativeArtifactType[];
  }
  if (extraction.roleFamily === "UNKNOWN") {
    return ["document", "decision_board"] as CreativeArtifactType[];
  }
  return unique([...preferred, ...recommendation.secondaryArtifactTypes]).slice(0, 5);
}

function ensureMinimumVisualArtifacts(
  preferred: CreativeArtifactType[],
  secondary: CreativeArtifactType[]
): CreativeArtifactType[] {
  const visual = [
    "screen_mock",
    "flow_map",
    "component_audit",
    "accessibility_issue_cards",
    "wireframe_cards",
    "state_cards",
  ] as CreativeArtifactType[];
  const selected = unique([...preferred, ...secondary]).filter((item) =>
    visual.includes(item)
  );
  return selected.length >= 2
    ? selected.slice(0, 5)
    : unique([
        "screen_mock" as CreativeArtifactType,
        "flow_map" as CreativeArtifactType,
        ...selected,
      ]).slice(0, 5);
}

function artifactPlanFor(
  artifactType: CreativeArtifactType,
  extraction: WorkActivityExtraction,
  index: number
): CreativeArtifactPlan {
  const labels: Record<CreativeArtifactType, { title: string; purpose: string; value: string }> = {
    screen_mock: {
      title: "Ekran mock materyali",
      purpose: "Adayın görünür ekran öğeleri, durumlar ve kullanıcı etkisi üzerinden tasarım kararı vermesi.",
      value: "Screen-like context gives the candidate something concrete to inspect.",
    },
    wireframe_cards: {
      title: "Wireframe blok kartları",
      purpose: "Bilgi hiyerarşisi, layout ve odak alanlarını değerlendirmek.",
      value: "Candidate can critique structure without needing a polished visual asset.",
    },
    flow_map: {
      title: "Kullanıcı akışı haritası",
      purpose: "Adımlar, dallanmalar ve kopma noktaları üzerinden akış kararı almak.",
      value: "Flow evidence keeps the task anchored in product behavior.",
    },
    state_cards: {
      title: "Durum kartları",
      purpose: "Default, hata, boş ve başarı durumlarının kararını görünür kılmak.",
      value: "State cards make edge cases explicit.",
    },
    component_audit: {
      title: "Bileşen denetimi",
      purpose: "Tasarım sistemi tutarlılığı, variant ve yeniden kullanım kararını ölçmek.",
      value: "Component evidence fits design-system-heavy roles.",
    },
    accessibility_issue_cards: {
      title: "Erişilebilirlik bulgu kartları",
      purpose: "Adayın kullanıcı etkisi, severity ve düzeltme önceliği kurmasını sağlamak.",
      value: "Accessibility issues are role-relevant and candidate-solvable.",
    },
    decision_board: {
      title: "Karar panosu",
      purpose: "Seçenekleri, trade-offları ve önerilen yönü yapılandırmak.",
      value: "Decision material supports product and senior design reasoning.",
    },
    data: {
      title: "Örnek veri",
      purpose: "Veri, metric veya hesaplama kanıtı sağlamak.",
      value: "Useful when role naturally reasons from tables or metrics.",
    },
    database: {
      title: "Veri modeli",
      purpose: "Persistence ve kayıt tutarlılığı kararlarını ölçmek.",
      value: "Appropriate for backend/full-stack data access tasks.",
    },
    code: {
      title: "Kod materyali",
      purpose: "Implementasyon, debugging veya code review davranışını ölçmek.",
      value: "Technical artifact for engineering roles.",
    },
    api: {
      title: "API sözleşmesi",
      purpose: "Request/response, validation ve error handling kararlarını ölçmek.",
      value: "Technical contract for backend/full-stack roles.",
    },
    observability: {
      title: "Log ve metrik",
      purpose: "Operasyonel teşhis ve incident yanıtı ölçmek.",
      value: "Appropriate for SRE/support contexts.",
    },
    infrastructure: {
      title: "Yapılandırma",
      purpose: "Deployment/config trade-offlarını ölçmek.",
      value: "Appropriate for platform roles.",
    },
    ui_ux: {
      title: "UI durum matrisi",
      purpose: "UI state davranışlarını ölçmek.",
      value: "Useful for engineering roles implementing UI states.",
    },
    repro_observation: {
      title: "Yeniden üretim gözlemleri",
      purpose: "Factual reproduction ve validation düşüncesini ölçmek.",
      value: "Useful across engineering and QA roles without exposing an exact assertion.",
    },
    architecture: {
      title: "Sistem akışı",
      purpose: "Component boundaries and trade-offs.",
      value: "Architecture material supports design discussions.",
    },
    product_research: {
      title: "Ürün/kullanıcı sinyalleri",
      purpose: "Kullanıcı etkisi ve önceliklendirme kararını ölçmek.",
      value: "Product signal keeps candidate focused on user impact.",
    },
    security: {
      title: "Güvenlik bulgusu",
      purpose: "Risk ve remediation kararını ölçmek.",
      value: "Security material fits trust/privacy roles.",
    },
    ai_ml: {
      title: "AI değerlendirme materyali",
      purpose: "Model/yanıt/failure mode değerlendirmesi yapmak.",
      value: "AI evaluation material keeps the task text-evidence based.",
    },
    device_system: {
      title: "Cihaz telemetrisi",
      purpose: "Device/protocol evidence reasoning.",
      value: "Fits embedded and IoT roles.",
    },
    document: {
      title: "Problem brief",
      purpose: "Kanıta dayalı karar ve açıklama için kontrollü brief sağlamak.",
      value: "Safe generic fallback when a specialized artifact is unclear.",
    },
  };
  const item = labels[artifactType];
  return {
    id: `${artifactType}_${index + 1}`,
    artifactType,
    title: titleForContext(item.title, extraction),
    purpose: item.purpose,
    candidateValue: item.value,
    required: index < 2,
    priority: index + 1,
    source:
      extraction.preferredArtifactTypes.includes(artifactType)
        ? "job_evidence"
        : index < 2
          ? "role_matrix"
          : "sector_matrix",
  };
}

function titleForContext(title: string, extraction: WorkActivityExtraction) {
  if (extraction.roleFamily === "UX_UI_DESIGN" && extraction.sector === "Finance") {
    return title
      .replace("Ekran mock materyali", "Dijital bankacılık ekran mock'u")
      .replace("Kullanıcı akışı haritası", "Para transferi akış haritası")
      .replace("Bileşen denetimi", "Design system bileşen denetimi");
  }
  return title;
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items.filter(Boolean)));
}
