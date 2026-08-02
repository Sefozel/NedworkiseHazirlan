import {
  ANALYSIS_DEPTHS,
  CANDIDATE_TIME_LIMITS,
  EVALUATION_PRIORITIES,
  ROLE_FAMILIES,
  SCENARIO_PREFERENCES,
  SENIORITIES,
  SKILL_ATLAS_AREAS,
} from "../job-analysis";
import { ENGLISH_ROLE_FIT_USE_CASES } from "../english-role-fit";
import { canonicalizeImportedSector } from "./sector-canonicalization";
import type { RoleIntelligenceSnapshot } from "../role-intelligence/types";
import { SECTOR_CATALOG_LABELS } from "../sector-catalog";

export type FieldConfidence = "HIGH" | "MEDIUM" | "LOW" | "MISSING";

export type ExtractedField<T> = {
  value: T | null;
  confidence: FieldConfidence;
  sourceSnippet?: string | null;
  reason?: string;
  needsHumanReview: boolean;
};

export type SuggestionEvidence = {
  label: string;
  sourceSnippet?: string | null;
  reason: string;
  confidence: FieldConfidence;
};

export type AnalyzeJobPostOptions = {
  currentCompanyName?: string | null;
};

export type JobPostImportPrefill = {
  companyName?: string;
  sector?: string;
  productType?: string;
  targetUsers?: string;
  companyDescription?: string;
  realBusinessProblems?: string;
  jobTitle?: string;
  roleFamily?: (typeof ROLE_FAMILIES)[number];
  seniority?: (typeof SENIORITIES)[number];
  jobPostText?: string;
  firstMonthResponsibilities?: string;
  successDefinition?: string;
  techStackText?: string;
  mustHaveSkillsText?: string;
  niceToHaveSkillsText?: string;
  criticalSkillAreas?: (typeof SKILL_ATLAS_AREAS)[number][];
  evaluationPriorities?: (typeof EVALUATION_PRIORITIES)[number][];
  analysisDepth?: (typeof ANALYSIS_DEPTHS)[number];
  candidateTimeLimit?: (typeof CANDIDATE_TIME_LIMITS)[number];
  scenarioPreference?: (typeof SCENARIO_PREFERENCES)[number];
  wantsCustomScenario?: boolean;
  customScenarioText?: string;
  customScenarioGoal?: string;
  englishModuleEnabled?: boolean;
  englishModuleUseCases?: (typeof ENGLISH_ROLE_FIT_USE_CASES)[number][];
  englishModuleIntensity?: "SHORT" | "STANDARD" | "STRONG";
  englishScoreImpact?: "REPORT_ONLY" | "OVERALL_5" | "OVERALL_10";
  voiceInterviewLanguageMode?: "TURKISH" | "TURKISH_PLUS_ONE_ENGLISH" | "FULL_ENGLISH";
};

export type JobPostImportAnalysis = {
  company: {
    name: ExtractedField<string>;
    sector: ExtractedField<string>;
    servedIndustries: ExtractedField<string[]>;
    productContext: ExtractedField<string>;
    companyDescription: ExtractedField<string>;
    cultureSignals: ExtractedField<string[]>;
  };
  role: {
    title: ExtractedField<string>;
    family: ExtractedField<string>;
    specialization: ExtractedField<string>;
    seniority: ExtractedField<string>;
    summary: ExtractedField<string>;
    successExpectation: ExtractedField<string>;
  };
  responsibilities: ExtractedField<string[]>;
  requiredQualifications: ExtractedField<string[]>;
  preferredQualifications: ExtractedField<string[]>;
  technologies: ExtractedField<string[]>;
  technologyGroups: {
    primaryTechnologies: ExtractedField<string[]>;
    supportingTools: ExtractedField<string[]>;
    adjacentTechnologies: ExtractedField<string[]>;
    preferredTechnologies: ExtractedField<string[]>;
  };
  language: {
    englishRequired: ExtractedField<boolean>;
    englishUseCases: ExtractedField<string[]>;
    recommendedIntensity: ExtractedField<string>;
  };
  practical: {
    location: ExtractedField<string>;
    workModel: ExtractedField<string>;
    salaryRange: ExtractedField<string>;
    employmentType: ExtractedField<string>;
    startDate: ExtractedField<string>;
    onCallOrShift: ExtractedField<string>;
  };
  nedaSuggestions: {
    measuredAreas: ExtractedField<string[]>;
    scenarioDomains: ExtractedField<string[]>;
    scenarioTypes: ExtractedField<string[]>;
    interviewFocus: ExtractedField<string[]>;
  };
  nedaSuggestionEvidence: {
    measuredAreas: SuggestionEvidence[];
    scenarioDomains: SuggestionEvidence[];
    scenarioTypes: SuggestionEvidence[];
    interviewFocus: SuggestionEvidence[];
  };
  warnings: {
    missingFields: string[];
    reviewFields: string[];
    seniorityWarnings: string[];
    roleComplexityWarnings: string[];
    scenarioWarnings: string[];
    companyMismatchWarnings: string[];
  };
  importContext: {
    rawJobPostHash: string;
    importVersion: number;
    accountCompanyName?: string;
    importedCompanyName?: string;
    originalSectorLabel?: string;
    canonicalSector?: string;
    sectorMappingReason?: string;
    sectorMappingConfidence?: "HIGH" | "MEDIUM" | "LOW";
    companyNameMismatch: boolean;
    canUseImportedContextOverride: boolean;
    useImportedContextByDefault: boolean;
  };
  roleIntelligence?: RoleIntelligenceSnapshot | null;
  prefill: JobPostImportPrefill;
};

export class JobPostImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JobPostImportValidationError";
  }
}

const MIN_JOB_POST_LENGTH = 400;
const MAX_JOB_POST_LENGTH = 30_000;
const CURRENT_JOB_POST_IMPORT_VERSION = 3;

const HEADINGS = [
  "responsibilities",
  "what you will do",
  "what you'll do",
  "görev",
  "sorumluluk",
  "qualifications",
  "requirements",
  "required",
  "aranan",
  "beklenen",
  "preferred",
  "nice to have",
  "tercih",
  "plus",
  "about",
  "hakkımızda",
  "culture",
  "benefits",
  "location",
  "lokasyon",
  "work model",
  "çalışma modeli",
];

const TECHNOLOGY_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: "Java 11+", pattern: /\bjava\s*11\+?\b/i },
  { label: "Java 17+", pattern: /\bjava\s*17\+?\b/i },
  { label: "Java", pattern: /\bjava\b/i },
  { label: "Spring Boot", pattern: /\bspring\s+boot\b/i },
  { label: "Spring Data JPA", pattern: /\bspring\s+data\s+jpa\b|\bjpa\b/i },
  { label: "REST API", pattern: /\brest\s*api\b|\brestful\b/i },
  { label: "PostgreSQL", pattern: /\bpostgre(?:sql)?\b/i },
  { label: "Oracle Database", pattern: /\boracle(?: database)?\b/i },
  { label: "Patroni", pattern: /\bpatroni\b/i },
  { label: "Linux", pattern: /\blinux\b/i },
  { label: "PgBouncer", pattern: /\bpgbouncer\b/i },
  { label: "HAProxy", pattern: /\bhaproxy\b/i },
  { label: "Prometheus", pattern: /\bprometheus\b/i },
  { label: "Grafana", pattern: /\bgrafana\b/i },
  { label: "Git", pattern: /\bgit\b/i },
  {
    label: "PostgreSQL Streaming Replication",
    pattern: /streaming replication|replication lag|replication health/i,
  },
  { label: "MySQL", pattern: /\bmysql\b/i },
  { label: "MongoDB", pattern: /\bmongodb\b/i },
  { label: "Redis", pattern: /\bredis\b/i },
  { label: "Docker", pattern: /\bdocker\b/i },
  { label: "Kubernetes", pattern: /\bkubernetes|k8s\b/i },
  { label: "Unity", pattern: /\bunity\b/i },
  { label: "C#", pattern: /(?:^|[^a-z0-9])c#(?=$|[^a-z0-9])|\bc sharp\b/i },
  { label: "iOS", pattern: /\bios\b/i },
  { label: "Android", pattern: /\bandroid\b/i },
  { label: "React", pattern: /\breact\b/i },
  { label: "Angular", pattern: /\bangular\b/i },
  { label: "Vue.js", pattern: /\bvue(?:\.js)?\b/i },
  { label: "TypeScript", pattern: /\btypescript\b/i },
  { label: "JavaScript", pattern: /\bjavascript\b/i },
  { label: "Next.js", pattern: /\bnext(?:\.js|js)?\b/i },
  { label: "NestJS", pattern: /\bnest(?:\.js|js)?\b/i },
  { label: "Node.js", pattern: /\bnode(?:\.js)?\b/i },
  { label: "HTML", pattern: /\bhtml\b/i },
  { label: "CSS", pattern: /\bcss\b/i },
  { label: "MSSQL", pattern: /\bmssql\b|\bsql server\b/i },
  { label: "Vector DB", pattern: /\bvector\s+db\b|\bvector database\b/i },
  { label: "Embeddings", pattern: /\bembeddings?\b/i },
  { label: "RAG", pattern: /\brag\b/i },
  { label: "CI/CD", pattern: /\bci\/cd\b|\bci-cd\b|\bcontinuous integration\b/i },
  { label: "Microservices", pattern: /\bmicroservice\b|\bmikroservis\b/i },
  { label: "AWS", pattern: /\baws\b/i },
  { label: "Azure", pattern: /\bazure\b/i },
  { label: "JUnit", pattern: /\bjunit\b/i },
  { label: "Mockito", pattern: /\bmockito\b/i },
];

const CITY_PATTERN =
  /\b(istanbul|ankara|izmir|bursa|antalya|manisa|kocaeli|eskişehir|gaziantep|adana)\b/i;

export function analyzeJobPostText(
  rawText: string,
  options: AnalyzeJobPostOptions = {}
): JobPostImportAnalysis {
  const text = normalizeWhitespace(rawText);
  validateJobPostText(text);
  const rawJobPostHash = buildRawJobPostHash(text);

  const sections = extractJobPostSections(text);
  const technologies = extractTechnologies(text);
  const technologyGroups = extractTechnologyGroups(text, technologies, sections);
  const isDbaRole = isStrongDbaRole(text);
  const isInsurance = hasAny(text, [/sigorta/i, /insurance/i, /insurtech/i]);

  const company = buildCompanyFields(text, isInsurance, sections);
  const role = buildRoleFields(text, technologies, technologyGroups, sections, isDbaRole);
  const responsibilities = buildResponsibilities(
    text,
    isDbaRole,
    role.family.value,
    technologyGroups
  );
  const requiredQualifications = buildRequiredQualifications(
    text,
    technologies,
    technologyGroups,
    isDbaRole
  );
  const preferredQualifications = buildPreferredQualifications(text, technologyGroups);
  const language = buildLanguageFields(text);
  const practical = buildPracticalFields(text);
  const nedaSuggestions = buildNedaSuggestions(
    text,
    technologies,
    isDbaRole,
    role.family.value,
    technologyGroups
  );
  const nedaSuggestionEvidence = buildNedaSuggestionEvidence(
    text,
    nedaSuggestions
  );
  const warnings = buildWarnings(
    text,
    role,
    practical,
    technologies,
    technologyGroups,
    nedaSuggestions,
    company,
    isDbaRole,
    company.name.value,
    options.currentCompanyName
  );
  const prefill = buildPrefill({
    text,
    company,
    role,
    responsibilities,
    requiredQualifications,
    preferredQualifications,
    technologies,
    technologyGroups,
    language,
    practical,
    nedaSuggestions,
    isDbaRole,
    isInsurance,
  });
  const sectorMapping = canonicalizeImportedSector({
    importedSectorLabel: company.sector.value,
    productType: company.productContext.value,
    companyDescription: company.companyDescription.value,
    allowedSectorOptions: SECTOR_CATALOG_LABELS,
  });

  return sanitizeJobPostImportAnalysis({
    company,
    role,
    responsibilities,
    requiredQualifications,
    preferredQualifications,
    technologies: arrayField(
      technologies,
      technologies.length ? "HIGH" : "MISSING",
      technologies.length ? snippetForTechnologies(text, technologies) : null,
      technologies.length
        ? "İlan metninde geçen teknoloji ve araç adları tarandı."
        : "İlan metninde açık teknoloji listesi bulunamadı.",
      technologies.length === 0
    ),
    technologyGroups: {
      primaryTechnologies: arrayField(
        technologyGroups.primaryTechnologies,
        technologyGroups.primaryTechnologies.length ? "HIGH" : "MISSING",
        snippetForTechnologies(text, technologyGroups.primaryTechnologies),
        "Ana teknik stack, zorunlu bölüm ve role en yakın sorumluluk sinyallerinden ayrıştırıldı.",
        false
      ),
      supportingTools: arrayField(
        technologyGroups.supportingTools,
        technologyGroups.supportingTools.length ? "MEDIUM" : "MISSING",
        snippetForTechnologies(text, technologyGroups.supportingTools),
        "Destekleyici araçlar zorunlu role sinyali olarak değil, geliştirme süreci bağlamı olarak ayrıştırıldı.",
        false
      ),
      adjacentTechnologies: arrayField(
        technologyGroups.adjacentTechnologies,
        technologyGroups.adjacentTechnologies.length ? "MEDIUM" : "MISSING",
        snippetForTechnologies(text, technologyGroups.adjacentTechnologies),
        "Yan/komşu teknolojiler çalışmaya istekli, aşinalık veya ikincil beklenti ifadelerinden ayrıştırıldı.",
        true
      ),
      preferredTechnologies: arrayField(
        technologyGroups.preferredTechnologies,
        technologyGroups.preferredTechnologies.length ? "HIGH" : "MISSING",
        snippetForTechnologies(text, technologyGroups.preferredTechnologies),
        "Tercih edilen teknolojiler Tercihen/avantajdır bölümünden ayrıştırıldı.",
        false
      ),
    },
    language,
    practical,
    nedaSuggestions,
    nedaSuggestionEvidence,
    warnings,
    importContext: {
      rawJobPostHash,
      importVersion: CURRENT_JOB_POST_IMPORT_VERSION,
      accountCompanyName: options.currentCompanyName ?? undefined,
      importedCompanyName: company.name.value ?? undefined,
      originalSectorLabel: sectorMapping.originalSectorLabel,
      canonicalSector: sectorMapping.canonicalSector,
      sectorMappingReason: sectorMapping.reason,
      sectorMappingConfidence: sectorMapping.confidence,
      companyNameMismatch: warnings.companyMismatchWarnings.length > 0,
      canUseImportedContextOverride: false,
      useImportedContextByDefault: false,
    },
    prefill,
  }, text);
}

