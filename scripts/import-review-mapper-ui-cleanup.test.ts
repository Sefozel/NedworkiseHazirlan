import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  aiDraftToImportAnalysis,
  buildAiJobAnalysisDraft,
  extractDataAnalyticsTools,
  isDomainTaskSignal,
  isLikelyTechnologyOrTool,
  isSoftSkill,
  sourceHashForText,
} from "../lib/ai-job-analysis/draft";
import type { JobIntelligenceSnapshotOutput } from "../lib/job-intelligence/schema";
import { JOB_INTELLIGENCE_SCHEMA_VERSION } from "../lib/job-intelligence/types";

const VERTIGO_JOB_TEXT = `Vertigo Games is looking for a Data Analyst to join our mobile games team in Istanbul, Levent.

You will analyze player behavior, purchase behavior, user events and feature effectiveness across our mobile games.

Requirements:
1+ years of experience in data analysis
Strong analytical skills and ability to interpret complex data sets
Experience with SQL, R, Python or similar data analysis tools
Communication and collaboration with product, game and development teams

Location: Istanbul, Levent
Work model: on-site`;

function main() {
  const draft = buildAiJobAnalysisDraft({
    output: vertigoDataAnalystOutput({ structuredToolLabels: false }),
    analysisRunId: "vertigo_data_analyst_import_review",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-24T15:00:00.000Z",
    sourceHash: sourceHashForText(VERTIGO_JOB_TEXT),
  });
  const analysis = aiDraftToImportAnalysis({
    draft,
    accountCompanyName: "Vertigo Games",
    canUseImportedContextOverride: false,
  });

  assert.equal(analysis.company.name.value, "Vertigo Games");
  assert.equal(analysis.company.sector.value, "gaming");
  assert.equal(analysis.importContext.canonicalSector, "Gaming");
  assert.equal(analysis.company.productContext.value, "mobile games");
  assert.equal(analysis.role.title.value, "Data Analyst");
  assert.equal(analysis.role.family.value, "Data/Analytics");
  assert.match(
    analysis.role.specialization.value ?? "",
    /gaming analytics|player behavior/i
  );
  assert.equal(analysis.role.seniority.value, "Junior+");
  assert.equal(analysis.practical.location.value, "Istanbul, Levent");
  assert.equal(analysis.practical.workModel.value, "on-site");

  const technologies = analysis.technologies.value ?? [];
  for (const expected of ["SQL", "R", "Python", "data analysis tools"]) {
    assert.ok(technologies.includes(expected), `${expected} should be a technology/tool`);
  }
  for (const forbidden of [
    "Analytical skills",
    "Interpreting complex data sets",
    "Communication and collaboration",
    "Player behavior analysis",
    "Purchase analysis",
    "User event analysis",
    "Feature effectiveness analysis",
  ]) {
    assert.ok(!technologies.includes(forbidden), `${forbidden} must not be technology`);
  }

  assert.deepEqual(
    extractDataAnalyticsTools([
      "Proficiency in data analysis tools such as SQL, R, Python, or similar",
    ]),
    ["SQL", "Python", "R"]
  );
  assert.deepEqual(
    extractDataAnalyticsTools([
      "Research, reporting, collaboration and player behavior analysis",
    ]),
    []
  );
  assert.equal(isLikelyTechnologyOrTool("SQL"), true);
  assert.equal(isLikelyTechnologyOrTool("R"), true);
  assert.equal(isSoftSkill("Communication and collaboration"), true);
  assert.equal(isDomainTaskSignal("Player behavior analysis"), true);
  assert.equal(isLikelyTechnologyOrTool("Communication and collaboration"), false);
  assert.equal(isLikelyTechnologyOrTool("Feature effectiveness analysis"), false);

  assert.notEqual(analysis.language.englishRequired.value, "Kapalı kalsın");
  assert.equal(
    analysis.language.englishRequired.value,
    "Sadece raporda öneri olarak göster"
  );
  assert.match(
    analysis.language.englishRequired.reason ?? "",
    /İlan İngilizce yazılmış/i
  );

  const fluentDraft = buildAiJobAnalysisDraft({
    output: {
      ...vertigoDataAnalystOutput(),
      roleFrame: {
        ...vertigoDataAnalystOutput({ structuredToolLabels: false }).roleFrame,
        supportSignals: [
          signal("Fluent English communication", "Fluent English required"),
        ],
      },
    },
    analysisRunId: "english_required",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-24T15:01:00.000Z",
    sourceHash: sourceHashForText("Fluent English required"),
  });
  const fluentAnalysis = aiDraftToImportAnalysis({
    draft: fluentDraft,
    accountCompanyName: "Vertigo Games",
    canUseImportedContextOverride: false,
  });
  assert.equal(fluentAnalysis.language.englishRequired.value, "Aç");

  const turkishDraft = buildAiJobAnalysisDraft({
    output: {
      ...vertigoDataAnalystOutput({ structuredToolLabels: false }),
      detectedLanguage: "tr",
    },
    analysisRunId: "turkish_no_english",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-24T15:02:00.000Z",
    sourceHash: sourceHashForText("Türkçe data analyst ilanı"),
  });
  const turkishAnalysis = aiDraftToImportAnalysis({
    draft: turkishDraft,
    accountCompanyName: "Vertigo Games",
    canUseImportedContextOverride: false,
  });
  assert.equal(turkishAnalysis.language.englishRequired.value, "Kapalı kalsın");

  const cachedSnapshotDraft = buildAiJobAnalysisDraft({
    output: vertigoDataAnalystOutput({ structuredToolLabels: false }),
    analysisRunId: "cache:old-openai-snapshot",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-24T15:03:00.000Z",
    sourceHash: sourceHashForText(VERTIGO_JOB_TEXT),
  });
  const cachedSnapshotAnalysis = aiDraftToImportAnalysis({
    draft: cachedSnapshotDraft,
    accountCompanyName: "Vertigo Games",
    canUseImportedContextOverride: false,
  });
  assert.deepEqual(
    ["SQL", "R", "Python"].filter((tool) =>
      cachedSnapshotAnalysis.technologies.value?.includes(tool)
    ),
    ["SQL", "R", "Python"],
    "cache-hit raw OpenAI snapshots must still pass through the current mapper"
  );

  const wizardSource = readFileSync(
    "components/company/job-analysis/job-analysis-wizard.tsx",
    "utf8"
  );
  assert.match(wizardSource, /EvaluationPlanInfoCard/);
  assert.match(
    wizardSource,
    /Değerlendirme planı, form onaylandıktan sonra rol ve yetkinliklere göre\s+ayrı adımda\s+üretilecek/
  );
  assert.match(wizardSource, /shouldShowOnCallFieldForAnalysis/);
  assert.match(wizardSource, /shouldShowOnCallFieldForState/);

  console.log("import-review-mapper-ui-cleanup.test.ts PASS");
}

