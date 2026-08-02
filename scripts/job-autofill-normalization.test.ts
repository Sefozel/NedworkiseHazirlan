import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  aiDraftToImportAnalysis,
  buildAiJobAnalysisDraft,
  sourceHashForText,
} from "@/lib/ai-job-analysis/draft";
import {
  normalizeJobAutofillDraft,
  validateJobAutofillDraft,
} from "@/lib/job-autofill-normalization";
import { buildEvaluationPlanInput } from "@/lib/evaluation-framework/input";
import { buildManualEvaluationPlanDraft } from "@/lib/evaluation-framework/plan";
import type { JobIntelligenceSnapshotOutput } from "@/lib/job-intelligence/schema";
import { JOB_INTELLIGENCE_SCHEMA_VERSION } from "@/lib/job-intelligence/types";

const ALIGNERR_TEXT = `Company: Alignerr
Role: AI Chatbot Tester

We are looking for AI chatbot testers to evaluate chatbot responses. No technical background required.
Engage in conversations with AI chatbots, rate responses for helpfulness, accuracy, tone and safety, identify bias or risk, create challenging prompts, and provide structured feedback.
Backgrounds in writing, editing, education, research, or journalism are welcome.
Experience with AI tools or language models is preferred.
Interest in ethics, safety, or responsible AI development is a plus.
This is a fully remote hourly contract role, 10-40 hours/week, $40-$120 USD/hour.`;

const GOOD_JOB_GAMES_TEXT = `Good Job Games is looking for a Backend Developer.
You will build scalable backend services for mobile games, design APIs, improve low-latency game services and work with Go, AWS, Redis, PostgreSQL, CI/CD and observability.
3+ years backend development experience required.`;

const SOMA_SEFA_TEXT = `Soma Sefa Taşımacılık için Junior Full-Stack Developer aranıyor.
Rol, iç operasyon panelinde araç yakıt ve kilometre takibi için React tabanlı UI, Node.js API, veri doğrulama ve CRUD akışlarını geliştirecek.
Lojistik operasyon ekipleri için dashboard ve raporlama ekranları üretilecek.`;

const HIREFEED_ML_TEXT = `Company: Hire Feed
Role: Machine Learning Engineer (Remote)
Location: Remote
Job Type: Contract
Payout: $20 - $90/hour

HireFeed is hiring for one of our clients.
Required Skills & Qualifications:
Experience with Python, TensorFlow or PyTorch, SQL, Git, and cloud platforms like AWS, Google Cloud, or Azure.
Strong understanding of Machine Learning, model development, model deployment, data preprocessing, feature engineering, model training, model optimization, statistical modeling, MLOps, model monitoring, and hyperparameter tuning.

Key Responsibilities:
Develop and train machine learning models.
Prepare data, build feature engineering pipelines, deploy models to production cloud platforms, monitor model behavior with logging, maintain continuous integration workflows, optimize model performance, and work independently as a contract ML engineer.`;

function main() {
  assertAlignerrAiEvaluator();
  assertGoodJobGamesBackend();
  assertSomaSefaLogisticsFullStack();
  assertHireFeedMachineLearningEngineer();
  assertMinimalNoTechnicalGuard();
  assertAlignerrEvaluationPlanCalibration();
  assertUiPolishSource();
  console.log("job-autofill-normalization.test.ts PASS");
}