function validateJobPostText(text: string) {
  if (!text) {
    throw new JobPostImportValidationError("İlan metni boş olamaz.");
  }

  if (text.length < MIN_JOB_POST_LENGTH && !hasMeaningfulJobSignals(text)) {
    throw new JobPostImportValidationError(
      "İlan metni çok kısa görünüyor. Lütfen rol, sorumluluk ve yetkinlik bilgilerini içeren tam ilan metnini yapıştırın."
    );
  }

  if (text.length > MAX_JOB_POST_LENGTH) {
    throw new JobPostImportValidationError(
      "İlan metni çok uzun. Lütfen ilan gövdesini 30.000 karakterin altında olacak şekilde yapıştırın."
    );
  }
}

type JobPostSections = {
  company: string;
  position: string;
  responsibilities: string;
  required: string;
  preferred: string;
  all: string;
};

type TechnologyGroups = {
  primaryTechnologies: string[];
  supportingTools: string[];
  adjacentTechnologies: string[];
  preferredTechnologies: string[];
};

function buildCompanyFields(
  text: string,
  isInsurance: boolean,
  sections: JobPostSections
) {
  const companySnippet = findSnippet(text, [
    /sigortam\.net/i,
    /^[A-ZÇĞİÖŞÜ][\p{L}\p{N}.&-]+,\s+.{0,160}?(?:şirketidir|firmasıdır|hizmetleri sunan)/imu,
    /(?:company|şirket|firma)\s*[:\-]\s*([^\n.]+)/i,
  ]);
  const name = companySnippet
    ? companySnippet.match(/sigortam\.net/i)?.[0] ??
      companySnippet.match(/^([A-ZÇĞİÖŞÜ][\p{L}\p{N}.&-]+),/u)?.[1] ??
      extractAfterLabel(companySnippet)
    : null;

  const itConsultingSnippet = findSnippet(text, [
    /IT danışmanlık şirketidir/i,
    /teknoloji hizmetleri sunan/i,
    /katma değerli IT danışmanlık hizmetleri/i,
    /yazılım hizmetleri/i,
  ]);
  const servedIndustries = extractServedIndustries(text);
  const sectorSnippet =
    itConsultingSnippet ??
    findSnippet(text, [
      /insurance/i,
      /sigorta/i,
      /insurtech/i,
      /hybrid[- ]casual mobile games/i,
      /mobile games/i,
      /\boyun/i,
    ]);
  const scaleSnippet = findSnippet(text, [
    /\b\d+\+?\s*(million|milyon)\s+(customers|müşteri)/i,
    /\b\d+\+?\s*(insurance companies|sigorta şirketi)/i,
  ]);
  const cultureSignals = extractCultureSignals(text);
  const normalizedProductContext = isInsurance
    ? "Online sigorta pazaryeri"
    : itConsultingSnippet
      ? "Müşteriye özel kurumsal yazılım ve IT danışmanlık hizmetleri"
      : isGameDevelopmentText(text)
        ? "Hybrid-casual mobil oyun geliştirme"
      : null;
  const normalizedCompanyDescription =
    isInsurance && name
      ? `${name}, sigorta ürünlerini karşılaştırma ve satın alma deneyimini teknolojiyle iyileştiren bir InsurTech platformudur. Şirket, hızlı ve veri odaklı karar alma, sahiplenme ve öğrenme kültürünü öne çıkarır.`
      : itConsultingSnippet && name
        ? `${name}, yazılım yaşam döngüsünün farklı aşamalarında uzmanlık gerektiren roller için teknoloji hizmetleri sunan bir IT danışmanlık şirketidir. Bankacılık, e-ticaret ve ödeme sistemleri gibi alanlarda müşteriye özel, ölçeklenebilir ve güvenli yazılım çözümleri geliştirir.`
      : null;
  const sectorValue = isInsurance
    ? "InsurTech / Online sigorta pazaryeri"
    : itConsultingSnippet
      ? "IT danışmanlık / yazılım hizmetleri"
      : isGameDevelopmentText(text)
        ? "Gaming"
      : null;
  const hasGameSectorSignal = isGameDevelopmentText(text);

  return {
    name: field(
      name,
      name ? "HIGH" : "MISSING",
      companySnippet,
      name
        ? "Firma adı ilan metninde açıkça geçti."
        : "İlan metninde firma adı açıkça bulunamadı.",
      !name
    ),
    sector: field(
      sectorValue,
      isInsurance || itConsultingSnippet || hasGameSectorSignal ? "MEDIUM" : "MISSING",
      sectorSnippet,
      itConsultingSnippet
        ? "İlan metni şirketi IT danışmanlık / yazılım hizmetleri bağlamında tanımlıyor."
        : hasGameSectorSignal
        ? "İlan metni mobil oyun / game development bağlamını gösteriyor."
        : isInsurance
        ? "Sigorta/insurance sinyali sektör bağlamını gösteriyor."
        : "Sektör ilan metninde açıkça belirtilmemiş.",
      !isInsurance && !itConsultingSnippet && !hasGameSectorSignal
    ),
    servedIndustries: arrayField(
      servedIndustries,
      servedIndustries.length ? "HIGH" : "MISSING",
      servedIndustries.length
        ? findSnippet(text, [/Bankacılık, e-ticaret ve ödeme sistemleri/i])
        : null,
      servedIndustries.length
        ? "Firmanın hizmet verdiği müşteri sektörleri şirket sektöründen ayrı çıkarıldı."
        : "Firmanın hizmet verdiği sektörler açıkça bulunamadı.",
      false
    ),
    productContext: field(
      normalizedProductContext,
      isInsurance || itConsultingSnippet ? "HIGH" : "MISSING",
      scaleSnippet ?? sectorSnippet ?? sections.company,
      itConsultingSnippet
        ? "Ürün/hizmet tipi IT danışmanlık ve müşteriye özel kurumsal yazılım bağlamından çıkarıldı."
        : isInsurance
        ? "Sigorta pazaryeri ve ölçek bilgisi kısa ürün tipine normalize edildi."
        : "Ürün bağlamı açıkça belirtilmemiş.",
      !isInsurance && !itConsultingSnippet
    ),
    companyDescription: field(
      normalizedCompanyDescription,
      normalizedCompanyDescription ? "MEDIUM" : "MISSING",
      scaleSnippet ?? sectorSnippet,
      normalizedCompanyDescription
        ? "Firma açıklaması ilan metnindeki şirket, ürün, ölçek ve kültür sinyallerinden form-ready şekilde özetlendi."
        : "Firma açıklaması açıkça bulunamadı.",
      true
    ),
    cultureSignals: arrayField(
      cultureSignals,
      cultureSignals.length ? "MEDIUM" : "MISSING",
      cultureSignals.length
        ? findSnippet(text, [/ownership/i, /data[- ]driven/i, /growth/i, /humility/i])
        : null,
      cultureSignals.length
        ? "Kültür sinyalleri ilandaki açık değer ifadelerinden çıkarıldı."
        : "Kültür sinyali açıkça bulunamadı.",
      cultureSignals.length === 0
    ),
  };
}

function buildRoleFields(
  text: string,
  technologies: string[],
  technologyGroups: TechnologyGroups,
  sections: JobPostSections,
  isDbaRole: boolean
) {
  const titleSnippet = findSnippet(text, [
    /Unity\s+Game\s+Developer/i,
    /Game\s+Developer/i,
    /Full[-\s]+Stack\s+Developer/i,
    /junior\s+database\s+administrator/i,
    /database\s+administrator/i,
    /(?:job title|position|pozisyon|rol)\s*[:\-]\s*([^\n.]+)/i,
    /\b(junior|mid|senior)\s+[A-Z][A-Za-z\s/+-]{3,80}(developer|engineer|administrator|analyst|specialist)\b/i,
  ]);
  const inferredBackendTitle = inferBackendTitle(text, technologyGroups);
  const title = titleSnippet
    ? titleSnippet.match(/Unity\s+Game\s+Developer/i)?.[0] ??
      titleSnippet.match(/Game\s+Developer/i)?.[0] ??
      titleSnippet.match(/Full[-\s]+Stack\s+Developer/i)?.[0] ??
      titleSnippet.match(/junior\s+database\s+administrator/i)?.[0] ??
      titleSnippet.match(/database\s+administrator/i)?.[0] ??
      extractAfterLabel(titleSnippet)
    : inferredBackendTitle;
  const juniorSnippet = findSnippet(text, [
    /\bjunior\b/i,
    /\b1\s*[-–]\s*2\s+years?\b/i,
    /\b0\s*[-–]\s*2\s+years?\b/i,
    /\bminimum\s+2\s+years?\b/i,
    /\bat least\s+2\s+years?\b/i,
    /kendini geliştirmeye istekli/i,
    /öğrenmeye ve sürekli gelişime açık/i,
  ]);
  const summarySnippet = findSnippet(text, [
    /Yazılım geliştirme ekibimize.{0,180}/i,
    /database operations?.{0,140}/i,
    /monitoring.{0,120}/i,
    /backup.{0,120}/i,
    /replication.{0,120}/i,
  ]);
  const roleFamily = isDbaRole
    ? "DevOps/Platform"
    : classifyRoleFamily(text, technologies, technologyGroups, sections);
  const roleSpecialization =
    isDbaRole
      ? "Database Administration / DBA"
      : isGameDevelopmentAnalysis(text, technologyGroups, roleFamily)
        ? "Unity / Mobile Game Development"
      : roleFamily === "Backend" && hasJavaSpringBackendStack(technologyGroups)
        ? "Java / Spring Backend"
      : roleFamily === "Full-stack" && hasJavaScriptFullStackStack(technologyGroups, text)
        ? "JavaScript Full Stack"
        : null;
  const seniority = inferSeniority(text) ?? (juniorSnippet ? "Junior" : null);

  return {
    title: field(
      title,
      title ? (titleSnippet ? "HIGH" : "LOW") : "MISSING",
      titleSnippet ?? snippetForTechnologies(text, technologyGroups.primaryTechnologies),
      title
        ? titleSnippet
          ? "Rol başlığı ilan metninde açıkça geçti."
          : "Rol başlığı açık yazılmadığı için ana teknoloji ve rol sinyallerinden türetildi."
        : "Rol başlığı açıkça bulunamadı.",
      !title || !titleSnippet
    ),
    family: field(
      roleFamily,
      roleFamily
        ? roleFamily === "Backend" || roleFamily === "Game Development" || roleFamily === "Full-stack"
          ? "HIGH"
          : "MEDIUM"
        : "MISSING",
      titleSnippet ?? snippetForSuggestionLabel(text, roleFamily ?? "") ?? snippetForTechnologies(text, technologies),
      isDbaRole
        ? "DBA rolü mevcut canonical taxonomy içinde DevOps/Platform ailesine en yakın eşleşir."
        : roleFamily === "Game Development"
          ? "Unity, C#, gameplay sistemleri ve mobil oyun performansı sinyalleri rolün game development ağırlıklı olduğunu gösteriyor."
        : roleFamily === "Backend"
          ? "Java, Spring Boot, veri erişimi ve REST API beklentileri rolün backend ağırlıklı olduğunu gösteriyor. Frontend teknolojileri ikincil beklenti olarak belirtilmiş."
          : "Rol ailesi başlık, bölüm ve teknoloji sinyallerinden tahmin edildi.",
      roleFamily !== "Backend" && roleFamily !== "Game Development"
    ),
    specialization: field(
      roleSpecialization,
      roleSpecialization ? "HIGH" : "MISSING",
      titleSnippet ??
        snippetForSuggestionLabel(text, roleSpecialization ?? "") ??
        snippetForTechnologies(text, technologies),
      roleSpecialization
        ? isDbaRole
          ? "Database Administrator başlığı alt uzmanlığı doğrudan gösteriyor."
          : roleFamily === "Game Development"
            ? "Unity/C# ve mobil oyun geliştirme sinyalleri alt uzmanlığı gösteriyor."
          : roleFamily === "Full-stack"
            ? "JavaScript full-stack sinyalleri alt uzmanlığı gösteriyor."
          : "Java ve Spring ağırlıklı backend sinyalleri alt uzmanlığı gösteriyor."
        : "Alt uzmanlık açıkça çıkarılamadı.",
      false
    ),
    seniority: field(
      seniority,
      juniorSnippet || seniority ? "LOW" : "MISSING",
      juniorSnippet,
      juniorSnippet
        ? "Deneyim yılı veya junior/junior+ sinyali bulundu; firma onayı gerekir."
        : "Kıdem seviyesi açıkça bulunamadı.",
      true
    ),
    summary: field(
      isDbaRole
        ? "Junior Database Administrator rolü, PostgreSQL veritabanı ortamlarının günlük operasyonu, monitoring, backup/recovery, performans takibi ve Patroni tabanlı HA cluster süreçlerinde DBA ekibine destek verecek junior seviye bir pozisyondur."
        : roleFamily === "Game Development"
          ? "Unity/C# mobil oyun geliştirme rolü; gameplay sistemleri, UI/audio/animation entegrasyonu, mobil performans optimizasyonu ve feature ownership beklentilerine odaklanır."
        : roleFamily === "Backend" && hasJavaSpringBackendStack(technologyGroups)
          ? "Java/Spring backend ağırlıklı yazılım geliştirme rolü; REST API, veri erişimi, temiz kod ve test farkındalığı üzerinden modern kurumsal yazılım çözümleri üretmeye odaklanır."
        : roleFamily === "Full-stack" && hasJavaScriptFullStackStack(technologyGroups, text)
          ? "JavaScript full-stack yazılım geliştirme rolü; React/Next.js frontend, Node.js/NestJS backend, REST API ve ilişkisel veri erişimi üzerinden uçtan uca ürün özellikleri geliştirmeye odaklanır."
        : summarySnippet,
      isDbaRole ||
        summarySnippet ||
        (roleFamily === "Backend" && hasJavaSpringBackendStack(technologyGroups)) ||
        (roleFamily === "Full-stack" && hasJavaScriptFullStackStack(technologyGroups, text)) ||
        roleFamily === "Game Development"
        ? "MEDIUM"
        : "MISSING",
      summarySnippet,
      isDbaRole || summarySnippet
        ? "Rol özeti sorumluluk ve operasyon bağlamından form-ready şekilde özetlendi."
        : "Rol özeti için açık paragraf bulunamadı.",
      !isDbaRole && !summarySnippet
    ),
    successExpectation: field(
      buildSuccessExpectation(text, isDbaRole, roleFamily, technologyGroups),
      isDbaRole || roleFamily === "Backend" || roleFamily === "Full-stack" || roleFamily === "Game Development"
        ? "MEDIUM"
        : "LOW",
      summarySnippet ??
        snippetForSuggestionLabel(text, "success performance ownership") ??
        snippetForTechnologies(text, technologies),
      isDbaRole
        ? "Başarı beklentisi DBA operasyon sorumluluklarından türetildi; firma onayı gerekir."
        : "Başarı beklentisi ilan bağlamından taslaklandı.",
      true
    ),
  };
}

