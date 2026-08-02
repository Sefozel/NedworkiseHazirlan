import { createHash } from "node:crypto";
import { catalogSnapshot } from "@/lib/evaluation-framework/catalog";
import {
  EVALUATION_FRAMEWORK_VERSION,
  EVALUATION_PLAN_PROMPT_VERSION,
  type CanonicalRoleFamily,
  type EvaluationIntent,
  type EvaluationPlanInput,
  type IndustryOverlay,
} from "@/lib/evaluation-framework/types";

export type EvaluationPlanSourceInput = {
  approvedJobAnalysisId: string;
  jobTitle: string;
  roleFamily: string;
  specialization?: string | null;
  seniority: string;
  sector?: string | null;
  sectorCatalogId?: string | null;
  productType?: string | null;
  targetUsers?: string | string[];
  realJobProblem?: string | null;
  responsibilities?: string | string[];
  coreSkills?: string[];
  supportingSkills?: string[];
  preferredSkills?: string[];
  evaluationIntent: EvaluationIntent;
  model: string;
};

export function buildEvaluationPlanInput(
  source: EvaluationPlanSourceInput
): EvaluationPlanInput {
  const jobTitle = normalizeRequiredSourceText(source.jobTitle);
  const roleFamily = normalizeRequiredSourceText(source.roleFamily);
  const specialization = normalizeOptionalSourceText(source.specialization);
  const seniority = normalizeRequiredSourceText(source.seniority);
  const sector = normalizeOptionalSourceText(source.sector);
  const sectorCatalogId = normalizeOptionalSourceText(source.sectorCatalogId);
  const productType = normalizeOptionalSourceText(source.productType);
  const selectedCanonicalRoleFamily = normalizeCanonicalRoleFamily(roleFamily);
  const canonicalRoleFamily =
    selectedCanonicalRoleFamily === "other_technical"
      ? normalizeCanonicalRoleFamily(
          [roleFamily, jobTitle, specialization].filter(Boolean).join(" ")
        )
      : selectedCanonicalRoleFamily;
  const industryOverlay = normalizeIndustryOverlay(
    [sector, productType].filter(Boolean).join(" ")
  );
  return {
    approvedJobAnalysisId: normalizeRequiredSourceText(
      source.approvedJobAnalysisId
    ),
    role: {
      title: jobTitle,
      roleFamily,
      canonicalRoleFamily,
      specialization,
      seniority: normalizeSeniority(seniority),
    },
    companyContext: {
      sector,
      sectorCatalogId,
      industryOverlay,
      productType,
      targetUsers: normalizeList(source.targetUsers),
    },
    realJobProblem: source.realJobProblem?.trim() || null,
    responsibilities: normalizeList(source.responsibilities),
    skills: {
      core: normalizeList(source.coreSkills),
      supporting: normalizeList(source.supportingSkills),
      preferred: normalizeList(source.preferredSkills),
    },
    evaluationIntent: source.evaluationIntent,
    catalogs: catalogSnapshot(),
  };
}

export function buildEvaluationPlanInputHash(
  input: EvaluationPlanInput,
  model: string
) {
  const stable = {
    roleFamily: input.role.canonicalRoleFamily,
    specialization: input.role.specialization,
    seniority: input.role.seniority,
    industryOverlay: input.companyContext.industryOverlay,
    sectorCatalogId: input.companyContext.sectorCatalogId,
    sector: normalizeText(input.companyContext.sector ?? ""),
    productType: input.companyContext.productType,
    realJobProblem: input.realJobProblem,
    coreSkills: input.skills.core.map(normalizeText).sort(),
    evaluationIntent: input.evaluationIntent,
    catalogVersion: EVALUATION_FRAMEWORK_VERSION,
    promptVersion: EVALUATION_PLAN_PROMPT_VERSION,
    model,
  };
  return createHash("sha256").update(JSON.stringify(stable)).digest("hex");
}