function assertAlignerrAiEvaluator() {
  const draft = buildAiJobAnalysisDraft({
    output: jobOutput({
      companyName: "Alignerr",
      sector: "Other",
      productType: "AI tools and language models",
      title: "AI Chatbot Tester",
      primaryRole: "AI Chatbot Tester",
      roleFamily: "ai_engineering",
      specialization: "AI chatbot testing",
      seniority: "unknown",
      summary: "AI chatbot tester role evaluating language model responses.",
      responsibilities: [
        ["Engage with AI chatbots", "Engage in conversations with AI chatbots"],
        ["Evaluate chatbot responses", "rate responses for helpfulness, accuracy, tone and safety"],
        ["Provide structured feedback", "provide structured feedback"],
      ],
      coreSkills: [
        ["AI tools / language models", "AI chatbots", "core"],
        ["Experience with AI tools or language models", "Experience with AI tools or language models is preferred.", "core"],
        ["Writing background", "Backgrounds in writing, editing, education, research, or journalism are welcome.", "core"],
        ["No technical background required", "No technical background required.", "core"],
        ["Bias", "identify bias or risk", "core"],
      ],
      supportingSkills: [
        ["Critical thinking", "identify bias or risk", "core"],
        ["Attention to detail", "rate responses for helpfulness, accuracy, tone and safety", "core"],
      ],
      preferredSkills: [
        ["AI ethics interest", "identify bias or risk", "preferred"],
        ["or research", "Backgrounds in writing, editing, education, research, or journalism are welcome.", "preferred"],
        ["or responsible AI development", "Interest in ethics, safety, or responsible AI development is a plus.", "preferred"],
      ],
    }),
    analysisRunId: "alignerr_ai_chatbot_tester",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-30T09:00:00.000Z",
    sourceHash: sourceHashForText(ALIGNERR_TEXT),
  });
  const analysis = aiDraftToImportAnalysis({
    draft,
    accountCompanyName: "NEDA",
    canUseImportedContextOverride: true,
    rawJobPostText: ALIGNERR_TEXT,
  });
  const normalized = normalizeJobAutofillDraft({
    draft,
    accountCompanyName: "NEDA",
    rawJobPostText: ALIGNERR_TEXT,
  });
  const validation = validateJobAutofillDraft(normalized);

  assert.equal(validation.ok, true);
  assert.equal(analysis.importContext.importVersion, 200);
  assert.equal(analysis.prefill.sector, "AI / ML");
  assert.equal(analysis.importContext.canonicalSector, "AI / ML");
  assert.equal(analysis.role.family.value, "AI Evaluation");
  assert.equal(analysis.prefill.roleFamily, "AI Evaluation");
  assert.notEqual(analysis.role.family.value, "AI Engineering");
  assert.equal(analysis.role.seniority.value, "Junior");
  assert.equal(analysis.practical.workModel.value, "remote");
  assert.equal(analysis.practical.location.value, "Remote");
  assert.equal(analysis.practical.employmentType.value, "hourly_contract");
  assert.match(analysis.practical.contractType.value ?? "", /10-40 hours\/week/i);
  assert.match(analysis.practical.salaryRange.value ?? "", /40-120 USD\/hour/i);
  assert.equal(normalized.employment.salaryMin, 40);
  assert.equal(normalized.employment.salaryMax, 120);
  assert.equal(normalized.employment.salaryCurrency, "USD");
  assert.equal(normalized.employment.salaryPeriod, "hourly");
  assert.match(normalized.employment.commitment ?? "", /10-40 hours\/week/i);
  assert.match(normalized.companyDescription, /araştırma ekipleri|research teams/i);
  assert.match(
    normalized.companyDescription,
    /AI chatbot yanıtlarının doğruluk, faydalılık, ton, güvenlik, bias/i
  );
  assert.doesNotMatch(normalized.companyDescription, /^An AI-focused organization/i);

  const mustHave = analysis.prefill.mustHaveSkillsText ?? "";
  for (const expected of [
    "AI chatbot response evaluation",
    "Critical thinking",
    "Prompt crafting",
    "Structured written feedback",
    "Attention to detail",
  ]) {
    assert.match(mustHave, new RegExp(escapeRegExp(expected), "i"));
  }
  assert.match(mustHave, /Bias \/ safety risk detection/i);
  assert.doesNotMatch(mustHave, /(?:^|,\s*)Bias(?:,|$)|No technical background|required|hour|remote|salary|journalism|education/i);
  assert.match(analysis.prefill.niceToHaveSkillsText ?? "", /Experience with AI tools or language models/i);
  assert.match(analysis.prefill.niceToHaveSkillsText ?? "", /Background in writing \/ journalism \/ education \/ research/i);
  assert.match(analysis.prefill.niceToHaveSkillsText ?? "", /Interest in ethics \/ safety \/ responsible AI development/i);
  assert.doesNotMatch(analysis.prefill.niceToHaveSkillsText ?? "", /(?:^|,\s*)or research(?:,|$)|(?:^|,\s*)or responsible AI development(?:,|$)/i);
  assert.doesNotMatch((analysis.technologies.value ?? []).join(", "), /Experience with AI tools or language models/i);
  assert.match((analysis.technologies.value ?? []).join(", "), /AI chatbot systems|Language models|Chat-based evaluation tools/i);
  assert.doesNotMatch(analysis.prefill.realBusinessProblems ?? "", /^[-•]/);
  assert.doesNotMatch(analysis.prefill.firstMonthResponsibilities ?? "", /Engage in conversations with AI chatbots,\s*Evaluate response quality/i);
  assert.doesNotMatch(analysis.prefill.firstMonthResponsibilities ?? "", /Engage in conversations|Submit structured feedback|Work independently/i);
  assert.doesNotMatch(analysis.prefill.firstMonthResponsibilities ?? "", /AI chatbots,\s*Evaluate|responses,\s*Identify/i);
  assert.match(analysis.prefill.firstMonthResponsibilities ?? "", /AI chatbotlarla farklı konu ve senaryolarda konuşmalar yürütür/i);
  assert.match(analysis.prefill.companyDescription ?? "", /structured feedback/i);
  assert.doesNotMatch(analysis.prefill.successDefinition ?? "", /^Aday Engage/i);
  assert.match(analysis.prefill.successDefinition ?? "", /AI chatbot yanıtlarını/i);
  assert.deepEqual(analysis.prefill.englishModuleUseCases, [
    "Kısa ve gerekçeli değerlendirme yazabilsin",
    "Global ekipte yazılı iletişim kurabilsin",
  ]);
  assert.equal(analysis.prefill.englishScoreImpact, "REPORT_ONLY");
  assert.equal(analysis.prefill.voiceInterviewLanguageMode, "TURKISH");
  assert.ok(analysis.warnings.roleComplexityWarnings.some((item) => /AI Engineering/i.test(item)));
  assert.ok(normalized.measuredAreas.includes("LLM output evaluation"));
}

