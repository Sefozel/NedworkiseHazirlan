import type { ScenarioDataPackBuildInput } from "@/lib/scenario-work-pack";

export const WORK_ACTIVITY_EXTRACTOR_VERSION =
  "work-activity-extractor-v2" as const;

export type WorkSampleRoleFamily =
  | "UX_UI_DESIGN"
  | "UX_RESEARCH"
  | "BACKEND_ENGINEERING"
  | "FRONTEND_ENGINEERING"
  | "FULL_STACK_ENGINEERING"
  | "DATA_ANALYTICS"
  | "DATA_SCIENCE_ML"
  | "PRODUCT_MANAGEMENT"
  | "AI_EVALUATION"
  | "CUSTOMER_SUPPORT"
  | "DEVOPS_SRE"
  | "QA_TEST"
  | "SALES_ACCOUNT"
  | "UNKNOWN";

export type WorkActivityExtraction = {
  version: typeof WORK_ACTIVITY_EXTRACTOR_VERSION;
  roleFamily: WorkSampleRoleFamily;
  roleSubFamily: string;
  sector: string;
  subSector: string;
  seniority: string;
  productContext: string;
  targetUsers: string[];
  workSurfaces: string[];
  realWorkObjects: string[];
  coreActivities: string[];
  collaborationContext: string[];
  requiredOutputs: string[];
  evaluationSignals: string[];
  preferredScenarioFormats: string[];
  preferredArtifactTypes: string[];
  forbiddenArtifactTypes: string[];
  forbiddenDomainTerms: string[];
  creativeBrief: string;
  confidence: number;
  reasoningNotes: string[];
};

export function extractWorkActivity(
  input: ScenarioDataPackBuildInput
): WorkActivityExtraction {
  const text = normalizeText(
    [
      input.roleFamily,
      input.scenarioType,
      input.jobTitle,
      input.companyContext,
      input.problemContext,
      input.candidateTask,
      ...input.measuredSkillAreas,
      ...input.testedSkills,
      ...input.supportingSkills,
      ...(input.reportedProblems ?? []),
    ].join(" ")
  );
  const roleFamily = inferRoleFamily(text);
  const { sector, subSector } = inferSector(text);
  const workSurfaces = inferWorkSurfaces(text, roleFamily, subSector);
  const realWorkObjects = inferRealWorkObjects(text, roleFamily, sector, subSector);
  const coreActivities = inferCoreActivities(text, roleFamily);
  const requiredOutputs = inferRequiredOutputs(text, roleFamily);
  const evaluationSignals = inferEvaluationSignals(text, roleFamily);
  const preferredScenarioFormats = inferScenarioFormats(roleFamily, text);
  const preferredArtifactTypes = inferPreferredArtifacts(roleFamily, sector, subSector);
  const forbiddenArtifactTypes = inferForbiddenArtifactTypes(roleFamily);
  const forbiddenDomainTerms = inferForbiddenDomainTerms(roleFamily, sector, subSector);
  const reasoningNotes = [
    `Role family inferred from title/skills/tasks as ${roleFamily}.`,
    `Sector inferred as ${sector}/${subSector}.`,
    workSurfaces.length
      ? `Work surfaces: ${workSurfaces.join(", ")}.`
      : "No explicit work surface found; using role defaults.",
  ];

  return {
    version: WORK_ACTIVITY_EXTRACTOR_VERSION,
    roleFamily,
    roleSubFamily: inferRoleSubFamily(text, roleFamily),
    sector,
    subSector,
    seniority: input.seniority || inferSeniority(text),
    productContext: inferProductContext(text, sector, subSector),
    targetUsers: inferTargetUsers(text, sector, subSector),
    workSurfaces,
    realWorkObjects,
    coreActivities,
    collaborationContext: inferCollaborationContext(text, roleFamily),
    requiredOutputs,
    evaluationSignals,
    preferredScenarioFormats,
    preferredArtifactTypes,
    forbiddenArtifactTypes,
    forbiddenDomainTerms,
    creativeBrief: buildCreativeBrief({
      roleFamily,
      sector,
      subSector,
      workSurfaces,
      realWorkObjects,
      coreActivities,
      requiredOutputs,
      text,
    }),
    confidence: confidenceFor(text, roleFamily, sector, workSurfaces),
    reasoningNotes,
  };
}