function vertigoDataAnalystOutput({
  structuredToolLabels = true,
}: {
  structuredToolLabels?: boolean;
} = {}): JobIntelligenceSnapshotOutput {
  const text = (value: string | null, quote = value ?? "") => ({
    value,
    status: value ? ("explicit" as const) : ("missing" as const),
    confidence: value ? 0.9 : 0,
    evidence: value ? [ev("S0001", quote)] : [],
    requiresCompanyApproval: value ? false : true,
  });
  const list = (values: string[], quote: string) => ({
    values,
    status: "explicit" as const,
    confidence: 0.86,
    evidence: [ev("S0002", quote)],
    requiresCompanyApproval: false,
  });
  const candidate = (
    displayLabel: string,
    roleFamily: JobIntelligenceSnapshotOutput["roleFrame"]["primaryRole"]["roleFamily"],
    specialization: string | null,
    confidence = 0.92
  ) => ({
    canonicalLabel: displayLabel.toLowerCase().replace(/\s+/g, "_"),
    displayLabel,
    roleFamily,
    specialization,
    confidence,
    evidence: [ev("S0001", "Data Analyst")],
  });
  const skill = (
    displayLabel: string,
    relevance: JobIntelligenceSnapshotOutput["skills"]["core"][number]["relevance"],
    requirementType: JobIntelligenceSnapshotOutput["skills"]["core"][number]["requirementType"],
    quote: string
  ) => ({
    canonicalLabel: displayLabel.toLowerCase().replace(/[^\w]+/g, "_"),
    displayLabel,
    requirementType,
    relevance,
    confidence: 0.86,
    evidence: [ev("S0003", quote)],
    requiresCompanyApproval: relevance !== "core",
  });
  return {
    schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
    detectedLanguage: "en",
    conciseSummary:
      "Data Analyst role for mobile games analytics and player behavior analysis.",
    company: {
      postingCompanyName: text("Vertigo Games", "Vertigo Games"),
      sector: text("gaming", "mobile games team"),
      productType: text("mobile games", "mobile games team"),
      targetUsers: list(["mobile game product teams"], "mobile games team"),
      companyDescription: text("Mobile games studio", "mobile games team"),
      accountCompanyConflict: { hasConflict: false, description: null, evidence: [] },
    },
    employment: {
      jobType: text(null),
      contractType: text(null),
      location: text("Istanbul, Levent", "Istanbul, Levent"),
      workModel: text("on-site", "on-site"),
      compensation: {
        minimum: null,
        maximum: null,
        currency: null,
        period: null,
        grossOrNet: "unknown",
        status: "missing",
        confidence: 0,
        evidence: [],
      },
    },
    roleFrame: {
      explicitTitle: text("Data Analyst", "Data Analyst"),
      primaryRole: candidate(
        "Data Analyst",
        "data",
        "gaming analytics / player behavior analysis"
      ),
      alternativeRoles: [
        candidate("Product Analyst", "data", "mobile game product analytics", 0.74),
      ],
      seniority: {
        suggestedBand: "junior_plus",
        alternatives: ["mid"],
        confidence: 0.72,
        evidence: [ev("S0004", "1+ years of experience in data analysis")],
        requiresCompanyApproval: true,
      },
      primaryResponsibilities: [
        signal("Player behavior analysis", "analyze player behavior"),
        signal("Purchase analysis", "purchase behavior"),
        signal("User event analysis", "user events"),
        signal("Feature effectiveness analysis", "feature effectiveness"),
      ],
      implementationSurfaces: structuredToolLabels
        ? [
            signal("SQL", "Experience with SQL"),
            signal("R", "R"),
            signal("Python", "Python"),
            signal("data analysis tools", "data analysis tools"),
          ]
        : [
            signal(
              "data analysis tools",
              "Proficiency in data analysis tools such as SQL, R, Python, or similar"
            ),
          ],
      supportSignals: [
        signal("Communication and collaboration", "Communication and collaboration"),
      ],
      preferredDepth: [],
      domainContext: [signal("Mobile games", "mobile games team")],
      avoidAsPrimary: ["DBA operations", "backend API ownership"],
    },
    skills: {
      core: [
        ...(structuredToolLabels
          ? [
              skill("SQL", "core", "required", "Experience with SQL"),
              skill("R", "core", "required", "R"),
              skill("Python", "core", "required", "Python"),
            ]
          : []),
        skill(
          "data analysis tools",
          "core",
          "required",
          "Proficiency in data analysis tools such as SQL, R, Python, or similar"
        ),
        skill("Analytical skills", "core", "required", "Strong analytical skills"),
        skill(
          "Interpreting complex data sets",
          "core",
          "required",
          "interpret complex data sets"
        ),
        skill(
          "Player behavior analysis",
          "core",
          "required",
          "analyze player behavior"
        ),
        skill("Purchase analysis", "core", "required", "purchase behavior"),
        skill("User event analysis", "core", "required", "user events"),
        skill(
          "Feature effectiveness analysis",
          "core",
          "required",
          "feature effectiveness"
        ),
      ],
      supporting: [
        skill(
          "Communication and collaboration",
          "supporting",
          "mentioned",
          "Communication and collaboration"
        ),
      ],
      preferred: [],
      notAssessmentCritical: [],
      alternativeGroups: [],
    },
    scenarioGuidance: {
      recommendedFormats: [
        {
          format: "data_analysis",
          label: "Product analytics case",
          reason: "Role focuses on mobile game behavior analytics.",
          targetSkills: ["SQL", "player behavior analysis"],
          confidence: 0.88,
        },
      ],
      focusAreas: ["player behavior analysis", "user events", "feature effectiveness"],
      avoidAreas: ["DBA operations", "backend API ownership"],
      artifactSuggestions: ["event table", "metric brief"],
    },
    contradictions: [],
    missingCriticalInformation: [],
    clarificationQuestions: [],
    readiness: "draft_allowed",
  };
}

function ev(sourceSpanId: string, quote: string) {
  return { sourceSpanId, quote, rationale: "Import review mapper fixture." };
}

function signal(label: string, quote: string) {
  return { label, confidence: 0.86, evidence: [ev("S0005", quote)] };
}

main();
