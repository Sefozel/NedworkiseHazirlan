import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  SECTOR_CATALOG,
  SECTOR_CATALOG_LABELS,
  findSectorCatalogItem,
  normalizeSectorLookupKey,
} from "../lib/sector-catalog";
import {
  buildCatalogJobSectorSelection,
  buildCustomJobSectorSelection,
  buildJobSectorSelectionFromCompanyProfile,
  isSameJobSectorIdentity,
  normalizeSectorForGrouping,
  resolveIncomingJobSectorSelection,
  resolvePersistedJobSectorSelection,
  validateCustomSectorLabel,
  validateJobSectorSelection,
} from "../lib/job-sector-selection";
import { buildJobSectorSelectorOptions } from "../lib/job-sector-selector-options";
import { canonicalizeImportedSector } from "../lib/job-post-import/sector-canonicalization";
import {
  buildEvaluationPlanInput,
  buildEvaluationPlanInputHash,
} from "../lib/evaluation-framework/input";
import { isEvaluationPlanStale } from "../lib/evaluation-framework/plan";
import type { ApprovedEvaluationPlan } from "../lib/evaluation-framework/types";
import { buildScenarioGenerationFingerprintInput } from "../lib/scenario-generation-jobs";
import { aggregateSectorInsights } from "../lib/admin/sector-insights";
import {
  buildJobAnalysis,
  jobAnalysisInputSchema,
  type JobAnalysisInput,
} from "../lib/job-analysis";
import { buildJobAnalysisCreateData } from "../lib/job-analysis-create-data";
import { buildPublishedJobPresentation } from "../lib/published-job-presentation";

function main() {
  catalogContract();
  validationContract();
  incomingSelectionContract();
  selectorContract();
  importContract();
  readPrecedenceContract();
  snapshotPersistenceContract();
  identityContract();
  adminAggregationContract();
  console.log("job-sector-selection.test.ts PASS");
}

function catalogContract() {
  const ids = new Set<string>();
  const normalizedLabels = new Set<string>();
  const ownerByLookupKey = new Map<string, string>();
  for (const item of SECTOR_CATALOG) {
    assert.match(item.id, /^[a-z0-9]+(?:_[a-z0-9]+)*$/);
    assert.equal(ids.has(item.id), false, `Duplicate catalog id: ${item.id}`);
    ids.add(item.id);
    const normalizedLabel = normalizeSectorLookupKey(item.label);
    assert.equal(
      normalizedLabels.has(normalizedLabel),
      false,
      `Duplicate normalized label: ${item.label}`
    );
    normalizedLabels.add(normalizedLabel);
    for (const candidate of [item.label, ...item.aliases]) {
      const key = normalizeSectorLookupKey(candidate);
      const owner = ownerByLookupKey.get(key);
      assert.ok(
        !owner || owner === item.id,
        `Catalog lookup collision: ${candidate} (${owner} / ${item.id})`
      );
      ownerByLookupKey.set(key, item.id);
    }
  }

  const requiredLabels = [
    "AI / ML",
    "SaaS",
    "Software / Technology",
    "E-commerce",
    "Marketplace",
    "Fintech",
    "Gaming",
    "Telecom",
    "Logistics",
    "EdTech",
    "HealthTech",
    "Internal Tools",
    "Banking / Financial Services",
    "Insurance / InsurTech",
    "Cybersecurity",
    "Retail / Consumer Goods",
    "Manufacturing / Industrial",
    "Energy / Utilities",
    "Automotive / Mobility",
    "Travel / Hospitality",
    "Media / Entertainment",
    "Real Estate / PropTech",
    "HR / HRTech",
    "Professional Services / Consulting",
    "Public Sector / Defense",
    "Construction / Infrastructure",
    "Legal / LegalTech",
    "Advertising / Marketing / AdTech",
    "Food / Delivery",
    "Agriculture / AgriTech",
  ];
  assert.deepEqual([...SECTOR_CATALOG_LABELS], requiredLabels);
  assert.equal(SECTOR_CATALOG_LABELS.includes("Other" as never), false);
  assert.equal(findSectorCatalogItem("Lojistik")?.id, "logistics");
  assert.equal(findSectorCatalogItem("Cyber Security")?.id, "cybersecurity");
  assert.equal(findSectorCatalogItem("internal tools")?.id, "internal_tools");
  assert.equal(findSectorCatalogItem("ai / ml")?.id, "ai_ml");
  assert.equal(findSectorCatalogItem("technology"), null);
}