export function normalizeWorkSampleText(value: string) {
  return normalizeText(value);
}

function inferRoleFamily(text: string): WorkSampleRoleFamily {
  const hasFrontend = /\b(frontend|front-end|react|next\.?js|vue|angular|html|css|responsive|component|ui state)\b/.test(text);
  const hasBackend = /\b(backend|back-end|node\.?js|nestjs|api|restful|database|sql|spring|java|db schema|service code)\b/.test(text);
  const explicitUxTitle = /\b(ux\/ui|ui\/ux|ux designer|ui designer|product designer|visual designer|interaction designer|usability researcher|ux researcher)\b/.test(text);
  const uxToolingOnly = /\b(figma|design system|wireframe|prototype)\b/.test(text);
  if (hasFrontend && hasGeospatialFrontendContext(text)) return "FRONTEND_ENGINEERING";
  if (explicitUxTitle || (uxToolingOnly && !hasFrontend)) return "UX_UI_DESIGN";
  if (/\bfull[-\s]?stack|fullstack\b/.test(text) || (hasFrontend && hasBackend)) {
    return "FULL_STACK_ENGINEERING";
  }
  if (hasFrontend && !explicitUxTitle) return "FRONTEND_ENGINEERING";
  const titleLike = firstStrongMatch(text, [
    ["UX_UI_DESIGN", /\b(ux\/ui|ui\/ux|ux designer|ui designer|product designer|visual designer|interaction designer|figma|design system|wireframe|prototype|usability)\b/],
    ["UX_RESEARCH", /\b(ux researcher|user researcher|research plan|usability test|interview|survey|persona)\b/],
    ["AI_EVALUATION", /\b(ai evaluation|ai\/ml engineering|ai code evaluation|ai evaluator|ai evaluation engineer|llm evaluator|model response|response quality|rag answer quality|prompt evaluation|chatbot tester|ai training)\b/],
    ["PRODUCT_MANAGEMENT", /\b(product manager|product owner|roadmap|prioriti[sz]ation|stakeholder|discovery|product requirement|kpi)\b/],
    ["DEVOPS_SRE", /\b(devops|sre|site reliability|kubernetes|ci\/cd|observability|on[-\s]?call|deployment|incident response)\b/],
    ["CUSTOMER_SUPPORT", /\b(technical support|customer support|support engineer|implementation consultant|customer onboarding|ticket|sla|escalation)\b/],
    ["QA_TEST", /\b(qa|test automation|sdet|quality assurance|test plan|regression testing)\b/],
    ["DATA_ANALYTICS", /\b(data analyst|business intelligence|bi analyst|dashboard|metric analysis|sql reporting|analytics)\b/],
    ["DATA_SCIENCE_ML", /\b(data scientist|machine learning|ml engineer|model training|prediction model|feature engineering)\b/],
    ["SALES_ACCOUNT", /\b(account executive|sales engineer|business development|customer success manager|pre[-\s]?sales)\b/],
  ]);
  if (titleLike) return titleLike as WorkSampleRoleFamily;
  if (hasBackend) return "BACKEND_ENGINEERING";
  return "UNKNOWN";
}

function inferRoleSubFamily(text: string, roleFamily: WorkSampleRoleFamily) {
  if (roleFamily === "UX_UI_DESIGN") {
    if (/\bdesign system\b/.test(text)) return "Product design / Design systems";
    return "Product experience design";
  }
  if (roleFamily === "FULL_STACK_ENGINEERING") {
    if (/\b(react|next\.?js).*\b(node|nestjs)\b|\b(node|nestjs).*\b(react|next\.?js)\b/.test(text)) {
      return "JavaScript Full Stack";
    }
    return "Full-stack application engineering";
  }
  if (roleFamily === "BACKEND_ENGINEERING") {
    if (/\b(java|spring)\b/.test(text)) return "Java / Spring Backend";
    if (/\b(node|nestjs)\b/.test(text)) return "Node.js Backend";
    return "Backend services";
  }
  if (roleFamily === "FRONTEND_ENGINEERING") {
    if (hasGeospatialFrontendContext(text)) return "Geospatial Frontend Dashboard";
    if (/\breact|next\.?js\b/.test(text)) return "React / Next.js Frontend";
    return "Frontend application engineering";
  }
  if (roleFamily === "AI_EVALUATION") return "AI response and code evaluation";
  if (roleFamily === "PRODUCT_MANAGEMENT") return "Product discovery and prioritization";
  if (roleFamily === "DATA_ANALYTICS") return "Analytics and reporting";
  if (roleFamily === "DEVOPS_SRE") return "Reliability and platform operations";
  if (roleFamily === "CUSTOMER_SUPPORT") return "Technical support / implementation";
  return "General work sample";
}