function buildResponsibilities(
  text: string,
  isDbaRole: boolean,
  roleFamily?: string | null,
  technologyGroups?: TechnologyGroups
) {
  const items = extractSectionItems(text, [
    /responsibilities/i,
    /what you will do/i,
    /görev/i,
    /sorumluluk/i,
  ]);
  const values = isDbaRole
    ? normalizeDbaResponsibilities(text)
    : roleFamily === "Game Development" && technologyGroups
      ? normalizeGameResponsibilities(text, technologyGroups)
    : roleFamily === "Full-stack" && technologyGroups
      ? normalizeFullStackResponsibilities(text, technologyGroups)
    : roleFamily === "Backend" && technologyGroups && hasJavaSpringBackendStack(technologyGroups)
      ? normalizeBackendResponsibilities(text, technologyGroups)
    : dedupe([...items]).slice(0, 8);
  return arrayField(
    values,
    values.length >= 2 ? "HIGH" : values.length ? "MEDIUM" : "MISSING",
    values.length ? values[0] : null,
    values.length
      ? "Sorumluluklar ilgili başlık ve görev cümlelerinden çıkarıldı."
      : "Sorumluluk listesi açıkça bulunamadı.",
    values.length < 3
  );
}

function buildRequiredQualifications(
  text: string,
  technologies: string[],
  technologyGroups: TechnologyGroups,
  isDbaRole: boolean
) {
  const values = normalizeRequiredSkills(
    text,
    technologies,
    technologyGroups,
    isDbaRole
  ).slice(0, 16);
  const sourceSnippet = findSnippet(text, [
    /requirements/i,
    /required qualifications/i,
    /qualifications/i,
    /1-2 years/i,
    /PostgreSQL/i,
  ]);
  return arrayField(
    values,
    values.length >= 3 ? "HIGH" : values.length ? "MEDIUM" : "MISSING",
    values.length ? sourceSnippet ?? snippetForTechnologies(text, technologies) : null,
    values.length
      ? "Zorunlu yetkinlikler gereksinim başlıklarından normalize skill label olarak çıkarıldı."
      : "Zorunlu yetkinlikler açıkça bulunamadı.",
    values.length < 3
  );
}

function buildPreferredQualifications(text: string, technologyGroups: TechnologyGroups) {
  const items = normalizePreferredSkills(text, technologyGroups).slice(0, 14);
  const sourceSnippet = findSnippet(text, [
    /preferred qualifications/i,
    /preferred/i,
    /nice to have/i,
    /Docker.{0,80}Git.{0,80}CI\/CD/i,
    /Microservice mimarisi/i,
    /Test otomasyonu/i,
    /Patroni/i,
    /Oracle Database/i,
    /tercihen/i,
  ]);
  return arrayField(
    items,
    items.length ? "HIGH" : "MISSING",
    items.length ? sourceSnippet : null,
    items.length
      ? "Tercih edilen yetkinlikler ilgili başlıktan normalize skill label olarak çıkarıldı."
      : "Tercih edilen yetkinlikler açıkça belirtilmemiş.",
    false
  );
}

function buildLanguageFields(text: string) {
  const englishSnippet = findSnippet(text, [
    /ability.{0,80}english/i,
    /english.{0,120}technical documentation/i,
    /technical documentation.{0,120}english/i,
    /good command of english/i,
    /english communication/i,
    /fluent english/i,
    /written english/i,
    /english documentation/i,
    /[İi]ngilizce.{0,120}(doküman|döküman|dokümantasyon|araştırma)/i,
    /(doküman|döküman|dokümantasyon).{0,120}[İi]ngilizce/i,
  ]);
  const mostlyEnglish = isMostlyEnglishJobPost(text);
  const languageSnippet =
    englishSnippet ??
    (mostlyEnglish
      ? findSnippet(text, [
          /we are looking/i,
          /responsibilities/i,
          /requirements/i,
          /preferred qualifications/i,
          /position/i,
        ])
      : null);
  const englishRequired = Boolean(englishSnippet || mostlyEnglish);
  const englishReason = englishSnippet
    ? "İngilizce teknik doküman okuma/yazma gereksinimi açıkça geçti."
    : mostlyEnglish
      ? "İlan metninin büyük bölümü İngilizce; kısa teknik İngilizce okuma/yazma sinyali önerilir."
      : "İngilizce gereksinimi açıkça bulunamadı.";
  return {
    englishRequired: field(
      englishRequired ? true : null,
      englishSnippet ? "HIGH" : englishRequired ? "MEDIUM" : "MISSING",
      languageSnippet,
      englishReason,
      !englishRequired
    ),
    englishUseCases: arrayField(
      englishRequired
        ? [
            "Teknik dokümanları anlayabilsin",
            "Kısa teknik açıklama yazabilsin",
          ]
        : [],
      englishRequired ? "MEDIUM" : "MISSING",
      languageSnippet,
      englishRequired
        ? "İngilizce kullanım alanları ilan dili ve dokümantasyon beklentisinden çıkarıldı."
        : "İngilizce kullanım alanı belirtilmemiş.",
      !englishRequired
    ),
    recommendedIntensity: field(
      englishRequired ? "SHORT" : null,
      englishRequired ? "MEDIUM" : "MISSING",
      languageSnippet,
      englishRequired
        ? "Kısa teknik İngilizce okuma/yazma sinyali için SHORT yoğunluk yeterli görünüyor."
        : "İngilizce modül önerisi için açık gereksinim yok.",
      true
    ),
  };
}

function buildPracticalFields(text: string) {
  const locationSnippet = findSnippet(text, [CITY_PATTERN, /location\s*[:\-]/i, /lokasyon\s*[:\-]/i]);
  const city = locationSnippet?.match(CITY_PATTERN)?.[0];
  const workModelSnippet = findSnippet(text, [
    /\bremote\b/i,
    /\bhybrid\b/i,
    /\bhibrit\b/i,
    /\boffice\b/i,
    /\bofis\b/i,
    /work model\s*[:\-]/i,
    /çalışma modeli\s*[:\-]/i,
  ]);
  const salarySnippet = findSnippet(text, [
    /\b(?:salary|maaş|ücret)\b.{0,120}/i,
    /\b\d{2,3}[.,]?\d{3}\s*[-–]\s*\d{2,3}[.,]?\d{3}\s*(try|tl|usd|eur)?\b/i,
  ]);
  const employmentSnippet = findSnippet(text, [/full[- ]time/i, /part[- ]time/i, /tam zamanlı/i, /yarı zamanlı/i]);
  const startSnippet = findSnippet(text, [/start date/i, /başlama tarihi/i, /immediately/i, /hemen/i]);
  const onCallSnippet = findSnippet(text, [/on[- ]call/i, /shift/i, /vardiya/i, /nöbet/i]);

  return {
    location: field(
      city ?? null,
      city ? "HIGH" : "MISSING",
      locationSnippet,
      city
        ? "Lokasyon ilan metninde açıkça geçti."
        : "İlan metninde lokasyon açıkça belirtilmemiş.",
      !city
    ),
    workModel: field(
      normalizeWorkModel(workModelSnippet),
      workModelSnippet ? "HIGH" : "MISSING",
      workModelSnippet,
      workModelSnippet
        ? "Çalışma modeli ilan metninde açıkça geçti."
        : "İlan metninde çalışma modeli açıkça belirtilmemiş.",
      !workModelSnippet
    ),
    salaryRange: field(
      salarySnippet ? normalizeSalarySnippet(salarySnippet) : null,
      salarySnippet ? "HIGH" : "MISSING",
      salarySnippet,
      salarySnippet
        ? "Maaş aralığı ilan metninde açıkça geçti."
        : "İlan metninde maaş aralığı belirtilmemiş.",
      !salarySnippet
    ),
    employmentType: field(
      normalizeEmploymentType(employmentSnippet),
      employmentSnippet ? "HIGH" : "MISSING",
      employmentSnippet,
      employmentSnippet
        ? "Çalışma türü ilan metninde açıkça geçti."
        : "Çalışma türü açıkça belirtilmemiş.",
      !employmentSnippet
    ),
    startDate: field(
      startSnippet ? normalizeStartDate(startSnippet) : null,
      startSnippet ? "HIGH" : "MISSING",
      startSnippet,
      startSnippet
        ? "Başlama tarihi/müsaitlik ilan metninde açıkça geçti."
        : "Başlama tarihi veya müsaitlik belirtilmemiş.",
      !startSnippet
    ),
    onCallOrShift: field(
      onCallSnippet ?? null,
      onCallSnippet ? "HIGH" : "MISSING",
      onCallSnippet,
      onCallSnippet
        ? "Nöbet/vardiya bilgisi ilan metninde açıkça geçti."
        : "On-call veya vardiya beklentisi belirtilmemiş.",
      !onCallSnippet
    ),
  };
}