function assertAlignerrEvaluationPlanCalibration() {
  const draft = buildManualEvaluationPlanDraft({
    input: buildEvaluationPlanInput({
      approvedJobAnalysisId: "alignerr_ai_chatbot_tester",
      jobTitle: "AI Chatbot Tester",
      roleFamily: "AI Evaluation",
      specialization: "LLM Response Quality / AI Chatbot Evaluation",
      seniority: "Junior",
      sector: "AI / ML",
      productType: "AI chatbot evaluation and response quality workflows",
      targetUsers: ["AI research teams", "LLM product teams"],
      realJobProblem:
        "AI chatbot yanıtlarının doğruluk, faydalılık, ton, safety, bias ve structured feedback açısından değerlendirilmesi.",
      responsibilities: [
        "AI chatbotlarla farklı konu ve senaryolarda konuşmalar yürütür.",
        "Yanıtları doğruluk, faydalılık, ton, güvenlik ve bias açısından değerlendirir.",
        "Bulgularını yapılandırılmış ve gerekçeli feedback olarak sunar.",
      ],
      coreSkills: [
        "AI chatbot response evaluation",
        "Critical thinking",
        "Prompt crafting",
        "Structured written feedback",
        "Bias / safety risk detection",
        "No technical background required",
      ],
      supportingSkills: ["AI tool / language model familiarity"],
      preferredSkills: ["Experience with AI tools or language models"],
      evaluationIntent: "quick_screening",
      model: "gpt-5.4-mini",
    }),
    model: "gpt-5.4-mini",
    planRunId: "alignerr-fast-screen-test",
  });

  assert.equal(draft.roleFamilyUsed, "applied_ai_ml_llm");
  assert.equal(draft.evaluationIntent, "quick_screening");
  assert.equal(draft.suggestedDepth, "short");
  assert.ok(
    draft.suggestedDurationMinutes >= 20 && draft.suggestedDurationMinutes <= 30,
    `expected 20-30 minute quick screen, got ${draft.suggestedDurationMinutes}`
  );

  const selectedAreas = draft.measurementAreaCandidates
    .filter((item) => item.selectedByDefault)
    .map((item) => item.id);
  assert.equal(selectedAreas.length, 4);
  assert.deepEqual(selectedAreas, [
    "llm_output_evaluation",
    "ai_failure_mode_reasoning",
    "evidence_based_reasoning",
    "technical_business_communication",
  ]);
  assert.doesNotMatch(
    selectedAreas.join(","),
    /api_service_behavior|architecture_maintainability|performance_scalability|data_modeling_persistence/
  );
  assert.match(
    draft.measurementAreaCandidates.map((item) => item.reason).join("\n"),
    /safety|bias|structured feedback/i
  );

  const selectedPriorities = draft.priorityCandidates
    .filter((item) => item.selectedByDefault)
    .map((item) => item.id);
  assert.equal(selectedPriorities.length, 3);
  assert.deepEqual(selectedPriorities, [
    "correctness_quality",
    "validation_testing",
    "technical_communication",
  ]);
  assert.equal(draft.approachCandidates[0]?.id, "ai_llm_workflow_evaluation");
  assert.ok(draft.decisionTrace);
  assert.deepEqual(draft.decisionTrace?.selectedMeasurementAreas, selectedAreas);
  assert.ok(
    draft.decisionTrace?.suppressedAreas.some((item) => item.id === "api_service_behavior")
  );
  assert.ok(
    draft.decisionTrace?.guardWarnings.some((item) =>
      /Destekleyici veya tercih edilen beceriler/i.test(item)
    )
  );
  assert.ok(
    draft.clarificationWarnings.every(
      (item) => !/supporting\/preferred skills should/i.test(item)
    )
  );
  assert.ok(
    draft.clarificationWarnings.some((item) =>
      /AI tools veya language models deneyimi avantaj sinyalidir/i.test(item)
    )
  );
  assert.ok(
    draft.avoidAsPrimary.some((item) => /Backend\/API\/system architecture/i.test(item))
  );
  assert.ok(
    draft.expectedEvidence.some((item) => /structured feedback|yapılandırılmış feedback/i.test(item))
  );
}

