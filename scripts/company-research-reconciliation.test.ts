import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  detectClientRoleEvidence,
  ensureResearchCompatibility,
  isResearchCompatibleWithCurrentCompany,
  normalizeCompanyName,
  reconcileJobAndCompanyContext,
  researchCompanyContext,
  resolveCurrentCompanyIdentity,
  type CompanyResearchResult,
} from "../lib/company-research";

const hireFeedJobText = `
HireFeed is hiring for one of our clients. We are looking for a Machine Learning Engineer
with production ML, model deployment, data preprocessing and MLOps experience.
`;

function research(overrides: Partial<CompanyResearchResult> = {}): CompanyResearchResult {
  return {
    status: "success",
    companyNameInput: "HireFeed",
    companyNameCanonical: "HireFeed",
    officialWebsite: "https://hirefeed.example",
    sector: "HR Tech / Staffing",
    productType: "AI-curated contract and job feed",
    targetUsers: "contract workers and hiring teams",
    companySummary:
      "HireFeed is an AI-curated job feed and staffing marketplace.",
    businessModel: "marketplace",
    employerType: "job_board_or_marketplace",
    isClientRoleLikely: false,
    clientRoleEvidence: [],
    confidence: "high",
    uncertaintyNotes: [],
    sources: [
      {
        title: "HireFeed",
        url: "https://hirefeed.example",
        domain: "hirefeed.example",
        sourceType: "official_website",
        evidenceFor: ["companySummary", "employerType"],
        confidence: "high",
      },
    ],
    recommendedFormFields: {
      sector: "HR Tech",
      productType: "AI-curated staffing/job-feed platform",
      targetUsers: "contract workers, recruiters and hiring teams",
      companyDescription:
        "HireFeed operates an AI-curated staffing/job-feed platform.",
    },
    ...overrides,
  };
}