function buildNedaSuggestions(
  text: string,
  technologies: string[],
  isDbaRole: boolean,
  roleFamily?: string | null,
  technologyGroups?: TechnologyGroups
) {
  const isGameRole =
    technologyGroups && isGameDevelopmentAnalysis(text, technologyGroups, roleFamily);
  const dbaDomains = [
    "PostgreSQL monitoring ve alarm inceleme",
    "Replication lag / Patroni temel inceleme",
    "Backup & recovery doğrulama",
    "Locking / performans incident analizi",
    "Log analizi ve kök neden eskalasyonu",
  ];
  const genericDomains = [
    "İlan bağlamına uygun debugging senaryosu",
    "Gerçek iş problemi üzerinden teknik iletişim",
  ];
  const backendDomains = [
    "Java",
    "Spring Boot",
    "REST API",
    "Spring Data JPA",
    "SQL / NoSQL veri erişimi",
    "Unit testing",
    "Backend debugging",
  ];
  const gameDomains = [
    "Unity gameplay debugging",
    "C# kod okuma ve sistem ayrımı",
    "CPU/GPU/memory profiling",
    "Mobil performans optimizasyonu",
    "Gameplay/UI/audio/animation entegrasyonu",
    "Feature ownership ve release doğrulama",
  ];
  const currentEvidenceDomains = buildCurrentEvidenceDomains(
    text,
    technologyGroups,
    roleFamily
  );
  const scenarioSnippet =
    snippetForSuggestionContext(text, technologyGroups, roleFamily) ??
    snippetForTechnologies(text, technologies);
  const measuredAreas: (typeof SKILL_ATLAS_AREAS)[number][] = isDbaRole
    ? [
        "Veri tabanı / veri modelleme",
        "Kod okuma ve debugging",
        "Test ve kalite farkındalığı",
        "Teknik iletişim ve karar açıklama",
      ]
    : roleFamily === "Backend" && technologyGroups && hasJavaSpringBackendStack(technologyGroups)
      ? [
          "API ve veri akışı",
          "Veri tabanı / veri modelleme",
          "Kod kalitesi ve mimari ayrım",
          "Test ve kalite farkındalığı",
          "Kod okuma ve debugging",
          "Teknik iletişim ve karar açıklama",
        ]
    : isGameRole
      ? [
          "Kod okuma ve debugging",
          "Framework kullanımı",
          "Kod kalitesi ve mimari ayrım",
          "Test ve kalite farkındalığı",
          "Problem çözme ve algoritmik düşünme",
          "Teknik iletişim ve karar açıklama",
        ]
    : [
        "Kod okuma ve debugging",
        "Problem çözme ve algoritmik düşünme",
        "Teknik iletişim ve karar açıklama",
      ];

  return {
    measuredAreas: arrayField(
      measuredAreas,
      "MEDIUM",
      scenarioSnippet,
      "NEDA ölçüm alanları rol ailesi ve ilan teknolojilerine göre önerildi; firma seçimi gerekir.",
      true
    ),
    scenarioDomains: arrayField(
      isDbaRole
        ? dbaDomains
        : isGameRole
          ? gameDomains
        : roleFamily === "Backend" && technologyGroups && hasJavaSpringBackendStack(technologyGroups)
          ? backendDomains
          : currentEvidenceDomains.length
            ? currentEvidenceDomains
            : genericDomains,
      "MEDIUM",
      scenarioSnippet,
      "Senaryo domainleri öneridir; otomatik seçilmez veya yayınlanmaz.",
      true
    ),
    scenarioTypes: arrayField(
      isDbaRole
        ? ["Debugging senaryosu", "Incident / üretim benzeri inceleme", "Test/kalite senaryosu"]
        : isGameRole
          ? [
              "Unity/C# kod okuma ve gameplay debugging",
              "Mobil performans optimizasyonu",
              "Feature ownership doğrulama",
            ]
        : roleFamily === "Backend"
          ? ["Kod okuma ve debugging", "API/veri modelleme senaryosu", "Test/kalite senaryosu"]
        : currentEvidenceDomains.length
          ? ["Role özel teknik problem incelemesi", "Kod ve sistem davranışı doğrulama"]
          : ["Debugging senaryosu", "Teknik problem inceleme senaryosu"],
      "MEDIUM",
      scenarioSnippet,
      "Senaryo tipi önerileri firma tarafından onaylanmalıdır.",
      true
    ),
    interviewFocus: arrayField(
      isDbaRole
        ? [
            "Monitoring/log kanıtlarını sıralama",
            "Backup ve recovery riskini açıklama",
            "Replication/HA konularında junior seviyede eskalasyon farkındalığı",
          ]
        : isGameRole
          ? [
              "Unity/C# gameplay kodunu okuma",
              "CPU/GPU/memory profiling kanıtlarını ayrıştırma",
              "Gameplay, UI, audio ve animation sistem sınırlarını açıklama",
              "Feature ownership ve release riskini gerekçelendirme",
            ]
        : roleFamily === "Backend"
          ? [
              "REST API ve servis davranışını okuma",
              "JPA/veri erişimi ve SQL/NoSQL ayrımını açıklama",
              "Validation, exception handling ve unit test yaklaşımı",
            ]
        : currentEvidenceDomains.length
          ? currentEvidenceDomains.map((domain) => `${domain} için kanıt sırası`)
          : ["Problem okuma", "Kanıt sırası", "Teknik iletişim"],
      "MEDIUM",
      scenarioSnippet,
      "Görüşme odağı ilan bağlamındaki teknik beklentilerden önerildi.",
      true
    ),
  };
}

function buildNedaSuggestionEvidence(
  text: string,
  suggestions: JobPostImportAnalysis["nedaSuggestions"]
): JobPostImportAnalysis["nedaSuggestionEvidence"] {
  const build = (items: string[] | null | undefined) =>
    (items ?? []).map((label) => {
      const sourceSnippet = snippetForSuggestionLabel(text, label);
      return {
        label,
        sourceSnippet,
        confidence: sourceSnippet ? "HIGH" : "MEDIUM",
        reason: sourceSnippet
          ? "Bu öneri ilan metnindeki ilgili teknik kanıta bağlandı."
          : "İlan metninden türetildi.",
      } satisfies SuggestionEvidence;
    });

  return {
    measuredAreas: build(suggestions.measuredAreas.value),
    scenarioDomains: build(suggestions.scenarioDomains.value),
    scenarioTypes: build(suggestions.scenarioTypes.value),
    interviewFocus: build(suggestions.interviewFocus.value),
  };
}

function buildWarnings(
  text: string,
  role: JobPostImportAnalysis["role"],
  practical: JobPostImportAnalysis["practical"],
  technologies: string[],
  technologyGroups: TechnologyGroups,
  nedaSuggestions: JobPostImportAnalysis["nedaSuggestions"],
  company: JobPostImportAnalysis["company"],
  isDbaRole: boolean,
  extractedCompanyName?: string | null,
  currentCompanyName?: string | null
) {
  const missingFields = [
    practical.location.confidence === "MISSING" ? "Lokasyon" : null,
    practical.workModel.confidence === "MISSING" ? "Çalışma modeli" : null,
    practical.salaryRange.confidence === "MISSING" ? "Maaş aralığı" : null,
    practical.startDate.confidence === "MISSING" ? "Başlama tarihi" : null,
    practical.onCallOrShift.confidence === "MISSING" ? "On-call / nöbet" : null,
    !hasAny(text, [/critical business problem/i, /gerçek iş problemi/i, /problem/i])
      ? "En kritik gerçek iş problemi"
      : null,
  ].filter(Boolean) as string[];

  const hasHaComplexity =
    isDbaRole &&
    technologies.some((technology) =>
      /patroni|haproxy|pgbouncer|prometheus|grafana|oracle|postgresql/i.test(
        technology
      )
    );

  const consistencyWarnings = buildConsistencyWarnings({
    role,
    company,
    technologyGroups,
    nedaSuggestions,
  });
  const scenarioReviewQuestion = buildScenarioReviewQuestion(
    role,
    technologyGroups,
    isDbaRole
  );

  return {
    missingFields,
    reviewFields: [
      role.seniority.needsHumanReview
        ? "Kıdem seviyesi nasıl yorumlanmalı?"
        : null,
      hasHaComplexity ? "Patroni/HA bilgisi zorunlu mu, öğrenilebilir mi?" : null,
      scenarioReviewQuestion,
      "İngilizce modülü açılmalı mı?",
    ].filter(Boolean) as string[],
    seniorityWarnings:
      hasHaComplexity && role.seniority.value === "Junior"
        ? [
            "İlan junior olarak yazılmış; Patroni, HA, replication, PgBouncer, HAProxy, monitoring gibi beklentiler junior+ / operasyonel mid seviyeye yaklaşabilir.",
          ]
        : [],
    roleComplexityWarnings: hasHaComplexity
      ? [
          "Senaryo junior aday için temel inceleme, kanıt sıralama ve doğru eskalasyon seviyesinde tutulmalı.",
        ]
      : [],
    scenarioWarnings: [
      "NEDA senaryo alanlarını sadece önerir; senaryo tipi, süre ve İngilizce yoğunluğu firma tarafından seçilmelidir.",
      ...consistencyWarnings,
    ],
    companyMismatchWarnings: buildCompanyMismatchWarnings(
      extractedCompanyName,
      currentCompanyName
    ),
  };
}

function buildScenarioReviewQuestion(
  role: JobPostImportAnalysis["role"],
  technologyGroups: TechnologyGroups,
  isDbaRole: boolean
) {
  const roleFamily = role.family.value;
  if (isDbaRole) {
    return "Senaryo hangi veritabanı operasyon problemi üzerine kurulmalı?";
  }
  if (isGameDevelopmentAnalysis("", technologyGroups, roleFamily)) {
    return "Senaryo gameplay debugging mi, mobil performans optimizasyonu mu odaklansın?";
  }
  if (roleFamily === "Backend") {
    return "Senaryo API/veri erişimi mi, hata yönetimi ve test yaklaşımı mı odaklansın?";
  }
  if (roleFamily === "Frontend") {
    return "Senaryo UI/veri akışı mı, component state ve hata durumu mu odaklansın?";
  }
  if (roleFamily === "Data/Analytics") {
    return "Senaryo metrik doğrulama mı, veri kalitesi mi odaklansın?";
  }
  return "Senaryo hangi role özgü teknik problem üzerine kurulmalı?";
}

function buildConsistencyWarnings(input: {
  role: JobPostImportAnalysis["role"];
  company: JobPostImportAnalysis["company"];
  technologyGroups: TechnologyGroups;
  nedaSuggestions: JobPostImportAnalysis["nedaSuggestions"];
}) {
  const warnings: string[] = [];
  const roleFamily = input.role.family.value ?? "";
  const scenarioText = [
    ...(input.nedaSuggestions.scenarioDomains.value ?? []),
    ...(input.nedaSuggestions.scenarioTypes.value ?? []),
  ].join(" ");
  const frontendScenarioSignals = countMatches(scenarioText, [
    /React/i,
    /component/i,
    /browser/i,
    /CSS/i,
    /responsive/i,
    /frontend loading/i,
    /marketplace product/i,
  ]);
  const backendPrimarySignals = input.technologyGroups.primaryTechnologies.filter(
    (technology) => /Java|Spring|REST API|SQL|NoSQL|PostgreSQL|MySQL|MongoDB/.test(technology)
  ).length;

  if (roleFamily === "Backend" && frontendScenarioSignals > 0) {
    warnings.push(
      "Rol backend ağırlıklı görünüyor; frontend sinyalleri senaryo ana domaini yapılmadan önce firma onayı gerekir."
    );
  }

  if (roleFamily === "Game Development" && frontendScenarioSignals > 0) {
    warnings.push(
      "Rol game development ağırlıklı görünüyor; genel frontend dashboard/state domainleri ana senaryo yapılmadan önce current oyun bağlamı doğrulanmalıdır."
    );
  }

  if (
    roleFamily === "Backend" &&
    backendPrimarySignals === 0 &&
    input.technologyGroups.adjacentTechnologies.length > 0
  ) {
    warnings.push(
      "Frontend teknolojileri bulundu ancak backend ana stack kanıtı zayıf; rol ailesi firma tarafından doğrulanmalıdır."
    );
  }

  if (
    input.company.sector.value &&
    input.company.servedIndustries.value?.some((industry) =>
      normalizeForSourceCompare(input.company.sector.value ?? "").includes(
        normalizeForSourceCompare(industry)
      )
    )
  ) {
    warnings.push(
      "Firma sektörü ile hizmet verilen müşteri sektörleri karışmış olabilir; sektör alanı firma tarafından doğrulanmalıdır."
    );
  }

  if (input.role.seniority.confidence === "HIGH" && input.role.seniority.needsHumanReview) {
    warnings.push(
      "Kıdem seviyesi onay gerektiriyorsa yüksek güvenle kaydedilmemelidir."
    );
  }

  return warnings;
}