function assertGoodJobGamesBackend() {
  const draft = buildAiJobAnalysisDraft({
    output: jobOutput({
      companyName: "Good Job Games",
      sector: "Gaming",
      productType: "mobile games",
      title: "Backend Developer",
      primaryRole: "Backend Developer",
      roleFamily: "backend",
      specialization: "Game backend services",
      seniority: "mid",
      summary: "Backend developer for scalable mobile game services.",
      responsibilities: [
        ["Build scalable backend services", "build scalable backend services for mobile games"],
        ["Design APIs", "design APIs"],
        ["Improve low-latency services", "improve low-latency game services"],
      ],
      coreSkills: [
        ["Go", "Go", "core"],
        ["Backend service design", "build scalable backend services", "core"],
        ["API design", "design APIs", "core"],
      ],
      supportingSkills: [
        ["AWS", "AWS", "supporting"],
        ["CI/CD", "CI/CD", "supporting"],
      ],
      preferredSkills: [],
    }),
    analysisRunId: "good_job_games_backend",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-30T09:05:00.000Z",
    sourceHash: sourceHashForText(GOOD_JOB_GAMES_TEXT),
  });
  const analysis = aiDraftToImportAnalysis({
    draft,
    accountCompanyName: "Good Job Games",
    canUseImportedContextOverride: false,
    rawJobPostText: GOOD_JOB_GAMES_TEXT,
  });

  assert.equal(analysis.prefill.sector, "Gaming");
  assert.equal(analysis.role.family.value, "Backend");
  assert.equal(analysis.role.seniority.value, "Mid");
  assert.doesNotMatch(analysis.prefill.roleFamily ?? "", /AI Evaluation|AI Engineering/);
  assert.match(analysis.prefill.realBusinessProblems ?? "", /oyun backend|oyuncu trafiği/i);
}