async function main() {
  const clientEvidence = detectClientRoleEvidence(hireFeedJobText);
  assert.ok(clientEvidence.some((item) => /one of our clients/i.test(item)));

  const hireFeed = reconcileJobAndCompanyContext({
    jobText: hireFeedJobText,
    companyResearch: research(),
    currentValues: {
      productType: "Machine learning platform",
      realWorkProblem: "Production ML deployment for the hidden client.",
    },
  });
  assert.equal(hireFeed.roleContextType, "client_role");
  assert.ok(
    hireFeed.scenarioGuardrails.some((item) =>
      /platformun kendi ürününü/i.test(item)
    )
  );
  assert.ok(
    hireFeed.fieldSuggestions.some(
      (item) => item.field === "realWorkProblem" && /production ML|makine öğrenmesi/i.test(item.suggestedValue ?? "")
    )
  );
  assert.equal(
    hireFeed.fieldResolutions?.find((item) => item.field === "productType")
      ?.recommendedOption,
    "company_research"
  );
  assert.equal(
    hireFeed.fieldResolutions?.find((item) => item.field === "realWorkProblem")
      ?.recommendedOption,
    "reconciled"
  );

  const directEmployer = reconcileJobAndCompanyContext({
    jobText: "Acme builds fintech risk software and is hiring a Backend Engineer.",
    companyResearch: research({
      companyNameInput: "Acme",
      employerType: "direct_employer",
      isClientRoleLikely: false,
      productType: "Fintech risk software",
      recommendedFormFields: {
        productType: "Fintech risk software",
      },
    }),
    currentValues: {},
  });
  assert.equal(directEmployer.roleContextType, "own_company_product");
  assert.equal(
    directEmployer.fieldSuggestions.find((item) => item.field === "productType")
      ?.shouldAutoApply,
    true
  );

  const preservesUserEnteredCompanyField = reconcileJobAndCompanyContext({
    jobText: "Acme is hiring a Frontend Engineer.",
    companyResearch: research({
      employerType: "direct_employer",
      recommendedFormFields: { productType: "Public research product" },
    }),
    currentValues: {
      productType: "User-entered product",
    },
  });
  assert.equal(
    preservesUserEnteredCompanyField.fieldSuggestions.find(
      (item) => item.field === "productType"
    )?.shouldAutoApply,
    false
  );

  const lowConfidence = reconcileJobAndCompanyContext({
    jobText: "Confidential company is hiring a Data Analyst.",
    companyResearch: research({ confidence: "low", employerType: "unknown" }),
    currentValues: {},
  });
  assert.equal(lowConfidence.roleContextType, "domain_unknown");
  assert.ok(
    lowConfidence.scenarioGuardrails.some((item) =>
      /avoid domain-specific assumptions|domain-specific/i.test(item)
    )
  );

  const skipped = await researchCompanyContext({
    companyName: "confidential client",
    jobText: "Confidential client is hiring a Backend Engineer.",
    env: {},
  });
  assert.equal(skipped.status, "skipped");

  let requestBody: Record<string, unknown> | null = null;
  const liveShape = await researchCompanyContext({
    companyName: "HireFeed",
    jobText: hireFeedJobText,
    env: {
      OPENAI_API_KEY: "test-key",
      COMPANY_RESEARCH_MODEL: "test-model",
    },
    fetchImpl: async (_url, init) => {
      requestBody = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          output_text: JSON.stringify(research()),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });
  assert.equal(liveShape.status, "success");
  assert.equal(
    liveShape.recommendedFormFields?.sector,
    "HR Tech / Recruitment / Job Marketplace"
  );
  assert.match(
    liveShape.recommendedFormFields?.productType ?? "",
    /AI-curated contract/i
  );
  assert.ok(requestBody);
  const body = requestBody as Record<string, unknown>;
  assert.equal(body.tool_choice, "required");
  assert.deepEqual(body.tools, [{ type: "web_search" }]);
  assert.equal(body.model, "gpt-5.4-mini-2026-03-17");
  assert.deepEqual(body.reasoning, { effort: "low" });

  assertStaleResearchIsolation();
  assertCurrentCompanyIdentityResolution();
  assertCompanyResearchUiWiring();

  console.log("company-research-reconciliation tests passed");
}

function assertStaleResearchIsolation() {
  const aselsanName =
    "ASELSAN Savunma Sistem Teknolojileri (SST) Sektör Başkanlığı";
  assert.equal(normalizeCompanyName("ASELSAN A.Ş."), "aselsan");
  assert.equal(
    isResearchCompatibleWithCurrentCompany(
      aselsanName,
      research({
        companyNameInput: "Hire Feed",
        companyNameCanonical: "HireFeed",
        officialWebsite: "https://hirefeed.co.in",
        sources: [
          {
            title: "HireFeed LinkedIn",
            url: "https://www.linkedin.com/company/hirefeedd",
            domain: "linkedin.com",
            sourceType: "linkedin",
            evidenceFor: ["companySummary"],
            confidence: "high",
          },
          {
            title: "HireFeed",
            url: "https://hirefeed.co.in",
            domain: "hirefeed.co.in",
            sourceType: "official_website",
            evidenceFor: ["companySummary"],
            confidence: "high",
          },
        ],
      })
    ),
    false
  );

  const incompatible = ensureResearchCompatibility(
    aselsanName,
    research({
      companyNameInput: "Hire Feed",
      companyNameCanonical: "HireFeed",
      officialWebsite: "https://hirefeed.co.in",
      sources: [
        {
          title: "HireFeed",
          url: "https://hirefeed.co.in",
          domain: "hirefeed.co.in",
          sourceType: "official_website",
          evidenceFor: ["companySummary"],
          confidence: "high",
        },
      ],
    })
  );
  assert.equal(incompatible.compatibilityStatus, "incompatible");

  const aselsanReconciled = reconcileJobAndCompanyContext({
    jobAnalysisId: "analysis-aselsan",
    jobText: "ASELSAN is hiring an embedded systems engineer.",
    companyResearch: incompatible,
    currentValues: {
      companyName: aselsanName,
      sector: "Defense",
    },
  });
  assert.equal(aselsanReconciled.status, "skipped");
  assert.equal(aselsanReconciled.jobAnalysisId, "analysis-aselsan");
  assert.equal(aselsanReconciled.compatibilityStatus, "incompatible");
  assert.equal(aselsanReconciled.fieldResolutions?.length, 0);
  assert.equal(aselsanReconciled.fieldSuggestions.length, 0);

  const compatibleShortName = ensureResearchCompatibility(
    aselsanName,
    research({
      companyNameInput: "ASELSAN",
      companyNameCanonical: "ASELSAN",
      officialWebsite: "https://www.aselsan.com.tr",
      sources: [
        {
          title: "ASELSAN",
          url: "https://www.aselsan.com.tr",
          domain: "aselsan.com.tr",
          sourceType: "official_website",
          evidenceFor: ["companySummary"],
          confidence: "high",
        },
      ],
    })
  );
  assert.equal(compatibleShortName.compatibilityStatus, "compatible");
  assert.equal(
    isResearchCompatibleWithCurrentCompany(aselsanName, compatibleShortName),
    true
  );

  const jobOne = reconcileJobAndCompanyContext({
    jobAnalysisId: "same-company-job-one",
    jobText: "ASELSAN is hiring a Frontend Engineer for GIS dashboards.",
    companyResearch: compatibleShortName,
    currentValues: {
      companyName: aselsanName,
      realWorkProblem: "GIS frontend performance.",
    },
  });
  const jobTwo = reconcileJobAndCompanyContext({
    jobAnalysisId: "same-company-job-two",
    jobText: "ASELSAN is hiring an Embedded Engineer for avionics firmware.",
    companyResearch: compatibleShortName,
    currentValues: {
      companyName: aselsanName,
      realWorkProblem: "Embedded firmware reliability.",
    },
  });
  assert.equal(jobOne.jobAnalysisId, "same-company-job-one");
  assert.equal(jobTwo.jobAnalysisId, "same-company-job-two");
  assert.notEqual(jobOne.jobAnalysisId, jobTwo.jobAnalysisId);
}

function assertCurrentCompanyIdentityResolution() {
  const aselsanName =
    "ASELSAN Savunma Sistem Teknolojileri (SST) Sektör Başkanlığı";
  const missingFormIdentity = resolveCurrentCompanyIdentity({
    formCompanyName: "Eksik",
    jobText: `Firma: ${aselsanName}\nRol: Yapay Zeka Mühendisi`,
  });
  assert.equal(missingFormIdentity?.displayName, aselsanName);
  assert.equal(missingFormIdentity?.source, "job_text");
  assert.equal(
    missingFormIdentity?.normalizedName,
    "aselsan savunma sistem teknolojileri sektor baskanligi"
  );

  const draftIdentity = resolveCurrentCompanyIdentity({
    formCompanyName: "Eksik",
    analysisCompanyName: aselsanName,
    jobText: "Yapay Zeka Mühendisi aranıyor.",
  });
  assert.equal(draftIdentity?.displayName, aselsanName);
  assert.equal(draftIdentity?.source, "analysis_draft");

  const noIdentity = resolveCurrentCompanyIdentity({
    formCompanyName: "Eksik",
    jobText: "Frontend Developer aranıyor.",
    companyDescription: "Savunma ve yazılım teknolojileri alanında rol.",
  });
  assert.equal(noIdentity, null);
}

function assertCompanyResearchUiWiring() {
  const wizardPath = join(
    process.cwd(),
    "components/company/job-analysis/job-analysis-wizard.tsx"
  );
  const source = readFileSync(wizardPath, "utf8");
  assert.match(source, /type InlineFieldSuggestion/);
  assert.match(source, /CompanyResearchStatusBar/);
  assert.match(source, /Firma araştırmasını yeniden yap/);
  assert.match(source, /retryAfterStale/);
  assert.match(source, /currentCompanyName/);
  assert.doesNotMatch(source, /bekleniyor veya güvenilir sonuç/);
  assert.doesNotMatch(source, /NEDA önerilen bağlam/);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