function buildPrefill(input: {
  text: string;
  company: JobPostImportAnalysis["company"];
  role: JobPostImportAnalysis["role"];
  responsibilities: ExtractedField<string[]>;
  requiredQualifications: ExtractedField<string[]>;
  preferredQualifications: ExtractedField<string[]>;
  technologies: string[];
  technologyGroups: TechnologyGroups;
  language: JobPostImportAnalysis["language"];
  practical: JobPostImportAnalysis["practical"];
  nedaSuggestions: JobPostImportAnalysis["nedaSuggestions"];
  isDbaRole: boolean;
  isInsurance: boolean;
}): JobPostImportPrefill {
  const sectorMapping = canonicalizeImportedSector({
    importedSectorLabel: input.company.sector.value,
    productType: input.company.productContext.value,
    companyDescription: input.company.companyDescription.value,
    allowedSectorOptions: SECTOR_CATALOG_LABELS,
  });
  const requiredSkills = dedupe(
    input.requiredQualifications.value
      ?.map((item) => item.replace(/\s+bilgisi$/i, ""))
      .filter((item) => item.length <= 60) ?? []
  );
  const technologyStack = dedupe([
    ...input.technologyGroups.primaryTechnologies,
    ...input.technologyGroups.supportingTools,
    ...input.technologyGroups.adjacentTechnologies,
    ...input.technologyGroups.preferredTechnologies,
    ...input.technologies,
  ]);
  const isGameRole = isGameDevelopmentAnalysis(
    input.text,
    input.technologyGroups,
    input.role.family.value
  );
  const realProblems = input.isDbaRole
    ? [
        "Veritabanı operasyonlarında monitoring alarmı, replication/HA davranışı, backup doğrulama veya performans/locking problemi junior seviyede incelenmeli ve doğru şekilde eskale edilmeli.",
      ]
    : isGameRole
      ? [
          "Unity/C# mobil oyun geliştirmede gameplay sistemleri, UI/audio/animation entegrasyonu ve CPU/GPU/memory performans optimizasyonu birlikte doğrulanmalıdır.",
        ]
    : input.role.family.value === "Backend" && hasJavaSpringBackendStack(input.technologyGroups)
      ? [
          "Java/Spring backend servislerinde REST API davranışı, veri erişimi, validation ve hata yönetimi birlikte doğru çalışmalı; adaydan bu akışı kanıtlarla incelemesi beklenir.",
        ]
    : input.role.family.value === "Full-stack" && hasJavaScriptFullStackStack(input.technologyGroups, input.text)
      ? [
          "JavaScript full-stack geliştirmede React/Next.js UI davranışı, Node.js/NestJS API akışı, REST entegrasyonu ve MSSQL/ilişkisel veri erişimi uçtan uca doğru çalışmalıdır.",
        ]
    : [];
  const servedIndustries = input.company.servedIndustries.value ?? [];

  return {
    companyName: input.company.name.value ?? undefined,
    sector: sectorMapping.canonicalSector,
    productType:
      input.company.productContext.value ??
      (input.isInsurance ? "Online sigorta pazaryeri" : undefined),
    targetUsers: input.isInsurance
      ? "Sigorta ürünü karşılaştıran ve satın alan son kullanıcılar; operasyon ve teknoloji ekipleri"
      : servedIndustries.length
        ? `${servedIndustries.join(", ")} alanlarındaki kurumsal müşteriler`
      : undefined,
    companyDescription: input.company.companyDescription.value ?? undefined,
    realBusinessProblems: realProblems.join("\n"),
    jobTitle: input.role.title.value ?? undefined,
    roleFamily: input.isDbaRole ? "DevOps/Platform" : mapRoleFamily(input.role.family.value),
    seniority: input.role.seniority.value === "Junior" ? "Junior" : mapSeniority(input.role.seniority.value),
    jobPostText: buildJobPostSummary(input),
    firstMonthResponsibilities: bulletLines(input.responsibilities.value ?? []),
    successDefinition: input.role.successExpectation.value ?? undefined,
    techStackText: technologyStack.join(", "),
    mustHaveSkillsText: requiredSkills.join(", "),
    niceToHaveSkillsText: (input.preferredQualifications.value ?? []).join(", "),
    criticalSkillAreas: input.nedaSuggestions.measuredAreas.value?.filter(
      isSkillAtlasArea
    ),
    evaluationPriorities: input.isDbaRole
      ? ["Kalite", "Test", "Operasyonel güvenilirlik", "Teknik iletişim"]
      : isGameRole
        ? ["Kalite", "Test", "Mimari", "Teknik iletişim"]
      : input.role.family.value === "Backend"
        ? ["Kalite", "Test", "Mimari", "Teknik iletişim"]
      : ["Kalite", "Ürün mantığı", "Teknik iletişim"],
    analysisDepth: "Dengeli Analiz",
    candidateTimeLimit:
      input.isDbaRole || input.role.family.value === "Backend" || isGameRole
        ? "20 dakika"
        : "12 dakika",
    scenarioPreference: "Debugging senaryosu",
    wantsCustomScenario: false,
    customScenarioText: "",
    customScenarioGoal: "",
    englishModuleEnabled: Boolean(input.language.englishRequired.value),
    englishModuleUseCases: input.language.englishRequired.value
      ? [
          "Teknik dokümanları anlayabilsin",
          "Kısa teknik açıklama yazabilsin",
        ]
      : [],
    englishModuleIntensity: "SHORT",
    englishScoreImpact: "REPORT_ONLY",
    voiceInterviewLanguageMode: "TURKISH",
  };
}