function inferSector(text: string) {
  if (hasGeospatialFrontendContext(text)) {
    return { sector: "Telecommunications", subSector: "Geospatial Network Dashboard" };
  }
  if (/\b(bank|banking|bankacilik|finans|finance|financial|credit|loan|payment|checkout|investment|wallet|iban|transfer|otp)\b/.test(text)) {
    let subSector = "Digital Banking";
    if (/\b(payment|checkout|wallet|pos)\b/.test(text)) subSector = "Payments";
    if (/\bcredit|loan|kredi\b/.test(text)) subSector = "Credit/Loan";
    if (/\binvestment|portfolio|trading|yatırım|yatirim\b/.test(text)) subSector = "Investment";
    return { sector: "Finance", subSector };
  }
  if (/\b(logistics|fleet|vehicle|route|driver|fuel|km|kilometre|yakıt|yakit|araç|arac|rota|truck)\b/.test(text)) {
    return { sector: "Logistics", subSector: "Fleet" };
  }
  if (/\b(game|gaming|player|live ops|level|in-game|oyun)\b/.test(text)) {
    return { sector: "Gaming", subSector: "Mobile Games/Live Ops" };
  }
  if (/\b(e[-\s]?commerce|checkout|cart|catalog|order|retail|marketplace)\b/.test(text)) {
    return { sector: "E-commerce", subSector: "Checkout/Catalog" };
  }
  if (/\b(patient|clinic|hospital|healthcare|sağlık|saglik|appointment)\b/.test(text)) {
    return { sector: "Healthcare", subSector: "Patient Portal" };
  }
  if (/\b(lms|education|course|student|learning|öğrenme|egitim|eğitim)\b/.test(text)) {
    return { sector: "Education", subSector: "LMS" };
  }
  if (/\b(recruitment|ats|candidate|hr|human resources|işe alım|ise alim)\b/.test(text)) {
    return { sector: "HR", subSector: "Recruitment/ATS" };
  }
  if (/\b(ai|llm|rag|model evaluation|prompt evaluation|embedding|vector database)\b/.test(text)) {
    return { sector: "AI/ML", subSector: "AI/ML Evaluation" };
  }
  if (/\b(saas|b2b|admin panel|dashboard|crm|internal tool)\b/.test(text)) {
    return { sector: "SaaS", subSector: "B2B Admin Platform" };
  }
  return { sector: "Other", subSector: "General" };
}

function inferWorkSurfaces(
  text: string,
  roleFamily: WorkSampleRoleFamily,
  subSector: string
) {
  const surfaces: string[] = [];
  if (/\bmobile|mobil|ios|android|app\b/.test(text)) surfaces.push("mobile app");
  if (/\bweb|internet banking|web panel|dashboard|admin panel|crm|portal\b/.test(text)) surfaces.push("web panel");
  if (hasGeospatialFrontendContext(text)) {
    surfaces.push("2D/3D map dashboard", "geospatial data layers", "real-time measurement view");
  }
  if (/\bbranch|şube|sube\b/.test(text)) surfaces.push("branch screen");
  if (/\bfigma|design system|component library\b/.test(text)) surfaces.push("Figma design system");
  if (/\bapi|rest|endpoint\b/.test(text)) surfaces.push("API");
  if (/\bdatabase|sql|dataset|dashboard|report\b/.test(text)) surfaces.push("data/reporting surface");
  if (subSector === "Digital Banking" && roleFamily === "UX_UI_DESIGN") {
    surfaces.push("mobile banking flow", "web banking confirmation");
  }
  if (roleFamily === "UX_UI_DESIGN" && surfaces.length === 0) {
    surfaces.push("product screen", "user flow");
  }
  return unique(surfaces).slice(0, 8);
}