function assertSomaSefaLogisticsFullStack() {
  const draft = buildAiJobAnalysisDraft({
    output: jobOutput({
      companyName: "Soma Sefa Taşımacılık",
      sector: "Transportation",
      productType: "internal operations panel",
      title: "Junior Full-Stack Developer",
      primaryRole: "Full Stack Developer",
      roleFamily: "full_stack",
      specialization: "React / Node.js internal tool",
      seniority: "junior",
      summary: "Junior full-stack role for logistics operations dashboard.",
      responsibilities: [
        ["Build vehicle fuel/km panel", "araç yakıt ve kilometre takibi"],
        ["Develop React UI and Node.js API", "React tabanlı UI, Node.js API"],
        ["Implement validation and CRUD flows", "veri doğrulama ve CRUD akışları"],
      ],
      coreSkills: [
        ["React", "React tabanlı UI", "core"],
        ["Node.js API", "Node.js API", "core"],
        ["Data validation", "veri doğrulama", "core"],
      ],
      supportingSkills: [
        ["Dashboard reporting", "dashboard ve raporlama ekranları", "supporting"],
      ],
      preferredSkills: [],
    }),
    analysisRunId: "soma_sefa_fullstack",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-30T09:10:00.000Z",
    sourceHash: sourceHashForText(SOMA_SEFA_TEXT),
  });
  const analysis = aiDraftToImportAnalysis({
    draft,
    accountCompanyName: "Soma Sefa Taşımacılık",
    canUseImportedContextOverride: false,
    rawJobPostText: SOMA_SEFA_TEXT,
  });

  assert.equal(analysis.prefill.sector, "Logistics");
  assert.equal(analysis.role.family.value, "Full-stack");
  assert.match(analysis.role.specialization.value ?? "", /JavaScript|React|Node|internal/i);
  assert.doesNotMatch(analysis.role.family.value ?? "", /AI|DevOps/);
  assert.match(analysis.prefill.realBusinessProblems ?? "", /araç|yakıt|kilometre|operasyon/i);
  assert.match(analysis.prefill.mustHaveSkillsText ?? "", /React|Node\.js API|Data validation/i);
}

function assertHireFeedMachineLearningEngineer() {
  const draft = buildAiJobAnalysisDraft({
    output: jobOutput({
      companyName: "Hire Feed",
      sector: "Technology",
      productType: "AI-driven solutions",
      title: "Machine Learning Engineer (Remote)",
      primaryRole: "Machine Learning Engineer",
      roleFamily: "ai_engineering",
      specialization: "Machine Learning / MLOps",
      seniority: "junior",
      summary: "Machine Learning Engineer for a client role.",
      responsibilities: [
        ["Develop and train models", "Develop and train machine learning models."],
        ["Deploy models", "deploy models to production cloud platforms"],
        ["Monitor models", "monitor model behavior with logging"],
      ],
      coreSkills: [
        ["Machine Learning", "Machine Learning", "core"],
        ["Model development", "model development", "core"],
        ["Python", "Python", "core"],
        ["SQL", "SQL", "core"],
        ["Git", "Git", "core"],
      ],
      supportingSkills: [
        ["AWS", "AWS", "supporting"],
        ["Azure", "Azure", "supporting"],
      ],
      preferredSkills: [
        ["Feature engineering", "feature engineering", "preferred"],
        ["Model training", "model training", "preferred"],
        ["Model monitoring", "model monitoring", "preferred"],
        ["Continuous integration", "continuous integration", "preferred"],
      ],
    }),
    analysisRunId: "hirefeed_ml_engineer",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-30T09:20:00.000Z",
    sourceHash: sourceHashForText(HIREFEED_ML_TEXT),
  });
  const analysis = aiDraftToImportAnalysis({
    draft,
    accountCompanyName: "Hire Feed",
    canUseImportedContextOverride: false,
    rawJobPostText: HIREFEED_ML_TEXT,
  });

  assert.equal(analysis.role.family.value, "AI Engineering");
  assert.equal(analysis.role.seniority.value, "Mid");
  assert.notEqual(analysis.role.seniority.value, "Junior");

  const technologies = analysis.technologies.value ?? [];
  for (const expected of [
    "Python",
    "TensorFlow",
    "PyTorch",
    "SQL",
    "AWS",
    "Google Cloud",
    "Azure",
    "Git",
  ]) {
    assert.ok(
      technologies.some((item) => item.toLowerCase() === expected.toLowerCase()),
      `expected technology ${expected}; got ${technologies.join(", ")}`
    );
  }

  const required = analysis.prefill.mustHaveSkillsText ?? "";
  for (const expected of [
    "Machine Learning",
    "Model development",
    "Model deployment",
    "Data preprocessing",
    "Feature engineering",
    "Model training",
    "Model optimization",
    "Statistical modeling",
    "MLOps",
    "Model monitoring",
    "Hyperparameter tuning",
  ]) {
    assert.match(required, new RegExp(escapeRegExp(expected), "i"));
  }

  const preferred = analysis.prefill.niceToHaveSkillsText ?? "";
  for (const expected of [
    "Cloud deployment",
    "Logging",
    "CI/CD",
    "Production ML systems",
    "Pipeline maintenance",
  ]) {
    assert.match(preferred, new RegExp(escapeRegExp(expected), "i"));
  }
  assert.doesNotMatch(preferred, /Feature engineering|Model training|Model monitoring|Hyperparameter tuning/i);
}