function validationContract() {
  const profile = buildJobSectorSelectionFromCompanyProfile("  Lojistik  ");
  assert.deepEqual(profile, {
    source: "COMPANY_PROFILE",
    catalogId: "logistics",
    label: "Lojistik",
  });
  assert.equal(buildJobSectorSelectionFromCompanyProfile("  "), null);

  const catalog = validateJobSectorSelection({
    source: "CATALOG",
    catalogId: "cybersecurity",
    label: "Fake label",
  });
  assert.equal(catalog.ok, true);
  if (catalog.ok) assert.equal(catalog.selection.label, "Cybersecurity");

  assert.equal(
    validateJobSectorSelection({
      source: "CATALOG",
      catalogId: "does_not_exist",
      label: "Anything",
    }).ok,
    false
  );
  const authoritativeProfile = validateJobSectorSelection(
    {
      source: "COMPANY_PROFILE",
      catalogId: "fintech",
      label: "Client controlled",
    },
    { companyProfileSector: "Lojistik" }
  );
  assert.equal(authoritativeProfile.ok, true);
  if (authoritativeProfile.ok) {
    assert.equal(authoritativeProfile.selection.label, "Lojistik");
    assert.equal(authoritativeProfile.selection.catalogId, "logistics");
  }

  const custom = buildCustomJobSectorSelection(
    "  Denizcilik   ve Liman Teknolojileri  "
  );
  assert.equal(custom.ok, true);
  if (custom.ok) {
    assert.deepEqual(custom.selection, {
      source: "CUSTOM",
      catalogId: null,
      label: "Denizcilik ve Liman Teknolojileri",
    });
  }
  assert.equal(buildCustomJobSectorSelection(" ").ok, false);
  assert.equal(buildCustomJobSectorSelection("A").ok, false);
  assert.equal(buildCustomJobSectorSelection("x".repeat(101)).ok, false);
  assert.equal(buildCustomJobSectorSelection("Deniz\u0000cilik").ok, false);
  assert.equal(buildCustomJobSectorSelection("Denizcilik\nLiman").ok, false);
  assert.equal(buildCustomJobSectorSelection("Other").ok, false);
  assert.equal(buildCustomJobSectorSelection("Diğer").ok, false);
  assert.deepEqual(validateCustomSectorLabel("Ｆinans Teknolojileri"), {
    ok: true,
    label: "Finans Teknolojileri",
    issues: [],
  });
  assert.equal(
    validateJobSectorSelection({
      source: "CUSTOM",
      catalogId: "fintech",
      label: "Özel Finans",
    }).ok,
    false
  );
}

function incomingSelectionContract() {
  const catalog = resolveIncomingJobSectorSelection({ legacySector: "Lojistik" });
  assert.equal(catalog.ok, true);
  if (catalog.ok) {
    assert.equal(catalog.selection.source, "CATALOG");
    assert.equal(catalog.selection.catalogId, "logistics");
  }

  const legacyOther = resolveIncomingJobSectorSelection({ legacySector: "Other" });
  assert.equal(legacyOther.ok, true);
  if (legacyOther.ok) {
    assert.deepEqual(legacyOther.selection, {
      source: "LEGACY",
      catalogId: null,
      label: "Other",
    });
  }

  const legacyUnknown = resolveIncomingJobSectorSelection({
    legacySector: "Denizcilik ve Liman Teknolojileri",
  });
  assert.equal(legacyUnknown.ok, true);
  if (legacyUnknown.ok) {
    assert.equal(legacyUnknown.selection.source, "LEGACY");
    assert.equal(
      legacyUnknown.selection.label,
      "Denizcilik ve Liman Teknolojileri"
    );
  }

  assert.equal(
    resolveIncomingJobSectorSelection({
      sectorSelection: { source: "COMPANY_PROFILE", label: "Fake" },
      companyProfileSector: "",
    }).ok,
    false
  );
}

function selectorContract() {
  const model = buildJobSectorSelectorOptions({
    companyProfileSector: "Lojistik",
  });
  assert.equal(model.profileSelection?.label, "Lojistik");
  assert.equal(model.manualActionLabel, "Sektör adını kendiniz yazın");
  assert.equal(
    model.catalogItems.some((item) => item.id === "logistics"),
    false,
    "Profile catalog match must not be duplicated in the catalog section."
  );
  assert.equal(
    model.catalogItems.some((item) => String(item.label) === "Other"),
    false
  );

  const blank = buildJobSectorSelectorOptions({ companyProfileSector: null });
  assert.equal(blank.profileSelection, null);
  assert.equal(blank.catalogItems.length, SECTOR_CATALOG.length);

  const customSearch = buildJobSectorSelectorOptions({
    companyProfileSector: "Lojistik",
    search: "Denizcilik ve Liman Teknolojileri",
  });
  assert.equal(
    customSearch.customAction?.value,
    "Denizcilik ve Liman Teknolojileri"
  );
  const knownSearch = buildJobSectorSelectorOptions({
    search: "Siber Güvenlik",
  });
  assert.equal(knownSearch.customAction, null);
  assert.equal(knownSearch.catalogItems[0]?.id, "cybersecurity");
  assert.equal(
    buildJobSectorSelectorOptions({ search: "Other" }).customAction,
    null
  );
}