function inferRealWorkObjects(
  text: string,
  roleFamily: WorkSampleRoleFamily,
  sector: string,
  subSector: string
) {
  if (sector === "Telecommunications" && /Geospatial/i.test(subSector)) {
    return [
      "map layer panel",
      "terrain profile viewport",
      "network measurement points",
      "base station markers",
      "real-time dashboard state",
      "WebGL/Web Worker performance note",
    ];
  }
  if (roleFamily === "UX_UI_DESIGN" && sector === "Finance") {
    return [
      "money transfer screen",
      "confirmation state",
      "OTP/security step",
      "design system component",
      "accessibility issue",
    ];
  }
  if (roleFamily === "UX_UI_DESIGN" && /checkout/i.test(subSector)) {
    return ["checkout screen", "cart state", "payment error state", "component variant"];
  }
  if (roleFamily === "UX_UI_DESIGN" && /patient/i.test(subSector)) {
    return ["appointment flow", "patient portal screen", "form validation state"];
  }
  if (roleFamily === "AI_EVALUATION") {
    return ["chat transcript", "response pair", "rubric", "prompt variant"];
  }
  if (roleFamily === "BACKEND_ENGINEERING" || roleFamily === "FULL_STACK_ENGINEERING") {
    return ["API contract", "data model", "validation rule", "feature flow"];
  }
  if (roleFamily === "DATA_ANALYTICS") return ["dataset", "metric definition", "dashboard snapshot"];
  if (roleFamily === "PRODUCT_MANAGEMENT") return ["user problem", "KPI snapshot", "decision board"];
  return ["problem brief", "task cards", "decision notes"];
}

function inferCoreActivities(text: string, roleFamily: WorkSampleRoleFamily) {
  const defaults: Record<WorkSampleRoleFamily, string[]> = {
    UX_UI_DESIGN: ["analyze user flow", "identify friction", "propose screen/component decisions", "explain accessibility impact"],
    UX_RESEARCH: ["synthesize user evidence", "prioritize research questions", "recommend next test"],
    BACKEND_ENGINEERING: ["design API behavior", "model data flow", "handle validation and errors"],
    FRONTEND_ENGINEERING: ["design UI state behavior", "implement component interaction", "handle responsive edge cases"],
    FULL_STACK_ENGINEERING: ["connect UI and API flow", "handle validation", "reason about relational data access"],
    DATA_ANALYTICS: ["query data", "interpret metrics", "communicate findings"],
    DATA_SCIENCE_ML: ["evaluate model behavior", "inspect data quality", "propose experiment"],
    PRODUCT_MANAGEMENT: ["prioritize options", "explain trade-offs", "define success metrics"],
    AI_EVALUATION: ["review AI output", "classify failure modes", "write technical feedback"],
    CUSTOMER_SUPPORT: ["triage support evidence", "communicate next step", "escalate when needed"],
    DEVOPS_SRE: ["diagnose reliability signal", "choose mitigation", "define follow-up guardrail"],
    QA_TEST: ["derive test cases", "spot edge cases", "explain acceptance coverage"],
    SALES_ACCOUNT: ["map customer need", "position solution", "plan follow-up"],
    UNKNOWN: ["analyze evidence", "make a justified decision", "communicate next step"],
  };
  const activities = [...defaults[roleFamily]];
  if (/\bai|rag|embedding|vector database\b/.test(text) && roleFamily !== "AI_EVALUATION") {
    activities.push("consider optional AI feature integration without changing the primary role");
  }
  return unique(activities).slice(0, 7);
}

function inferCollaborationContext(text: string, roleFamily: WorkSampleRoleFamily) {
  const base: string[] = [];
  if (/\bproduct\b/.test(text)) base.push("product team");
  if (/\bdesign|figma|ux|ui\b/.test(text)) base.push("design team");
  if (/\bfrontend|backend|developer|engineering\b/.test(text)) base.push("engineering team");
  if (/\bcustomer|client|support\b/.test(text)) base.push("customer-facing team");
  if (roleFamily === "UX_UI_DESIGN") base.push("product manager", "frontend engineer");
  return unique(base.length ? base : ["cross-functional team"]).slice(0, 5);
}