function buildJobPostSummary(input: {
  role: JobPostImportAnalysis["role"];
  company: JobPostImportAnalysis["company"];
  technologies: string[];
  technologyGroups: TechnologyGroups;
  responsibilities: ExtractedField<string[]>;
}) {
  if (
    /Junior Database Administrator/i.test(input.role.title.value ?? "") ||
    /Database Administration|DBA/i.test(input.role.specialization.value ?? "")
  ) {
    return "Junior Database Administrator rolü, PostgreSQL veritabanı ortamlarının günlük operasyonu, monitoring, backup/recovery, performans takibi ve Patroni tabanlı HA cluster süreçlerinde DBA ekibine destek verecek junior seviye bir pozisyondur.";
  }

  if (
    input.role.family.value === "Backend" &&
    hasJavaSpringBackendStack(input.technologyGroups)
  ) {
    return [
      `${input.role.title.value ?? "Java/Spring backend rolü"} için ilan metninden çıkarılan özet.`,
      input.company.productContext.value ?? input.company.companyDescription.value,
      `Ana teknik bağlam: ${input.technologyGroups.primaryTechnologies.join(", ")}.`,
      input.responsibilities.value?.length
        ? `Ana sorumluluklar: ${input.responsibilities.value.slice(0, 3).join("; ")}.`
        : null,
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (isGameDevelopmentAnalysis("", input.technologyGroups, input.role.family.value)) {
    return [
      `${input.role.title.value ?? "Unity/C# Game Developer"} rolü için ilan metninden çıkarılan özet.`,
      input.company.productContext.value ?? input.company.companyDescription.value,
      `Ana teknik bağlam: ${input.technologyGroups.primaryTechnologies.join(", ")}.`,
      input.responsibilities.value?.length
        ? `Ana sorumluluklar: ${input.responsibilities.value.slice(0, 3).join("; ")}.`
        : null,
    ]
      .filter(Boolean)
      .join("\n");
  }

  const lines = [
    input.role.title.value
      ? `${input.role.title.value} rolü için ilan metninden çıkarılan özet.`
      : "İlan metninden çıkarılan rol özeti.",
    input.company.productContext.value ?? input.company.companyDescription.value,
    input.technologies.length
      ? `Teknoloji/araç bağlamı: ${input.technologies.join(", ")}.`
      : null,
    input.responsibilities.value?.length
      ? `Ana sorumluluklar: ${input.responsibilities.value.slice(0, 3).join("; ")}.`
      : null,
  ].filter(Boolean);

  return lines.join("\n");
}

function field<T>(
  value: T | null,
  confidence: FieldConfidence,
  sourceSnippet: string | null | undefined,
  reason: string,
  needsHumanReview: boolean
): ExtractedField<T> {
  return {
    value,
    confidence: value === null ? "MISSING" : confidence,
    sourceSnippet: sourceSnippet ?? null,
    reason,
    needsHumanReview: value === null ? true : needsHumanReview,
  };
}

function arrayField<T>(
  value: T[],
  confidence: FieldConfidence,
  sourceSnippet: string | null | undefined,
  reason: string,
  needsHumanReview: boolean
): ExtractedField<T[]> {
  return {
    value: value.length ? value : null,
    confidence: value.length ? confidence : "MISSING",
    sourceSnippet: sourceSnippet ?? null,
    reason,
    needsHumanReview: value.length ? needsHumanReview : true,
  };
}

function sanitizeJobPostImportAnalysis(
  analysis: JobPostImportAnalysis,
  rawText: string
): JobPostImportAnalysis {
  const safe = <T>(fieldValue: ExtractedField<T>) =>
    sanitizeExtractedField(fieldValue, rawText);

  return {
    ...analysis,
    company: {
      name: safe(analysis.company.name),
      sector: safe(analysis.company.sector),
      servedIndustries: safe(analysis.company.servedIndustries),
      productContext: safe(analysis.company.productContext),
      companyDescription: safe(analysis.company.companyDescription),
      cultureSignals: safe(analysis.company.cultureSignals),
    },
    role: {
      title: safe(analysis.role.title),
      family: safe(analysis.role.family),
      specialization: safe(analysis.role.specialization),
      seniority: safe(analysis.role.seniority),
      summary: safe(analysis.role.summary),
      successExpectation: safe(analysis.role.successExpectation),
    },
    responsibilities: safe(analysis.responsibilities),
    requiredQualifications: safe(analysis.requiredQualifications),
    preferredQualifications: safe(analysis.preferredQualifications),
    technologies: safe(analysis.technologies),
    technologyGroups: {
      primaryTechnologies: safe(analysis.technologyGroups.primaryTechnologies),
      supportingTools: safe(analysis.technologyGroups.supportingTools),
      adjacentTechnologies: safe(analysis.technologyGroups.adjacentTechnologies),
      preferredTechnologies: safe(analysis.technologyGroups.preferredTechnologies),
    },
    language: {
      englishRequired: safe(analysis.language.englishRequired),
      englishUseCases: safe(analysis.language.englishUseCases),
      recommendedIntensity: safe(analysis.language.recommendedIntensity),
    },
    practical: {
      location: safe(analysis.practical.location),
      workModel: safe(analysis.practical.workModel),
      salaryRange: safe(analysis.practical.salaryRange),
      employmentType: safe(analysis.practical.employmentType),
      startDate: safe(analysis.practical.startDate),
      onCallOrShift: safe(analysis.practical.onCallOrShift),
    },
    nedaSuggestions: {
      measuredAreas: safe(analysis.nedaSuggestions.measuredAreas),
      scenarioDomains: safe(analysis.nedaSuggestions.scenarioDomains),
      scenarioTypes: safe(analysis.nedaSuggestions.scenarioTypes),
      interviewFocus: safe(analysis.nedaSuggestions.interviewFocus),
    },
    nedaSuggestionEvidence: {
      measuredAreas: sanitizeSuggestionEvidenceList(
        analysis.nedaSuggestionEvidence.measuredAreas,
        rawText
      ),
      scenarioDomains: sanitizeSuggestionEvidenceList(
        analysis.nedaSuggestionEvidence.scenarioDomains,
        rawText
      ),
      scenarioTypes: sanitizeSuggestionEvidenceList(
        analysis.nedaSuggestionEvidence.scenarioTypes,
        rawText
      ),
      interviewFocus: sanitizeSuggestionEvidenceList(
        analysis.nedaSuggestionEvidence.interviewFocus,
        rawText
      ),
    },
  };
}

function sanitizeExtractedField<T>(
  fieldValue: ExtractedField<T>,
  rawText: string
): ExtractedField<T> {
  const sourceSnippet = isSafeSourceSnippet(rawText, fieldValue.sourceSnippet)
    ? fieldValue.sourceSnippet ?? null
    : null;
  return {
    ...fieldValue,
    sourceSnippet,
    reason:
      fieldValue.sourceSnippet && !sourceSnippet && !fieldValue.reason
        ? "İlan metninden türetildi."
        : fieldValue.reason,
  };
}

function sanitizeSuggestionEvidenceList(
  values: SuggestionEvidence[],
  rawText: string
) {
  return values.map((item) => {
    const sourceSnippet = isSafeSourceSnippet(rawText, item.sourceSnippet)
      ? item.sourceSnippet ?? null
      : null;
    return {
      ...item,
      sourceSnippet,
      reason:
        item.sourceSnippet && !sourceSnippet && !item.reason
          ? "İlan metninden türetildi."
          : item.reason,
    };
  });
}

function isSafeSourceSnippet(
  rawText: string,
  sourceSnippet: string | null | undefined
) {
  if (!sourceSnippet) return false;
  if (SOURCE_SNIPPET_BLOCKLIST.some((pattern) => pattern.test(sourceSnippet))) {
    return false;
  }

  const normalizedText = normalizeForSourceCompare(rawText);
  const normalizedSnippet = normalizeForSourceCompare(
    sourceSnippet.replace(/\.\.\.$/, "")
  );
  if (!normalizedSnippet || normalizedSnippet.length < 6) return false;
  return normalizedText.includes(normalizedSnippet);
}

const SOURCE_SNIPPET_BLOCKLIST = [
  /NEDWORK İşeHazır/i,
  /Bu task/i,
  /PLEASE IMPLEMENT/i,
  /Junior Database Administrator gibi bir rolde firma/i,
  /Monitoring, backup, HA, Patroni gibi alanları/i,
  /senaryo tipi gibi gösterme/i,
  /Kod değiştirme/i,
];

function normalizeForSourceCompare(value: string) {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr-TR");
}

function normalizeWhitespace(value: string) {
  return value.replace(/\r/g, "\n").replace(/[ \t]+/g, " ").trim();
}

function buildRawJobPostHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `jp_${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function isMostlyEnglishJobPost(text: string) {
  const normalized = text.toLocaleLowerCase("tr-TR");
  const englishHits = (
    normalized.match(
      /\b(the|and|with|for|you|will|we|are|looking|responsibilities|requirements|preferred|ability|experience|knowledge|support|monitor|review|database|operations|documentation)\b/g
    ) ?? []
  ).length;
  const turkishHits = (
    normalized.match(
      /\b(ve|ile|için|aday|aranan|beklenen|sorumluluk|görev|tecrübe|deneyim|çalışma|teknik|doküman|şirket|rol)\b/g
    ) ?? []
  ).length;

  return englishHits >= 12 && englishHits >= turkishHits * 2;
}

function hasMeaningfulJobSignals(text: string) {
  return hasAny(text, [
    /responsibilities|sorumluluk/i,
    /requirements|qualifications|aranan|beklenen/i,
    /developer|engineer|administrator|specialist|analyst/i,
  ]);
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function countMatches(text: string, patterns: RegExp[]) {
  return patterns.filter((pattern) => pattern.test(text)).length;
}

function findSnippet(text: string, patterns: RegExp[]) {
  const chunks = text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  for (const pattern of patterns) {
    const chunk = chunks.find((candidate) => pattern.test(candidate));
    if (chunk) return clampSnippet(chunk);
  }

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[0]) return clampSnippet(match[0]);
  }

  return null;
}

function snippetForTechnologies(text: string, technologies: string[]) {
  if (!technologies.length) return null;
  const escaped = technologies.map((item) => escapeRegExp(item)).join("|");
  return findSnippet(text, [new RegExp(escaped, "i")]);
}

function snippetForSuggestionContext(
  text: string,
  groups?: TechnologyGroups,
  roleFamily?: string | null
) {
  if (groups && isGameDevelopmentAnalysis(text, groups, roleFamily)) {
    return findSnippet(text, [
      /Develop and maintain.{0,160}Unity/i,
      /Optimize performance.{0,120}CPU.{0,80}GPU.{0,80}memory/i,
      /Strong Unity.{0,120}C#/i,
      /Own features?.{0,120}release/i,
    ]);
  }

  if (groups && hasJavaSpringBackendStack(groups)) {
    return findSnippet(text, [
      /Java 11\+?.{0,120}Java 17\+?/i,
      /Spring Boot.{0,80}Spring Data JPA.{0,80}REST API/i,
      /SQL.{0,120}NoSQL/i,
    ]);
  }

  return null;
}

function snippetForSuggestionLabel(text: string, label: string) {
  const normalized = normalizeForSourceCompare(label);
  const patterns: RegExp[] = [];

  if (/unity|gameplay|oyun|mobile game|hybrid casual/.test(normalized)) {
    patterns.push(
      /Develop and maintain.{0,160}Unity/i,
      /Unity.{0,160}(mobile games?|gameplay|hybrid[- ]casual)/i,
      /gameplay systems?.{0,160}(UI|audio|animation)/i
    );
  }
  if (/c#|architecture|mimari|kod kalitesi|system ayrimi|sistem ayrimi/.test(normalized)) {
    patterns.push(/Strong Unity.{0,120}C#.{0,160}(architecture|best practices)/i, /C#.{0,160}architecture/i);
  }
  if (/cpu|gpu|memory|profil|performance|performans/.test(normalized)) {
    patterns.push(
      /Optimize performance.{0,120}CPU.{0,80}GPU.{0,80}memory/i,
      /profile.{0,120}mobile performance/i,
      /performance optimization/i
    );
  }
  if (/feature ownership|release|sahiplen|dogrulama|doğrulama/.test(normalized)) {
    patterns.push(/Own features?.{0,120}release/i, /implementation.{0,80}release/i);
  }
  if (/git|branch/.test(normalized)) {
    patterns.push(/Experience with Git.{0,160}branching workflows/i, /\bGit\b.{0,120}/i);
  }
  if (/spring|rest|jpa|api/.test(normalized)) {
    patterns.push(/Spring Boot.{0,80}Spring Data JPA.{0,80}REST API/i);
  }
  if (/sql|nosql|veri erisimi|veri erişimi|data access/.test(normalized)) {
    patterns.push(/SQL.{0,120}NoSQL|PostgreSQL.{0,80}MySQL.{0,80}MongoDB/i);
  }
  if (/unit test|testing|test/.test(normalized)) {
    patterns.push(/OOP.{0,160}Unit Testing|Unit Testing/i);
  }
  if (/java|backend|validation|exception/.test(normalized)) {
    patterns.push(
      /Java 11\+?.{0,120}Java 17\+?/i,
      /Spring Boot.{0,80}Spring Data JPA.{0,80}REST API/i
    );
  }
  if (/patroni|replication|ha|backup|recovery|monitoring|alarm|lock|database|postgresql|grafana|prometheus/.test(normalized)) {
    patterns.push(
      /Patroni.{0,160}(HA|replication|PgBouncer|HAProxy)/i,
      /backup.{0,120}recovery/i,
      /monitoring.{0,120}(alarm|metric|Grafana|Prometheus)/i,
      /PostgreSQL.{0,160}/i
    );
  }
  if (/frontend|component|responsive|browser|ui|loading|error|state|react|typescript/.test(normalized)) {
    patterns.push(
      /React.{0,120}TypeScript/i,
      /component.{0,120}responsive/i,
      /API response.{0,120}UI state/i,
      /loading.{0,80}error state/i
    );
  }
  if (/data|metric|dashboard|python|analytics|sql validation/.test(normalized)) {
    patterns.push(/data analyst|python|dashboard|metric|analytics|SQL/i);
  }

  return patterns.length ? findSnippet(text, patterns) : null;
}

function buildCurrentEvidenceDomains(
  text: string,
  groups?: TechnologyGroups,
  roleFamily?: string | null
) {
  if (!groups) return [];
  const domains: string[] = [];

  const primary = groups.primaryTechnologies;
  if (primary.length) {
    domains.push(`${primary.slice(0, 3).join(" / ")} kod ve sistem davranışı`);
  }
  if (hasAny(text, [/performance|profiling|CPU|GPU|memory/i])) {
    domains.push("Performans kanıtlarını ayrıştırma");
  }
  if (hasAny(text, [/own features?|release|implementation/i])) {
    domains.push("Feature ownership ve release riski");
  }
  if (roleFamily === "Frontend") {
    domains.push("UI/veri akışı ve state debugging");
  }

  return dedupe(domains).slice(0, 5);
}

function clampSnippet(value: string) {
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned.length > 220 ? `${cleaned.slice(0, 217)}...` : cleaned;
}

function extractAfterLabel(value: string) {
  const labelValue = value.split(/[:\-]/).pop()?.trim();
  return labelValue && labelValue.length < 90 ? labelValue : value.trim();
}

function extractTechnologies(text: string) {
  return TECHNOLOGY_PATTERNS.filter((item) => item.pattern.test(text)).map(
    (item) => item.label
  );
}

function extractServedIndustries(text: string) {
  const industries = [
    hasAny(text, [/bankacılık/i, /banking/i]) ? "Bankacılık" : null,
    hasAny(text, [/e[-\s]?ticaret/i, /e[-\s]?commerce/i]) ? "E-ticaret" : null,
    hasAny(text, [/ödeme sistemleri/i, /payment systems/i]) ? "Ödeme sistemleri" : null,
    hasAny(text, [/sigorta/i, /insurance/i]) ? "Sigorta" : null,
    hasAny(text, [/telekom/i, /telecom/i]) ? "Telekom" : null,
  ];
  return dedupe(industries.filter(Boolean) as string[]);
}

function extractJobPostSections(text: string): JobPostSections {
  const sections: Record<keyof JobPostSections, string[]> = {
    company: [],
    position: [],
    responsibilities: [],
    required: [],
    preferred: [],
    all: [text],
  };
  let current: keyof JobPostSections = "company";

  for (const rawLine of text.split(/\n+/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const next = classifySectionHeading(line);
    if (next) {
      current = next;
      continue;
    }
    sections[current].push(line);
  }

  return {
    company: sections.company.join("\n"),
    position: sections.position.join("\n"),
    responsibilities: sections.responsibilities.join("\n"),
    required: sections.required.join("\n"),
    preferred: sections.preferred.join("\n"),
    all: text,
  };
}

function classifySectionHeading(line: string): keyof JobPostSections | null {
  const normalized = line
    .replace(/[:：]+$/, "")
    .trim()
    .toLocaleLowerCase("tr-TR");
  if (/^(iş ilanı hakkında|firma hakkında|şirket hakkında|about company|about us)$/.test(normalized)) {
    return "company";
  }
  if (/^(pozisyon hakkında|rol hakkında|position|about the role)$/.test(normalized)) {
    return "position";
  }
  if (/^(sorumluluklar|görevler|responsibilities|what you will do)$/.test(normalized)) {
    return "responsibilities";
  }
  if (/^(aranan nitelikler|aranan özellikler|requirements|qualifications|required)$/.test(normalized)) {
    return "required";
  }
  if (/^(tercihen|tercih edilen|avantajdır|preferred|nice to have)$/.test(normalized)) {
    return "preferred";
  }
  return null;
}

function extractTechnologyGroups(
  text: string,
  technologies: string[],
  sections: JobPostSections
): TechnologyGroups {
  const requiredText = sections.required || text;
  const preferredText = sections.preferred;
  const positionText = sections.position;
  const roleCoreText = [sections.position, sections.responsibilities, sections.required].join("\n");
  const gameIsPrimary = isGameDevelopmentText(roleCoreText);
  const fullStackIsPrimary = isJavaScriptFullStackText(roleCoreText);
  const primaryTechnologies = orderedTechnologies([
    ...technologies.filter((technology) =>
      [
        "Java",
        "Java 11+",
        "Java 17+",
        "Spring Boot",
        "Spring Data JPA",
        "REST API",
        "PostgreSQL",
        "MySQL",
        "MongoDB",
        "MSSQL",
      ].includes(technology)
    ),
    ...(fullStackIsPrimary
      ? technologies.filter((technology) =>
          /JavaScript|React|Next\.js|Node\.js|NestJS|HTML|CSS/.test(technology)
        )
      : []),
    ...(gameIsPrimary
      ? technologies.filter((technology) => /Unity|C#/.test(technology))
      : []),
    hasAny(requiredText, [/\bSQL\b/i]) ? "SQL" : "",
    hasAny(requiredText, [/NoSQL/i]) ? "NoSQL" : "",
  ]).filter((technology) => !/React|Angular|Vue/.test(technology));

  const supportingTools = orderedTechnologies(
    technologies.filter((technology) => /Docker|Git|CI\/CD|Kubernetes/.test(technology))
  );

  const frontendText = [requiredText, positionText].join("\n");
  const frontendIsPrimary =
    hasAny(frontendText, [
      /frontend geliştir/i,
      /frontend developer/i,
      /arayüz gelişt/i,
      /component/i,
      /responsive/i,
      /design system/i,
    ]) &&
    !hasAny(frontendText, [/çalışmaya istekli/i, /aşinal/i, /temel bilgi/i]);
  const adjacentTechnologies = frontendIsPrimary
    ? []
    : orderedTechnologies(
        technologies.filter((technology) => /React|Angular|Vue/.test(technology))
      );

  const preferredTechnologies = orderedTechnologies([
    ...technologies.filter((technology) =>
      /Microservices|AWS|Azure|JUnit|Mockito/.test(technology)
    ),
    ...(gameIsPrimary
      ? technologies.filter((technology) => /iOS|Android/.test(technology))
      : []),
    hasAny(preferredText, [/cloud/i]) ? "Cloud" : "",
  ]);

  return {
    primaryTechnologies,
    supportingTools,
    adjacentTechnologies,
    preferredTechnologies,
  };
}

function orderedTechnologies(items: string[]) {
  const order = [
    "Java 11+",
    "Java 17+",
    "Java",
    "Spring Boot",
    "Spring Data JPA",
    "JavaScript",
    "React",
    "Next.js",
    "Node.js",
    "NestJS",
    "HTML",
    "CSS",
    "REST API",
    "MSSQL",
    "SQL",
    "NoSQL",
    "PostgreSQL",
    "MySQL",
    "MongoDB",
    "Docker",
    "Git",
    "CI/CD",
    "Unity",
    "C#",
    "iOS",
    "Android",
    "React",
    "Angular",
    "Vue.js",
    "Microservices",
    "Cloud",
    "AWS",
    "Azure",
    "JUnit",
    "Mockito",
  ];
  const cleaned = dedupe(items.filter(Boolean));
  return [
    ...order.filter((item) => cleaned.includes(item)),
    ...cleaned.filter((item) => !order.includes(item)),
  ];
}

function classifyRoleFamily(
  text: string,
  technologies: string[],
  technologyGroups: TechnologyGroups,
  sections: JobPostSections
) {
  if (isTechnicalSupportText(text)) return "Other";
  if (isGameDevelopmentText([sections.position, sections.responsibilities, sections.required].join("\n"))) {
    return "Game Development";
  }
  if (isFrontendHeavyText(text, sections)) return "Frontend";

  const frontendPrimarySignals = countMatches(
    [sections.position, sections.responsibilities, sections.required].join("\n"),
    [/frontend developer/i, /frontend gelişt/i, /component/i, /responsive/i, /design system/i, /ui\b/i]
  );
  const frontendLowIntent = countMatches(sections.required, [
    /çalışmaya istekli/i,
    /aşinal/i,
    /temel bilgi/i,
  ]);
  const fullStackScore =
    countMatches([sections.position, sections.responsibilities, sections.required].join("\n"), [
      /full[-\s]+stack/i,
      /end[-\s]+to[-\s]+end/i,
      /frontend.{0,80}backend|backend.{0,80}frontend/i,
    ]) +
    technologies.filter((technology) =>
      /JavaScript|React|Next\.js|Node\.js|NestJS|REST API|MSSQL/.test(technology)
    ).length;
  const backendScore =
    technologyGroups.primaryTechnologies.filter((technology) =>
      [
        "Java",
        "Java 11+",
        "Java 17+",
        "Spring Boot",
        "Spring Data JPA",
        "REST API",
        "SQL",
        "NoSQL",
        "PostgreSQL",
        "MySQL",
        "MongoDB",
        "MSSQL",
        "Node.js",
        "NestJS",
      ].includes(technology)
    ).length +
    countMatches(text, [/server-side/i, /backend/i, /veri erişimi/i, /yazılım geliştirme/i]);
  const frontendScore =
    frontendPrimarySignals +
    technologies.filter((technology) => /React|Angular|Vue/.test(technology)).length -
    frontendLowIntent;
  const dataScore = countMatches(text, [/data analyst/i, /python/i, /dashboard/i, /metrik/i, /analytics/i]);
  const platformScore = countMatches(text, [/devops/i, /platform/i, /monitoring/i, /backup/i, /recovery/i, /kubernetes/i]);

  if (isGameDevelopmentText(text)) return "Game Development";
  if (isJavaScriptFullStackText(text)) return "Full-stack";
  if (fullStackScore >= 5 && frontendScore >= 2 && backendScore >= 2) return "Full-stack";
  if (backendScore >= 4 && frontendScore >= 3) return "Full-stack";
  if (backendScore >= 3 && backendScore >= frontendScore) return "Backend";
  if (frontendScore >= 2 && frontendScore > backendScore) return "Frontend";
  if (platformScore >= 3) return "DevOps/Platform";
  if (dataScore >= 2) return "Data/Analytics";
  return inferRoleFamilyLabel(text, technologies);
}

function hasJavaSpringBackendStack(groups: TechnologyGroups) {
  return (
    groups.primaryTechnologies.some((technology) =>
      ["Java", "Java 11+", "Java 17+"].includes(technology)
    ) &&
    groups.primaryTechnologies.some((technology) =>
      /Spring Boot|Spring Data JPA|REST API/.test(technology)
    )
  );
}

function hasJavaScriptFullStackStack(groups: TechnologyGroups, text: string) {
  const stackText = groups.primaryTechnologies.join(" ");
  return (
    isJavaScriptFullStackText(text) ||
    (/JavaScript|React|Next\.js/.test(stackText) && /Node\.js|NestJS|REST API/.test(stackText))
  );
}

function isJavaScriptFullStackText(text: string) {
  const fullStackSignal = /full[-\s]+stack|end[-\s]+to[-\s]+end|frontend.{0,80}backend|backend.{0,80}frontend/i.test(text);
  const frontendSignal = /react(?:\.js)?|next(?:\.js|js)?|frontend|html|css|responsive/i.test(text);
  const backendSignal = /node(?:\.js)?|nest(?:\.js|js)?|backend|rest(?:ful)? api|service integrations?/i.test(text);
  return fullStackSignal && frontendSignal && backendSignal;
}

function isFrontendHeavyText(text: string, sections?: JobPostSections) {
  const roleText = sections
    ? [sections.position, sections.responsibilities, sections.required].join("\n")
    : text;
  const frontendSignals = countMatches(roleText, [
    /react/i,
    /component/i,
    /ui state/i,
    /browser rendering/i,
    /form validation/i,
    /loading and error states/i,
    /frontend debugging/i,
    /responsive/i,
  ]);
  const strongBackendSignals = countMatches(roleText, [
    /backend architecture/i,
    /backend development/i,
    /node(?:\.js)?.{0,80}backend/i,
    /nest(?:\.js|js)/i,
    /restful api development/i,
    /database operations/i,
  ]);
  const backendOnlyPreferredOrBasic =
    /preferred[:\s].{0,160}(node(?:\.js)?|basic api familiarity|api familiarity)/i.test(text) ||
    /node(?:\.js)?.{0,80}(preferred|basic|familiarity)/i.test(text);
  return (
    /90\s*(?:percent|%)\s+react|frontend[-\s]+heavy/i.test(text) ||
    (frontendSignals >= 4 && strongBackendSignals === 0 && backendOnlyPreferredOrBasic)
  );
}

function isGameDevelopmentText(text: string) {
  const normalized = normalizeForSourceCompare(text);
  const gameSignals = countMatches(normalized, [
    /unity/i,
    /c#|c sharp/i,
    /gameplay/i,
    /mobile game/i,
    /hybrid casual/i,
    /cpu.*gpu.*memory|profiling|performance optimization/i,
    /animation|audio/i,
  ]);
  return (
    /game developer|oyun geliştir|game development|mobile games?|hybrid casual|gameplay/i.test(
      text
    ) &&
    gameSignals >= 2
  );
}

function isGameDevelopmentAnalysis(
  text: string,
  groups: TechnologyGroups,
  roleFamily?: string | null
) {
  return (
    roleFamily === "Game Development" ||
    isGameDevelopmentText(text) ||
    (groups.primaryTechnologies.some((technology) => /Unity|C#/.test(technology)) &&
      groups.primaryTechnologies.length >= 2)
  );
}

function inferBackendTitle(text: string, groups: TechnologyGroups) {
  if (!hasJavaSpringBackendStack(groups)) return null;
  if (/frontend/i.test(text) && !groups.adjacentTechnologies.length) {
    return "Java Software Developer – Backend ağırlıklı";
  }
  return "Java Backend Developer";
}

function normalizeBackendResponsibilities(
  text: string,
  groups: TechnologyGroups
) {
  const values = [
    hasJavaSpringBackendStack(groups)
      ? "Java ve Spring Boot ile backend servisleri geliştirir."
      : null,
    groups.primaryTechnologies.some((item) => /REST API/.test(item))
      ? "REST API davranışı, validasyon ve hata yönetimi üzerinde çalışır."
      : null,
    groups.primaryTechnologies.some((item) => /Spring Data JPA|SQL|NoSQL|PostgreSQL|MySQL|MongoDB/.test(item))
      ? "Spring Data JPA ve SQL/NoSQL veri erişimiyle kurumsal uygulama akışlarını destekler."
      : null,
    hasAny(text, [/OOP|Clean Code|Design Patterns|Unit Testing/i])
      ? "OOP, Clean Code ve unit test farkındalığıyla sürdürülebilir yazılım üretir."
      : null,
  ];
  return dedupe(values.filter(Boolean) as string[]);
}

function normalizeDbaResponsibilities(text: string) {
  const candidates = [
    {
      label: "PostgreSQL ortamlarının günlük operasyonunu destekler.",
      pattern: /PostgreSQL|database health|database operations/i,
    },
    {
      label: "Monitoring, availability ve capacity metriklerini takip eder.",
      pattern: /monitor|Prometheus|Grafana|availability|capacity/i,
    },
    {
      label: "Backup/recovery süreçlerinde doğrulama ve destek sağlar.",
      pattern: /backup|recovery/i,
    },
    {
      label: "Log analizi ve ilk kök neden incelemesine katkı verir.",
      pattern: /log|slow quer|lock|root cause|investigate/i,
    },
    {
      label: "Patroni, PgBouncer ve HAProxy tabanlı HA süreçlerinde DBA ekibine destek olur.",
      pattern: /Patroni|PgBouncer|HAProxy|high availability|HA\b/i,
    },
    {
      label: "Rutin bakım işlemleri ve teknik dokümantasyon süreçlerine destek olur.",
      pattern: /document|documentation|maintenance|bakım/i,
    },
  ];
  return candidates
    .filter((item) => item.pattern.test(text))
    .map((item) => item.label);
}

function normalizeFullStackResponsibilities(
  text: string,
  groups: TechnologyGroups
) {
  const values = [
    hasAny(text, [/frontend and backend|end[- ]to[- ]end|full[- ]stack/i])
      ? "Frontend ve backend geliştirme süreçlerinde uçtan uca feature geliştirir."
      : null,
    groups.primaryTechnologies.some((item) => /React|Next\.js|HTML|CSS/.test(item))
      ? "React/Next.js, HTML/CSS ve responsive UI davranışı üzerinde çalışır."
      : null,
    groups.primaryTechnologies.some((item) => /Node\.js|NestJS|REST API/.test(item))
      ? "Node.js/NestJS tabanlı REST API akışları ve servis entegrasyonları geliştirir."
      : null,
    groups.primaryTechnologies.some((item) => /MSSQL|SQL/.test(item)) ||
    /relational databases?|query optimizations?/i.test(text)
      ? "MSSQL/ilişkisel veri erişimi, sorgu optimizasyonu ve performans farkındalığıyla çalışır."
      : null,
    /AI-powered|Vector DB|embeddings?|RAG/i.test(text)
      ? "Gerektiğinde AI-powered özellikler, Vector DB, embeddings veya RAG entegrasyonlarına katkı verir."
      : null,
  ];
  return dedupe(values.filter(Boolean) as string[]);
}

function normalizeGameResponsibilities(text: string, groups: TechnologyGroups) {
  const candidates = [
    {
      label: "Unity ile hybrid-casual mobil oyun özellikleri geliştirir ve bakımını yapar.",
      pattern: /develop and maintain.{0,120}Unity|Unity.{0,120}mobile games?|hybrid[- ]casual/i,
    },
    {
      label: "Gameplay sistemleri ile UI, audio ve animation sistemlerini entegre eder.",
      pattern: /gameplay.{0,120}(UI|audio|animation)|UI.{0,120}audio.{0,80}animation/i,
    },
    {
      label: "CPU, GPU ve memory performansını profiling kanıtlarıyla optimize eder.",
      pattern: /CPU.{0,40}GPU.{0,40}memory|profiling|profile.{0,80}performance|performance optimization/i,
    },
    {
      label: "Özellikleri implementation aşamasından release’e kadar sahiplenir.",
      pattern: /own features?.{0,120}release|implementation.{0,80}release/i,
    },
    {
      label: "C# kod kalitesi ve yazılım mimarisi kararlarını sürdürülebilir şekilde açıklar.",
      pattern: /C#.{0,120}(architecture|best practices)|software architecture.{0,80}best practices/i,
    },
  ];
  const values = candidates
    .filter((item) => item.pattern.test(text))
    .map((item) => item.label);
  if (!values.length && groups.primaryTechnologies.some((item) => /Unity|C#/.test(item))) {
    values.push("Unity/C# oyun geliştirme akışında kod ve sistem davranışını inceler.");
  }
  return dedupe(values).slice(0, 8);
}

function normalizeRequiredSkills(
  text: string,
  technologies: string[],
  technologyGroups: TechnologyGroups,
  isDbaRole: boolean
) {
  const backendCandidates = [
    { label: "Java ile yazılım geliştirme", pattern: /\bjava\b/i },
    { label: "Spring Boot", pattern: /\bspring\s+boot\b/i },
    { label: "Spring Data JPA", pattern: /\bspring\s+data\s+jpa\b|\bjpa\b/i },
    { label: "REST API", pattern: /\brest\s*api\b|\brestful\b/i },
    {
      label: "SQL veya NoSQL veri tabanı kullanımı",
      pattern: /\bSQL\b|NoSQL|PostgreSQL|MySQL|MongoDB/i,
    },
    { label: "OOP farkındalığı", pattern: /\bOOP\b|nesne yönelimli/i },
    { label: "Clean Code farkındalığı", pattern: /clean code/i },
    { label: "Design Patterns farkındalığı", pattern: /design patterns/i },
    { label: "Unit Testing farkındalığı", pattern: /unit testing|unit test/i },
    { label: "Problem çözme", pattern: /problem|problem çözme|analiz/i },
    {
      label: "Teknik dokümantasyon okuyabilme",
      pattern: /technical documentation|dokümantasyon|doküman|döküman/i,
    },
  ];
  const dbaCandidates = [
    { label: "PostgreSQL administration", pattern: /PostgreSQL/i },
    {
      label: "SQL ve ilişkisel veritabanı temelleri",
      pattern: /\bSQL\b|relational database|ilişkisel/i,
    },
    { label: "Linux ortamı", pattern: /Linux|command line/i },
    {
      label: "PostgreSQL backup/recovery temelleri",
      pattern: /backup|recovery/i,
    },
    {
      label: "Transaction ve locking mekanizmaları",
      pattern: /transaction|lock|locking/i,
    },
    {
      label: "Database performance temelleri",
      pattern: /performance|slow quer|capacity/i,
    },
    {
      label: "Patroni tabanlı PostgreSQL cluster desteği",
      pattern: /Patroni|cluster|high availability|HA\b/i,
    },
    { label: "Problem çözme", pattern: /problem|investigate|troubleshoot/i },
    {
      label: "Teknik dokümantasyon okuyabilme",
      pattern: /technical documentation|dokümantasyon|doküman/i,
    },
    {
      label: "Açık yazılı teknik iletişim",
      pattern: /written communication|clear.*communication|technical communication/i,
    },
  ];
  const gameCandidates = [
    { label: "Unity ile oyun geliştirme", pattern: /\bunity\b/i },
    { label: "C# kodlama", pattern: /(?:^|[^a-z0-9])c#(?=$|[^a-z0-9])|\bc sharp\b/i },
    {
      label: "Gameplay sistemleri geliştirme",
      pattern: /gameplay|game systems?/i,
    },
    {
      label: "Mobil performans optimizasyonu",
      pattern: /CPU|GPU|memory|profiling|performance optimization|mobile performance/i,
    },
    {
      label: "Yazılım mimarisi ve best practices farkındalığı",
      pattern: /software architecture|best practices/i,
    },
    {
      label: "Feature ownership",
      pattern: /own features?|implementation.{0,80}release/i,
    },
    { label: "Teknik dokümantasyon okuyabilme", pattern: /english|documentation/i },
  ];
  const fullStackCandidates = [
    { label: "JavaScript ecosystem", pattern: /\bjavascript\b|javascript ecosystem/i },
    { label: "React.js", pattern: /\breact(?:\.js)?\b/i },
    { label: "Next.js", pattern: /\bnext(?:\.js|js)?\b/i },
    { label: "Node.js", pattern: /\bnode(?:\.js)?\b/i },
    { label: "NestJS", pattern: /\bnest(?:\.js|js)?\b/i },
    { label: "HTML", pattern: /\bhtml\b/i },
    { label: "CSS", pattern: /\bcss\b/i },
    { label: "Responsive UI development", pattern: /responsive UI|responsive/i },
    { label: "RESTful API design/development/integration", pattern: /restful api|rest api/i },
    { label: "MSSQL veya relational database experience", pattern: /\bmssql\b|relational databases?/i },
    { label: "Git", pattern: /\bgit\b/i },
    { label: "Frontend ve backend feature development", pattern: /frontend.{0,80}backend|backend.{0,80}frontend|end[- ]to[- ]end|full[- ]stack/i },
    { label: "Problem çözme", pattern: /problem|analytical thinking|analitik/i },
    { label: "Teknik dokümantasyon okuyabilme", pattern: /technical documentation|english/i },
  ];
  const candidates = isDbaRole
    ? [...backendCandidates, ...dbaCandidates]
    : isGameDevelopmentAnalysis(text, technologyGroups)
      ? gameCandidates
    : hasJavaScriptFullStackStack(technologyGroups, text)
      ? fullStackCandidates
    : backendCandidates;
  const technologyDriven = technologies
    .filter((item) => isDbaRole && /Oracle Database/.test(item))
    .map(() => "Oracle Database temelleri");
  return dedupe([
    ...candidates
      .filter((item) => item.pattern.test(text))
      .map((item) => item.label),
    ...technologyGroups.primaryTechnologies
      .filter((technology) =>
        [
          "Java",
          "Java 11+",
          "Java 17+",
          "Spring Boot",
          "Spring Data JPA",
          "REST API",
          "PostgreSQL",
          "MySQL",
          "MongoDB",
          "MSSQL",
          "JavaScript",
          "React",
          "Next.js",
          "Node.js",
          "NestJS",
          "HTML",
          "CSS",
          "Unity",
          "C#",
        ].includes(technology)
      )
      .map((technology) =>
        /PostgreSQL|MySQL|MongoDB/.test(technology)
          ? "SQL veya NoSQL veri tabanı kullanımı"
          : /MSSQL/.test(technology)
            ? "MSSQL veya relational database experience"
          : /Unity/.test(technology)
            ? "Unity ile oyun geliştirme"
          : /C#/.test(technology)
            ? "C# kodlama"
          : technology
      ),
    ...technologyDriven,
  ]);
}

function normalizePreferredSkills(text: string, technologyGroups: TechnologyGroups) {
  const candidates = [
    { label: "Docker", pattern: /\bdocker\b/i },
    { label: "Git", pattern: /\bgit\b/i },
    { label: "CI/CD", pattern: /\bci\/cd\b|\bci-cd\b/i },
    {
      label: "Frontend teknolojilerine temel aşinalık veya çalışma isteği",
      pattern: /React|Angular|Vue\.?js?|frontend teknolojilerinden.*istekli/i,
    },
    { label: "Microservice mimarisi", pattern: /microservice|mikroservis/i },
    { label: "Cloud", pattern: /\bCloud\b|AWS|Azure/i },
    { label: "Test otomasyonu", pattern: /test otomasyonu|JUnit|Mockito/i },
    { label: "PostgreSQL Streaming Replication", pattern: /streaming replication|replication/i },
    { label: "HA/clustering concepts", pattern: /HA\b|high availability|cluster/i },
    { label: "PgBouncer / HAProxy", pattern: /PgBouncer|HAProxy/i },
    { label: "Monitoring/observability", pattern: /Prometheus|Grafana|monitoring|observability/i },
    { label: "Oracle Database administration basics", pattern: /Oracle Database|Oracle/i },
    { label: "Bash/Shell/Python scripting", pattern: /Bash|Shell|Python|scripting/i },
    { label: "Performance troubleshooting", pattern: /performance|troubleshooting|slow quer/i },
    { label: "AI-powered applications", pattern: /AI-powered applications?|AI powered/i },
    { label: "Vector DB", pattern: /Vector DB|vector database/i },
    { label: "Embeddings", pattern: /embeddings?/i },
    { label: "RAG architecture", pattern: /\bRAG\b|RAG architecture/i },
    { label: "Shipped casual veya hybrid-casual oyun deneyimi", pattern: /shipped.{0,80}(casual|hybrid)|hybrid[- ]casual/i },
    { label: "iOS / Android build pipeline farkındalığı", pattern: /\bios\b|\bandroid\b|build pipeline/i },
  ];
  return dedupe(
    [
      ...technologyGroups.supportingTools,
      ...technologyGroups.adjacentTechnologies
        .filter((technology) => /React|Angular|Vue/.test(technology))
        .map(() => "Frontend teknolojilerine temel aşinalık veya çalışma isteği"),
      ...technologyGroups.preferredTechnologies.map((technology) => {
        if (/Microservices/.test(technology)) return "Microservice mimarisi";
        if (/AWS|Azure/.test(technology)) return "Cloud";
        if (/JUnit|Mockito/.test(technology)) return "Test otomasyonu";
        return technology;
      }),
      ...candidates.filter((item) => item.pattern.test(text)).map((item) => item.label),
    ]
  );
}

function extractCultureSignals(text: string) {
  const signals = [
    hasAny(text, [/ownership/i, /sahiplen/i]) ? "ownership" : null,
    hasAny(text, [/humility/i, /alçakgönüll/i]) ? "humility" : null,
    hasAny(text, [/data[- ]driven/i, /veri odak/i]) ? "data-driven" : null,
    hasAny(text, [/growth mindset/i, /gelişim/i]) ? "growth mindset" : null,
  ];
  return dedupe(signals.filter(Boolean) as string[]);
}

function inferRoleFamilyLabel(text: string, technologies: string[]) {
  if (isGameDevelopmentText(text)) return "Game Development";
  if (isJavaScriptFullStackText(text)) return "Full-stack";
  if (hasAny(text, [/frontend|react|ui/i])) return "Frontend";
  if (hasAny(text, [/backend|api|node|\bjava\b|\.net/i])) return "Backend";
  if (hasAny(text, [/data|analytics|sql|database/i])) {
    return "Data/Analytics";
  }
  if (technologies.some((item) => /docker|kubernetes|aws|azure/i.test(item))) {
    return "DevOps/Platform";
  }
  return null;
}

function isTechnicalSupportText(text: string) {
  return hasAny(text, [
    /technical support/i,
    /customer support/i,
    /müşteri destek/i,
    /destek uzman/i,
    /ticket/i,
    /sorun kaydı/i,
  ]);
}

function isStrongDbaRole(text: string) {
  if (
    hasAny(text, [
      /database administrator/i,
      /\bdba\b/i,
      /veri tabanı yönetic/i,
      /database administration/i,
    ])
  ) {
    return true;
  }

  const dbaSignals = countMatches(text, [
    /backup.{0,40}recovery|recovery.{0,40}backup|backup/i,
    /replication|replication lag|streaming replication/i,
    /patroni|pgbouncer|haproxy|cluster|high availability|\bHA\b|failover/i,
    /database monitoring|monitoring.{0,80}database|on[- ]call.{0,80}database|database.{0,80}incident/i,
    /instance configuration|capacity planning|patching|upgrades/i,
    /postgresql administration|oracle database administration/i,
  ]);
  const hasDatabaseContext = /database|postgresql|oracle|mssql|sql server/i.test(text);
  return hasDatabaseContext && dbaSignals >= 2;
}

function inferSeniority(text: string) {
  if (/\bsenior\b/i.test(text)) return "Senior";
  if (/\bmid\b|\bmiddle\b/i.test(text)) return "Mid";
  if (/\bminimum\s+2\s+years?\b|\bat least\s+2\s+years?\b|\b2\s*\+?\s+years?\b/i.test(text)) {
    return "Junior+";
  }
  if (/\bjunior\+?\b/i.test(text)) return "Junior";
  if (/\bintern\b|stajyer/i.test(text)) return "Intern";
  return null;
}

function buildSuccessExpectation(
  text: string,
  isDbaRole: boolean,
  roleFamily?: string | null,
  technologyGroups?: TechnologyGroups
) {
  if (isDbaRole) {
    return "Başarılı aday veritabanı operasyon problemini temel kanıtlarla inceler, monitoring/log sinyallerini doğru sıraya koyar, riskleri açıklar ve gerektiğinde doğru eskalasyon yapar.";
  }

  if (
    roleFamily === "Backend" &&
    technologyGroups &&
    hasJavaSpringBackendStack(technologyGroups)
  ) {
    return "Başarılı aday Java/Spring backend akışında REST API davranışını, veri erişimini, hata yönetimini ve temel test yaklaşımını kanıtlarla açıklayabilmelidir.";
  }

  if (
    roleFamily === "Full-stack" &&
    technologyGroups &&
    hasJavaScriptFullStackStack(technologyGroups, text)
  ) {
    return "Başarılı aday React/Next.js frontend davranışı ile Node.js/NestJS API ve MSSQL/ilişkisel veri erişimi arasındaki uçtan uca akışı, validation/error handling ve performans farkındalığıyla açıklayabilmelidir.";
  }

  if (
    technologyGroups &&
    isGameDevelopmentAnalysis(text, technologyGroups, roleFamily)
  ) {
    return "Başarılı aday Unity/C# oyun geliştirme akışında gameplay davranışını, sistem sınırlarını ve CPU/GPU/memory performans kanıtlarını açık şekilde ayrıştırabilmelidir.";
  }

  const snippet = findSnippet(text, [/success/i, /başarılı/i, /expectation/i]);
  return snippet;
}

function buildCompanyMismatchWarnings(
  extractedCompanyName?: string | null,
  currentCompanyName?: string | null
) {
  if (!extractedCompanyName || !currentCompanyName) return [];
  const extracted = normalizeCompanyNameForCompare(extractedCompanyName);
  const current = normalizeCompanyNameForCompare(currentCompanyName);
  if (!extracted || !current || extracted === current) return [];
  return [
    `İlan metnindeki firma adı ${extractedCompanyName}, giriş yapan firma hesabı ${currentCompanyName}. Bu demo/test olabilir; devam etmeden kontrol edin.`,
  ];
}

function normalizeCompanyNameForCompare(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/\b(a\.ş\.|as|inc|ltd|limited|şirketi|company)\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .trim();
}

function extractSectionItems(text: string, headingPatterns: RegExp[]) {
  const block = extractBlock(text, headingPatterns);
  if (!block) return [];
  return cleanListItems(
    block
      .split(/\n|•|- |\* |;|\u2022/g)
      .map((line) => line.trim())
      .filter(Boolean)
  );
}

function extractBlock(text: string, headingPatterns: RegExp[]) {
  const lines = text.split(/\n+/);
  const startIndex = lines.findIndex((line) =>
    headingPatterns.some((pattern) => pattern.test(line))
  );
  if (startIndex === -1) return null;

  const body: string[] = [];
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    if (
      body.length &&
      HEADINGS.some((heading) =>
        new RegExp(`^${escapeRegExp(heading)}\\b`, "i").test(line)
      )
    ) {
      break;
    }
    body.push(line);
    if (body.length >= 12) break;
  }

  return body.join("\n");
}

function cleanListItems(items: string[]) {
  return dedupe(
    items
      .map((item) =>
        item
          .replace(/^[-*•\d.)\s]+/, "")
          .replace(/\s+/g, " ")
          .trim()
      )
      .filter((item) => item.length > 4 && item.length < 220)
  );
}

function sentencesWith(text: string, patterns: RegExp[]) {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter((item) => patterns.some((pattern) => pattern.test(item)))
    .map(clampSnippet);
}

function normalizeWorkModel(snippet: string | null) {
  if (!snippet) return null;
  if (/remote/i.test(snippet)) return "remote";
  if (/hybrid|hibrit/i.test(snippet)) return "hybrid";
  if (/office|ofis/i.test(snippet)) return "office";
  return "unspecified";
}

function normalizeSalarySnippet(snippet: string) {
  return snippet.replace(/\s+/g, " ").trim();
}

function normalizeEmploymentType(snippet: string | null) {
  if (!snippet) return null;
  if (/full[- ]time|tam zamanlı/i.test(snippet)) return "full-time";
  if (/part[- ]time|yarı zamanlı/i.test(snippet)) return "part-time";
  return snippet;
}

function normalizeStartDate(snippet: string) {
  if (/immediately|hemen/i.test(snippet)) return "Hemen";
  return snippet;
}

function mapRoleFamily(value?: string | null): (typeof ROLE_FAMILIES)[number] {
  if (!value) return "Other";
  if (ROLE_FAMILIES.includes(value as (typeof ROLE_FAMILIES)[number])) {
    return value as (typeof ROLE_FAMILIES)[number];
  }
  if (/database|data/i.test(value)) return "Data/Analytics";
  if (/platform|infrastructure|devops/i.test(value)) return "DevOps/Platform";
  if (/frontend/i.test(value)) return "Frontend";
  if (/backend/i.test(value)) return "Backend";
  return "Other";
}

function mapSeniority(value?: string | null): (typeof SENIORITIES)[number] {
  if (!value) return "Junior";
  if (SENIORITIES.includes(value as (typeof SENIORITIES)[number])) {
    return value as (typeof SENIORITIES)[number];
  }
  if (/senior/i.test(value)) return "Senior";
  if (/mid/i.test(value)) return "Mid";
  if (/intern/i.test(value)) return "Intern";
  return "Junior";
}

function isSkillAtlasArea(
  value: string
): value is (typeof SKILL_ATLAS_AREAS)[number] {
  return SKILL_ATLAS_AREAS.includes(value as (typeof SKILL_ATLAS_AREAS)[number]);
}

function bulletLines(items: string[]) {
  return items.map((item) => `- ${item}`).join("\n");
}

function dedupe<T>(items: T[]) {
  return Array.from(new Set(items));
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