function importContract() {
  const known = canonicalizeImportedSector({
    importedSectorLabel: "Siber Güvenlik",
  });
  assert.equal(known.sectorSelection?.source, "CATALOG");
  assert.equal(known.sectorSelection?.catalogId, "cybersecurity");
  assert.equal(known.canonicalSector, "Cybersecurity");

  const unknown = canonicalizeImportedSector({
    importedSectorLabel: "Denizcilik ve Liman Teknolojileri",
    productType: "SaaS platform",
    companyDescription: "Technology company",
  });
  assert.equal(unknown.sectorSelection?.source, "CUSTOM");
  assert.equal(
    unknown.canonicalSector,
    "Denizcilik ve Liman Teknolojileri"
  );

  const noEvidence = canonicalizeImportedSector({
    importedSectorLabel: "Other",
    productType: "Payment dashboard",
  });
  assert.equal(noEvidence.sectorSelection, null);
  assert.equal(noEvidence.canonicalSector, "");
}

function readPrecedenceContract() {
  const columnsWin = resolvePersistedJobSectorSelection({
    sectorCatalogId: null,
    sectorLabel: "Denizcilik",
    sectorSource: "CUSTOM",
    draftInputJson: JSON.stringify({
      sectorSelection: {
        source: "CATALOG",
        catalogId: "fintech",
        label: "Fintech",
      },
      sector: "Fintech",
    }),
    scenarioBriefJson: JSON.stringify({ sector: "SaaS" }),
    companyProfile: { sector: "Lojistik" },
  });
  assert.equal(columnsWin?.label, "Denizcilik");
  assert.equal(columnsWin?.source, "CUSTOM");

  const snapshotWins = resolvePersistedJobSectorSelection({
    scenarioBriefJson: JSON.stringify({
      sectorSelection: {
        source: "COMPANY_PROFILE",
        catalogId: "logistics",
        label: "Lojistik",
      },
      sector: "Lojistik",
    }),
    companyProfile: { sector: "SaaS" },
  });
  assert.equal(snapshotWins?.label, "Lojistik");
  assert.equal(snapshotWins?.source, "COMPANY_PROFILE");

  const legacyOther = resolvePersistedJobSectorSelection({
    scenarioBriefJson: JSON.stringify({ sector: "Other" }),
    companyProfile: { sector: "Fintech" },
  });
  assert.deepEqual(legacyOther, {
    source: "LEGACY",
    catalogId: null,
    label: "Other",
  });

  const profileFallback = resolvePersistedJobSectorSelection({
    scenarioBriefJson: "{}",
    draftInputJson: "{}",
    companyProfile: { sector: "Lojistik" },
  });
  assert.equal(profileFallback?.source, "COMPANY_PROFILE");
  assert.equal(profileFallback?.label, "Lojistik");

  const presentation = buildPublishedJobPresentation(
    presentationRow({
      scenarioBriefJson: JSON.stringify({ sector: "Other" }),
      companySector: "Fintech",
    })
  );
  assert.equal(presentation.postingContext.sector, "Other");
  assert.equal(
    presentation.postingContext.sectorSelection?.source,
    "LEGACY"
  );
}

function snapshotPersistenceContract() {
  const input = baseInput({
    sector: "Denizcilik ve Liman Teknolojileri",
    sectorSelection: {
      source: "CUSTOM",
      catalogId: null,
      label: "Denizcilik ve Liman Teknolojileri",
    },
  });
  const { analysisOutput, scenarioBrief } = buildJobAnalysis(input);
  const data = buildJobAnalysisCreateData({
    companyProfileId: "company-1",
    input,
    analysisOutput,
    scenarioBrief,
  }) as Record<string, unknown>;
  assert.equal(data.sectorCatalogId, null);
  assert.equal(data.sectorLabel, "Denizcilik ve Liman Teknolojileri");
  assert.equal(data.sectorSource, "CUSTOM");
  assert.equal(data.sectorNormalized, "denizcilik ve liman teknolojileri");
  const draft = JSON.parse(String(data.draftInputJson)) as Record<string, unknown>;
  const brief = JSON.parse(String(data.scenarioBriefJson)) as Record<string, unknown>;
  assert.deepEqual(draft.sectorSelection, input.sectorSelection);
  assert.deepEqual(brief.sectorSelection, input.sectorSelection);
  assert.equal(draft.sector, input.sector);
  assert.equal(brief.sector, input.sector);
}