function inferRequiredOutputs(text: string, roleFamily: WorkSampleRoleFamily) {
  const outputs: Record<WorkSampleRoleFamily, string[]> = {
    UX_UI_DESIGN: ["flow/state critique", "screen or component decision", "accessibility and microcopy notes"],
    UX_RESEARCH: ["research insight summary", "next study or validation plan"],
    BACKEND_ENGINEERING: ["API/data flow decision", "validation/error handling plan"],
    FRONTEND_ENGINEERING: ["UI state decision", "component behavior plan"],
    FULL_STACK_ENGINEERING: ["end-to-end feature plan", "UI/API/data validation decisions"],
    DATA_ANALYTICS: ["metric finding", "query or calculation approach", "business recommendation"],
    DATA_SCIENCE_ML: ["model/data finding", "experiment recommendation"],
    PRODUCT_MANAGEMENT: ["prioritized decision", "trade-off rationale", "success metric"],
    AI_EVALUATION: ["issue classification", "evidence-based feedback", "safer rewrite or rubric note"],
    CUSTOMER_SUPPORT: ["triage summary", "customer response", "escalation decision"],
    DEVOPS_SRE: ["incident diagnosis", "mitigation", "post-incident guardrail"],
    QA_TEST: ["test plan", "edge-case coverage", "acceptance risks"],
    SALES_ACCOUNT: ["customer fit summary", "objection handling", "next-step plan"],
    UNKNOWN: ["evidence summary", "recommendation", "risk note"],
  };
  const selected = [...outputs[roleFamily]];
  if (/\brag|embedding|vector database\b/.test(text)) {
    selected.push("optional AI/RAG integration considerations");
  }
  return unique(selected).slice(0, 6);
}

function inferEvaluationSignals(text: string, roleFamily: WorkSampleRoleFamily) {
  const common = ["evidence-based reasoning", "clear trade-off explanation"];
  if (roleFamily === "UX_UI_DESIGN") {
    return [...common, "user impact", "component/state consistency", "accessibility awareness"];
  }
  if (roleFamily === "AI_EVALUATION") {
    return [...common, "failure mode classification", "feedback quality", "uncertainty boundaries"];
  }
  if (roleFamily === "FULL_STACK_ENGINEERING") {
    return [...common, "UI/API/data consistency", "validation and error handling"];
  }
  return common;
}

function inferScenarioFormats(roleFamily: WorkSampleRoleFamily, text: string) {
  if (roleFamily === "CUSTOMER_SUPPORT") return ["customer_support_troubleshooting"];
  if (roleFamily === "DEVOPS_SRE" && /\bincident|monitoring|on[-\s]?call\b/.test(text)) return ["incident_diagnosis"];
  if (roleFamily === "UX_UI_DESIGN") return ["visual_design_work_sample", "flow_state_design_review"];
  if (roleFamily === "PRODUCT_MANAGEMENT") return ["product_decision_case"];
  if (roleFamily === "AI_EVALUATION") return ["ai_evaluation_case"];
  if (roleFamily === "FULL_STACK_ENGINEERING") return ["internal_tool_implementation", "feature_implementation"];
  return ["role_aware_work_sample"];
}