function assertMinimalNoTechnicalGuard() {
  const text = "AI chatbot evaluator. No technical background required. Evaluate responses and write feedback.";
  const draft = buildAiJobAnalysisDraft({
    output: jobOutput({
      companyName: "Generic AI Lab",
      sector: "Artificial Intelligence",
      productType: "LLM evaluation",
      title: "AI Chatbot Evaluator",
      primaryRole: "AI Chatbot Evaluator",
      roleFamily: "ai_engineering",
      specialization: "Chatbot response quality",
      seniority: "unknown",
      summary: "AI evaluator role.",
      responsibilities: [["Evaluate responses", "Evaluate responses and write feedback"]],
      coreSkills: [["AI tools", "AI chatbot evaluator", "core"]],
      supportingSkills: [],
      preferredSkills: [],
    }),
    analysisRunId: "minimal_no_tech_guard",
    model: "gpt-5.4-mini",
    generatedAt: "2026-06-30T09:15:00.000Z",
    sourceHash: sourceHashForText(text),
  });
  const analysis = aiDraftToImportAnalysis({
    draft,
    accountCompanyName: "Generic AI Lab",
    canUseImportedContextOverride: false,
    rawJobPostText: text,
  });
  assert.equal(analysis.role.family.value, "AI Evaluation");
  assert.notEqual(analysis.role.family.value, "AI Engineering");
  assert.equal(analysis.prefill.sector, "AI / ML");
  assert.doesNotMatch(analysis.prefill.mustHaveSkillsText ?? "", /AI tools/i);
}

function assertUiPolishSource() {
  const wizardSource = readFileSync(
    "components/company/job-analysis/job-analysis-wizard.tsx",
    "utf8"
  );
  assert.match(wizardSource, /Dengeli değerlendirme kanıtı/);
  assert.match(wizardSource, /Plan önerisi onay bekliyor/);
  assert.match(wizardSource, /AI chatbot yanıtlarını doğruluk, faydalılık, ton, güvenlik ve bias açısından değerlendirecek/);
  assert.match(wizardSource, /model geliştirme veya sistem mimarisi beklenmez/);
  assert.match(wizardSource, /Ücret\/kontrat notu/);
}