function identityContract() {
  const baseSource = {
    approvedJobAnalysisId: "pending-job-analysis",
    jobTitle: "Product Designer",
    roleFamily: "Other",
    seniority: "Mid",
    productType: "Buyer Protection",
    targetUsers: "Alıcılar",
    realJobProblem: "İptal ve iade akışı tutarsız.",
    responsibilities: "Akışları analiz et",
    coreSkills: ["UX research"],
    supportingSkills: [],
    preferredSkills: [],
    evaluationIntent: "balanced_evidence" as const,
    model: "test-model",
  };
  const fintech = buildEvaluationPlanInput({
    ...baseSource,
    sector: "Fintech",
    sectorCatalogId: "fintech",
  });
  const custom = buildEvaluationPlanInput({
    ...baseSource,
    sector: "Payment Operations",
    sectorCatalogId: null,
  });
  const fintechHash = buildEvaluationPlanInputHash(fintech, "test-model");
  const customHash = buildEvaluationPlanInputHash(custom, "test-model");
  assert.notEqual(fintechHash, customHash);
  const approvedPlan = {
    planInputHash: fintechHash,
  } as ApprovedEvaluationPlan;
  assert.equal(
    isEvaluationPlanStale({
      plan: approvedPlan,
      input: fintech,
      model: "test-model",
    }),
    false
  );
  assert.equal(
    isEvaluationPlanStale({
      plan: approvedPlan,
      input: custom,
      model: "test-model",
    }),
    true
  );
  assert.equal(
    fintechHash,
    buildEvaluationPlanInputHash(
      buildEvaluationPlanInput({
        ...baseSource,
        sector: " Fintech ",
        sectorCatalogId: "fintech",
      }),
      "test-model"
    )
  );

  const scenarioBase = {
    sector: "Fintech",
    sectorCatalogId: "fintech",
    productType: "Buyer Protection",
    jobTitle: "Product Designer",
    roleFamily: "Other",
    seniority: "Mid",
    realBusinessProblems: "İptal ve iade akışı tutarsız.",
    targetUsers: "Alıcılar",
    techStack: [],
    firstMonthResponsibilities: "Akışları analiz et",
    successDefinition: "Tutarlı akış",
    scenarioPreference: "Ürün/veri akışı senaryosu",
    criticalSkillAreas: [],
    evaluationPriorities: [],
    approvedEvaluationPlan: undefined,
  };
  const config = {
    promptVersion: "test-prompt",
    schemaVersion: "test-schema",
    model: "test-model",
  };
  const first = buildScenarioGenerationFingerprintInput({
    jobAnalysis: scenarioBase,
    config,
  });
  const second = buildScenarioGenerationFingerprintInput({
    jobAnalysis: {
      ...scenarioBase,
      sector: "Payment Operations",
      sectorCatalogId: undefined,
    },
    config,
  });
  assert.notEqual(hash(first), hash(second));

  const selectionA = buildCustomJobSectorSelection("Ödeme   Operasyonları");
  const selectionB = buildCustomJobSectorSelection("Ödeme Operasyonları");
  assert.equal(selectionA.ok && selectionB.ok, true);
  if (selectionA.ok && selectionB.ok) {
    assert.equal(isSameJobSectorIdentity(selectionA.selection, selectionB.selection), true);
  }
}