function inferPreferredArtifacts(
  roleFamily: WorkSampleRoleFamily,
  sector: string,
  subSector: string
) {
  if (
    roleFamily === "FRONTEND_ENGINEERING" &&
    sector === "Telecommunications" &&
    /Geospatial/i.test(subSector)
  ) {
    return ["screen_mock", "flow_map", "state_cards", "component_audit", "data", "api", "code", "repro_observation"];
  }
  if (roleFamily === "UX_UI_DESIGN") {
    const base = ["screen_mock", "flow_map", "component_audit", "accessibility_issue_cards"];
    if (sector === "Finance" && subSector === "Digital Banking") {
      return unique([...base, "state_cards", "wireframe_cards"]);
    }
    return unique([...base, "wireframe_cards"]);
  }
  if (roleFamily === "UX_RESEARCH") return ["flow_map", "state_cards", "decision_board", "product_research"];
  if (roleFamily === "PRODUCT_MANAGEMENT") return ["decision_board", "product_research", "flow_map"];
  if (roleFamily === "FRONTEND_ENGINEERING") return ["screen_mock", "state_cards", "component_audit", "code", "repro_observation"];
  if (roleFamily === "FULL_STACK_ENGINEERING") return ["code", "api", "database", "ui_ux", "repro_observation"];
  if (roleFamily === "BACKEND_ENGINEERING") return ["api", "code", "database", "repro_observation"];
  if (roleFamily === "DATA_ANALYTICS") return ["data", "document", "decision_board"];
  if (roleFamily === "DATA_SCIENCE_ML") return ["data", "ai_ml", "document"];
  if (roleFamily === "AI_EVALUATION") return ["ai_ml", "document"];
  if (roleFamily === "DEVOPS_SRE") return ["observability", "infrastructure", "document"];
  if (roleFamily === "QA_TEST") return ["repro_observation", "document", "code"];
  if (roleFamily === "CUSTOMER_SUPPORT") return ["document", "observability"];
  return ["document", "decision_board"];
}

function inferForbiddenArtifactTypes(roleFamily: WorkSampleRoleFamily) {
  if (roleFamily === "UX_UI_DESIGN" || roleFamily === "PRODUCT_MANAGEMENT") {
    return ["observability", "infrastructure"];
  }
  if (roleFamily === "AI_EVALUATION") {
    return ["observability", "database", "api", "infrastructure"];
  }
  return [];
}

export function inferForbiddenDomainTerms(
  roleFamily: WorkSampleRoleFamily,
  sector: string,
  subSector: string
) {
  const terms: string[] = [];
  if (roleFamily === "UX_UI_DESIGN" || roleFamily === "PRODUCT_MANAGEMENT") {
    terms.push(
      "backend logs",
      "DB query",
      "API latency",
      "monitoring",
      "incident triage",
      "runbook",
      "retry/cache/state technical debugging"
    );
  }
  if (
    sector === "Telecommunications" &&
    /Geospatial/i.test(subSector)
  ) {
    terms.push(
      "IBAN",
      "OTP",
      "para transferi",
      "alıcı hesap",
      "gönderen hesap",
      "kart yönetimi",
      "DenizBank",
      "transfer flow",
      "/api/transfer-flow",
      "transferFlowSummary",
      "yakıt",
      "negatif yakıt",
      "yüksek tüketim",
      "litre",
      "depo",
      "araç filtresi",
      "araç ve durum",
      "filo",
      "sürüş",
      "vehicle_id",
      "fuel_liters",
      "liters_per_100",
      "km_total",
      "düşük km",
      "sıfır km"
    );
  }
  if (
    (roleFamily === "UX_UI_DESIGN" || roleFamily === "PRODUCT_MANAGEMENT") &&
    sector === "Finance" &&
    subSector === "Digital Banking"
  ) {
    terms.push(
      "km_total",
      "distance_km",
      "fuel_liters",
      "liters",
      "liters_per_100_km",
      "vehicle_id",
      "route_id",
      "fleet",
      "truck",
      "driver",
      "mazot",
      "yakıt tüketimi"
    );
  }
  if (roleFamily === "AI_EVALUATION") {
    terms.push("backend log", "DB query", "monitoring", "hidden evaluator", "correct answer key");
  }
  return unique(terms);
}

function inferProductContext(text: string, sector: string, subSector: string) {
  if (sector === "Telecommunications" && /Geospatial/i.test(subSector)) {
    return "telecom geospatial frontend dashboard";
  }
  if (sector === "Finance" && subSector === "Digital Banking") return "digital banking product experience";
  if (sector === "Logistics") return "fleet operations workflow";
  if (sector === "Gaming") return "game live operations or player experience";
  if (sector === "E-commerce") return "commerce checkout/catalog experience";
  if (sector === "Healthcare") return "patient-facing portal experience";
  if (/\binternal|admin panel|dashboard|crm\b/.test(text)) return "internal business application";
  return `${sector}/${subSector} work context`;
}