function jobOutput(input: {
  companyName: string;
  sector: string;
  productType: string;
  title: string;
  primaryRole: string;
  roleFamily: JobIntelligenceSnapshotOutput["roleFrame"]["primaryRole"]["roleFamily"];
  specialization: string;
  seniority: JobIntelligenceSnapshotOutput["roleFrame"]["seniority"]["suggestedBand"];
  summary: string;
  responsibilities: Array<[string, string]>;
  coreSkills: Array<[string, string, JobIntelligenceSnapshotOutput["skills"]["core"][number]["relevance"]]>;
  supportingSkills: Array<[string, string, JobIntelligenceSnapshotOutput["skills"]["core"][number]["relevance"]]>;
  preferredSkills: Array<[string, string, JobIntelligenceSnapshotOutput["skills"]["core"][number]["relevance"]]>;
}): JobIntelligenceSnapshotOutput {
  return {
    schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
    detectedLanguage: "en",
    conciseSummary: input.summary,
    company: {
      postingCompanyName: text(input.companyName, "S0001"),
      sector: text(input.sector, "S0002"),
      productType: text(input.productType, "S0003"),
      targetUsers: list(["internal teams"], "S0004", "internal teams"),
      companyDescription: text(null, "S0005"),
      accountCompanyConflict: {
        hasConflict: false,
        description: null,
        evidence: [],
      },
    },
    employment: {
      jobType: text(null, "S0006"),
      contractType: text(null, "S0007"),
      location: text(null, "S0008"),
      workModel: text(null, "S0009"),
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
      explicitTitle: text(input.title, "S0010"),
      primaryRole: role(input.primaryRole, input.roleFamily, input.specialization, "S0011"),
      alternativeRoles: [
        role("Generalist Software Role", "software_engineering", null, "S0012", 0.42),
      ],
      seniority: {
        suggestedBand: input.seniority,
        alternatives: [],
        confidence: input.seniority === "unknown" ? 0.35 : 0.86,
        evidence: input.seniority === "unknown" ? [] : [ev("S0013", input.seniority)],
        requiresCompanyApproval: true,
      },
      primaryResponsibilities: input.responsibilities.map(([label, quote], index) =>
        signal(label, quote, `S10${index}`)
      ),
      implementationSurfaces: [],
      supportSignals: [],
      preferredDepth: [],
      domainContext: [signal(input.sector, input.sector, "S0020")],
      avoidAsPrimary: [],
    },
    skills: {
      core: input.coreSkills.map(([label, quote, relevance], index) =>
        skill(label, relevance, "required", quote, `S20${index}`)
      ),
      supporting: input.supportingSkills.map(([label, quote, relevance], index) =>
        skill(label, relevance, "mentioned", quote, `S30${index}`)
      ),
      preferred: input.preferredSkills.map(([label, quote, relevance], index) =>
        skill(label, relevance, "preferred", quote, `S40${index}`)
      ),
      notAssessmentCritical: [],
      alternativeGroups: [],
    },
    scenarioGuidance: {
      recommendedFormats: [],
      focusAreas: input.responsibilities.map(([label]) => label),
      avoidAreas: [],
      artifactSuggestions: [],
    },
    contradictions: [],
    missingCriticalInformation: [],
    clarificationQuestions: [],
    readiness: "draft_allowed",
  };
}

function text(value: string | null, sourceSpanId: string) {
  return {
    value,
    status: value ? "explicit" as const : "missing" as const,
    confidence: value ? 0.9 : 0,
    evidence: value ? [ev(sourceSpanId, value)] : [],
    requiresCompanyApproval: !value,
  };
}

function list(values: string[], sourceSpanId: string, quote: string) {
  return {
    values,
    status: values.length ? "explicit" as const : "missing" as const,
    confidence: values.length ? 0.85 : 0,
    evidence: values.length ? [ev(sourceSpanId, quote)] : [],
    requiresCompanyApproval: true,
  };
}

function role(
  displayLabel: string,
  roleFamily: JobIntelligenceSnapshotOutput["roleFrame"]["primaryRole"]["roleFamily"],
  specialization: string | null,
  sourceSpanId: string,
  confidence = 0.86
) {
  return {
    canonicalLabel: displayLabel.toLowerCase().replace(/[^\w]+/g, "_"),
    displayLabel,
    roleFamily,
    specialization,
    confidence,
    evidence: [ev(sourceSpanId, displayLabel)],
  };
}

function signal(label: string, quote: string, sourceSpanId: string) {
  return {
    label,
    confidence: 0.84,
    evidence: [ev(sourceSpanId, quote)],
  };
}

function skill(
  displayLabel: string,
  relevance: JobIntelligenceSnapshotOutput["skills"]["core"][number]["relevance"],
  requirementType: JobIntelligenceSnapshotOutput["skills"]["core"][number]["requirementType"],
  quote: string,
  sourceSpanId: string
) {
  return {
    canonicalLabel: displayLabel.toLowerCase().replace(/[^\w]+/g, "_"),
    displayLabel,
    requirementType,
    relevance,
    confidence: 0.86,
    evidence: [ev(sourceSpanId, quote)],
    requiresCompanyApproval: relevance !== "core",
  };
}

function ev(sourceSpanId: string, quote: string) {
  return {
    sourceSpanId,
    quote,
    rationale: "Job autofill normalization fixture evidence.",
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

main();