function adminAggregationContract() {
  const rows = [
    insightRow({
      id: "job-1",
      companyProfileId: "company-1",
      label: "Cyber Security",
      normalized: "cyber security",
      source: "CUSTOM",
      createdAt: "2026-01-01T00:00:00.000Z",
    }),
    insightRow({
      id: "job-2",
      companyProfileId: "company-2",
      label: "cyber   security",
      normalized: "cyber security",
      source: "CUSTOM",
      createdAt: "2026-02-01T00:00:00.000Z",
    }),
    insightRow({
      id: "job-3",
      companyProfileId: "company-3",
      label: "Cybersecurity",
      normalized: "cybersecurity",
      source: "CATALOG",
      catalogId: "cybersecurity",
      createdAt: "2026-03-01T00:00:00.000Z",
    }),
    {
      id: "job-4",
      jobTitle: "Port Specialist",
      companyProfileId: "company-4",
      createdAt: "2026-04-01T00:00:00.000Z",
      sectorCatalogId: null,
      sectorLabel: null,
      sectorSource: null,
      sectorNormalized: null,
      draftInputJson: "{}",
      scenarioBriefJson: "{}",
      companyProfile: {
        companyName: "Port Co",
        sector: "Denizcilik ve Liman Teknolojileri",
      },
    },
    insightRow({
      id: "job-5",
      companyProfileId: "company-5",
      label: "Cyber Security",
      normalized: "cyber security",
      source: "COMPANY_PROFILE",
      createdAt: "2026-05-01T00:00:00.000Z",
    }),
  ];
  const insights = aggregateSectorInsights(rows);
  const cyber = insights.find(
    (item) => item.normalizedSector === "cyber security"
  );
  assert.equal(cyber?.jobCount, 2);
  assert.equal(cyber?.companyCount, 2);
  assert.equal(cyber?.rawVariantCount, 2);
  assert.equal(cyber?.sourceDistribution.CUSTOM, 2);
  assert.equal(cyber?.catalogMatch, true);
  assert.equal(
    insights.some((item) => item.normalizedSector === "cybersecurity"),
    false,
    "Canonical catalog selections must not enter the custom insights table."
  );
  const profile = insights.find((item) =>
    item.normalizedSector.includes("denizcilik")
  );
  assert.equal(profile?.sourceDistribution.COMPANY_PROFILE, 1);
  assert.equal(
    cyber?.sourceDistribution.COMPANY_PROFILE,
    0,
    "A profile sector that now matches the catalog must stay out of the default custom table."
  );
}

function baseInput(overrides: Partial<JobAnalysisInput> = {}): JobAnalysisInput {
  return jobAnalysisInputSchema.parse({
    companyName: "Test Company",
    sector: "SaaS",
    productType: "B2B platform",
    targetUsers: "Operasyon ekipleri",
    companyDescription: "Operasyon ürünü geliştirir.",
    realBusinessProblems: "Kayıtlar eşleşmiyor.",
    jobTitle: "Frontend Developer",
    roleFamily: "Frontend",
    seniority: "Mid",
    jobPostText: "Frontend ürün geliştirme rolü.",
    firstMonthResponsibilities: "Akışı analiz et ve iyileştir.",
    successDefinition: "Tutarlı kullanıcı akışı.",
    techStack: ["React", "TypeScript"],
    mustHaveSkills: ["React"],
    niceToHaveSkills: ["Accessibility"],
    criticalSkillAreas: [],
    evaluationPriorities: [],
    candidateTimeLimit: "20 dakika",
    scenarioPreference: "Ürün/veri akışı senaryosu",
    ...overrides,
  });
}

function presentationRow({
  scenarioBriefJson,
  companySector,
}: {
  scenarioBriefJson: string;
  companySector: string;
}) {
  return {
    id: "job-presentation",
    companyProfileId: "company-presentation",
    jobTitle: "Product Designer",
    roleFamily: "Other",
    seniority: "Mid",
    jobPostText: "Ürün akışlarını analiz eder.",
    firstMonthResponsibilities: "Akışları incele.",
    successDefinition: "Tutarlı deneyim.",
    practicalHiringInfoJson: "{}",
    scenarioBriefJson,
    draftInputJson: "{}",
    candidateTimeLimit: "20 dakika",
    scenarioPackage: null,
    companyProfile: {
      companyName: "Test Company",
      sector: companySector,
      productType: "Platform",
      targetUsers: "Kullanıcılar",
      companyDescription: "Açıklama",
      realBusinessProblems: "Problem",
    },
  };
}

function insightRow({
  id,
  companyProfileId,
  label,
  normalized,
  source,
  catalogId = null,
  createdAt,
}: {
  id: string;
  companyProfileId: string;
  label: string;
  normalized: string;
  source: "CUSTOM" | "CATALOG" | "COMPANY_PROFILE";
  catalogId?: string | null;
  createdAt: string;
}) {
  return {
    id,
    jobTitle: `Job ${id}`,
    companyProfileId,
    createdAt,
    sectorCatalogId: catalogId,
    sectorLabel: label,
    sectorSource: source,
    sectorNormalized: normalized,
    draftInputJson: "{}",
    scenarioBriefJson: "{}",
    companyProfile: {
      companyName: `Company ${companyProfileId}`,
      sector: "SaaS",
    },
  };
}

function hash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

main();