function inferTargetUsers(text: string, sector: string, subSector: string) {
  if (sector === "Telecommunications" && /Geospatial/i.test(subSector)) {
    return ["field engineering team", "network operations user", "telecom planning analyst"];
  }
  if (sector === "Finance" && subSector === "Digital Banking") {
    return ["mobile banking customer", "web banking customer", "branch operations user"];
  }
  if (sector === "Logistics") return ["operations planner", "fleet manager", "driver support user"];
  if (sector === "Gaming") return ["player", "live ops team", "product analyst"];
  if (sector === "Healthcare") return ["patient", "clinic operations user"];
  if (/\badmin|internal|operations\b/.test(text)) return ["internal operations user"];
  return ["end user", "business stakeholder"];
}

function inferSeniority(text: string) {
  if (/\bsenior|lead|principal\b/.test(text)) return "Senior";
  if (/\bjunior|entry\b/.test(text)) return "Junior";
  const yearsMatch = text.match(/\b(?:minimum|min\.?|at least|en az)?\s*(\d+)\+?\s*(?:years?|yil|yıl)\b/);
  const years = yearsMatch ? Number(yearsMatch[1]) : null;
  const depthSignals = /\b(uzman|expert|ileri duzey|ileri düzey|advanced|derin tecrube|derin tecrübe|webgl|web workers?|d3|chart\.?js|recharts|cesium|mapbox|leaflet|openlayers|buyuk veri|büyük veri|performance optimization|performans optimizasyon)\b/.test(text);
  if (years !== null && years >= 5 && depthSignals) return "Senior";
  if (years !== null && years >= 5) return "Senior";
  if (/\bminimum\s+2\s+years|2\+?\s+years|mid\b/.test(text)) return "Junior+/Mid";
  return "";
}

function buildCreativeBrief(input: {
  roleFamily: WorkSampleRoleFamily;
  sector: string;
  subSector: string;
  workSurfaces: string[];
  realWorkObjects: string[];
  coreActivities: string[];
  requiredOutputs: string[];
  text: string;
}) {
  return [
    `${input.roleFamily} için ${input.sector}/${input.subSector} bağlamında gerçek işe benzeyen bir çalışma kesiti tasarla.`,
    input.workSurfaces.length
      ? `Yüzeyler: ${input.workSurfaces.join(", ")}.`
      : "Yüzey yoksa rolün doğal çalışma yüzeyini seç.",
    `Materyal nesneleri: ${input.realWorkObjects.join(", ")}.`,
    `Aday aktivitesi: ${input.coreActivities.join(", ")}.`,
    `Beklenen çıktı: ${input.requiredOutputs.join(", ")}.`,
  ].join(" ");
}

function confidenceFor(
  text: string,
  roleFamily: WorkSampleRoleFamily,
  sector: string,
  workSurfaces: string[]
) {
  let score = 0.45;
  if (roleFamily !== "UNKNOWN") score += 0.2;
  if (sector !== "Other") score += 0.15;
  if (workSurfaces.length > 0) score += 0.1;
  if (/\b(required|experience|responsible|what you will do|görev|sorumluluk)\b/.test(text)) score += 0.05;
  return Math.min(0.95, score);
}

function firstStrongMatch(
  text: string,
  patterns: Array<[WorkSampleRoleFamily, RegExp]>
) {
  for (const [family, pattern] of patterns) {
    if (pattern.test(text)) return family;
  }
  return null;
}

function normalizeText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/\s+/g, " ")
    .trim();
}

function hasGeospatialFrontendContext(text: string) {
  const telecom = /\b(telecom|telecommunication|telekomunikasyon|mobil sebeke|mobile network|baz istasyonu|base station|network measurement|olcum nokta|canli olcum|performance parameter|engineering data|muhendislik verisi)\b/.test(text);
  const geospatial = /\b(gis|cbs|geospatial|cografi|mapping|map layer|harita|arazi profili|terrain profile|elevation|2d\/3d|3d|cesium|mapbox|leaflet|openlayers)\b/.test(text);
  const frontendDataViz = /\b(webgl|web worker|web workers|real[-\s]?time dashboard|gercek zamanli dashboard|data visualization|veri gorsellestirme|d3|chart\.?js|recharts|large dataset|buyuk veri|performans)\b/.test(text);
  return (
    (telecom && (geospatial || frontendDataViz)) ||
    (geospatial && frontendDataViz)
  );
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items.filter(Boolean)));
}