export function normalizeCanonicalRoleFamily(value: string): CanonicalRoleFamily {
  const text = normalizeText(value);
  if (/\b(full stack|fullstack|end to end)\b/.test(text)) return "full_stack_web";
  if (/\b(frontend|front end|react|next\.?js|ui developer|web ui)\b/.test(text)) {
    return "frontend";
  }
  if (/\b(backend|back end|api|service|spring|nestjs|node\.?js)\b/.test(text)) {
    return "backend_api";
  }
  if (/\b(data analyst|business intelligence|bi analyst|reporting|analytics)\b/.test(text)) {
    return "data_analyst_bi";
  }
  if (/\b(data engineer|pipeline|etl|elt|warehouse|lakehouse)\b/.test(text)) {
    return "data_engineering";
  }
  if (/\b(ai evaluation|llm evaluation|ai response|model response|response quality|prompt evaluation|chatbot tester)\b/.test(text)) {
    return "applied_ai_ml_llm";
  }
  if (/\b(ai engineering|applied ai|machine learning|ml|llm|rag|model|prompt)\b/.test(text)) {
    return "applied_ai_ml_llm";
  }
  if (/\b(qa|test automation|quality assurance|sdet)\b/.test(text)) return "qa_test";
  if (/\b(devops|sre|platform|kubernetes|observability|ci cd|cicd)\b/.test(text)) {
    return "cloud_devops_sre";
  }
  if (/\b(security|cybersecurity|threat|privacy)\b/.test(text)) return "cybersecurity";
  if (/\b(support engineer|technical support|customer support|implementation consultant|integration consultant|customer engineer|customer implementation|client onboarding|customer onboarding)\b/.test(text)) {
    return "support_implementation";
  }
  if (/\b(mobile|ios|android|react native|flutter)\b/.test(text)) return "mobile_engineering";
  if (/\b(software|developer|engineer|programmer)\b/.test(text)) {
    return "software_generalist";
  }
  return "other_technical";
}

export function normalizeIndustryOverlay(value: string): IndustryOverlay {
  const text = normalizeText(value);
  if (/\b(fintech|payment|payments|bank|finance|ledger|wallet|settlement)\b/.test(text)) {
    return "fintech_payments";
  }
  if (/\b(ecommerce|e commerce|retail|marketplace|checkout|order)\b/.test(text)) {
    return "ecommerce_retail";
  }
  if (/\b(ai product|llm|machine learning|rag|model platform|ai-powered)\b/.test(text)) {
    return "ai_product";
  }
  if (/\b(consulting|it services|implementation|agency|outsourcing)\b/.test(text)) {
    return "it_services_consulting";
  }
  if (/\b(saas|software as a service|software platform|subscription)\b/.test(text)) {
    return "software_saas";
  }
  if (/\b(manufacturing|iot|industrial|device|edge)\b/.test(text)) {
    return "manufacturing_iot";
  }
  if (/\b(health|medical|clinic|patient)\b/.test(text)) return "healthtech";
  return "general_other";
}

export function normalizeSeniority(value: string) {
  const text = normalizeText(value);
  if (/\bintern\b|staj/.test(text)) return "intern";
  if (/\bjunior\+|junior plus\b/.test(text)) return "junior_plus";
  if (/\bjunior\b/.test(text)) return "junior";
  if (/\bmid\+|mid plus\b/.test(text)) return "mid_plus";
  if (/\bmid\b|middle|2\+ years|2 years|3 years/.test(text)) return "mid";
  if (/\bsenior\b/.test(text)) return "senior";
  if (/\blead\b|principal|staff/.test(text)) return "lead";
  return text || "unknown";
}

export function normalizeList(value?: string | string[] | null) {
  const raw =
    typeof value === "string"
      ? value.split(/\n|,|;|(?:^|\n)\s*(?:[-*•]|\d+[.)])\s+/)
      : Array.isArray(value)
        ? value
        : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const cleaned = String(item).replace(/\s+/g, " ").trim();
    if (!cleaned) continue;
    const key = normalizeText(cleaned);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/[_/+-]+/g, " ")
    .replace(/[^a-z0-9çğıöşü. ]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeRequiredSourceText(value: string) {
  return value.trim();
}

function normalizeOptionalSourceText(value?: string | null) {
  const cleaned = value?.trim();
  return cleaned || null;
}
