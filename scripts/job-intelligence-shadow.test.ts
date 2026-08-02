import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import { getJobIntelligenceConfig } from "../lib/job-intelligence/config";
import {
  enqueueJobIntelligenceRun,
  processJobIntelligenceRun,
} from "../lib/job-intelligence/runs";
import { requestJobIntelligence } from "../lib/job-intelligence/openai-client";
import {
  JOB_INTELLIGENCE_PROMPT_VERSION,
  JOB_INTELLIGENCE_SCHEMA_VERSION,
  type JobIntelligenceConfig,
  type JobIntelligenceInput,
} from "../lib/job-intelligence/types";
import type { JobIntelligenceSnapshotOutput } from "../lib/job-intelligence/schema";
import {
  buildEvidenceCatalog,
  toModelEvidenceCatalog,
} from "../lib/job-intelligence/evidence-catalog";

async function main() {
  await testConfigAndOpenAiClient();
  await testQueueDedupAndShadowIsolation();
  console.log("job-intelligence-shadow.test.ts PASS");
}

async function testConfigAndOpenAiClient() {
  const offConfig = getJobIntelligenceConfig({
    NODE_ENV: "production",
    OPENAI_API_KEY: "test-key",
  });
  assert.equal(offConfig.mode, "off");

  const shadowConfig = getJobIntelligenceConfig({
    OPENAI_JOB_INTELLIGENCE_MODE: "shadow",
    OPENAI_API_KEY: "test-key",
    JOB_INTELLIGENCE_MODEL: "test-model",
  });
  assert.equal(shadowConfig.mode, "shadow");
  assert.equal(shadowConfig.model, "gpt-5.4-mini-2026-03-17");
  assert.equal(shadowConfig.reasoningEffort, "medium");
  const injectedConfig = {
    ...shadowConfig,
    model: "test-model",
  };

  const success = await requestJobIntelligence(sampleInput(), injectedConfig, {
    now: fakeClock([0, 100, 142]),
    sleep: async () => undefined,
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.store, false);
      assert.deepEqual(body.tools, []);
      assert.equal(body.model, "test-model");
      assert.equal(body.reasoning.effort, "medium");
      assert.equal(body.text.format.strict, true);
      const userMessage = body.input.find(
        (item: { role?: string }) => item.role === "user"
      );
      assert.doesNotMatch(String(userMessage?.content), /selectedRole|scenarioBrief|Role Intelligence/i);
      assert.match(String(userMessage?.content), /S0001/);
      return jsonResponse({
        id: "resp_ok",
        model: "test-model-resolved",
        output_text: JSON.stringify(sampleOpenAiOutput()),
        usage: {
          input_tokens: 100,
          output_tokens: 200,
          input_tokens_details: { cached_tokens: 20 },
          output_tokens_details: { reasoning_tokens: 30 },
        },
      });
    },
  });
  assert.equal(success.ok, true, JSON.stringify(success));
  if (!success.ok) throw new Error("expected success");
  assert.equal(success.responseId, "resp_ok");
  assert.equal(success.modelResolved, "test-model-resolved");
  assert.equal(success.latencyMs, 42);
  assert.equal(success.usage?.cached_input_tokens, 20);
  assert.equal(success.usage?.reasoning_tokens, 30);

  let attempts = 0;
  const retryModels: string[] = [];
  const retried = await requestJobIntelligence(sampleInput(), injectedConfig, {
    now: fakeClock([0, 5, 10, 25, 30]),
    sleep: async () => undefined,
    fetchImpl: async (_url, init) => {
      attempts += 1;
      retryModels.push(JSON.parse(String(init?.body)).model);
      if (attempts === 1) {
        return jsonResponse({ error: { code: "rate_limit", message: "slow down" } }, 429);
      }
      return jsonResponse({
        id: "resp_retry",
        output_text: JSON.stringify(sampleOpenAiOutput()),
      });
    },
  });
  assert.equal(retried.ok, true);
  assert.equal(attempts, 2);
  assert.deepEqual(retryModels, ["test-model", "test-model"]);

  const refused = await requestJobIntelligence(sampleInput(), injectedConfig, {
    now: fakeClock([0, 1]),
    fetchImpl: async () =>
      jsonResponse({
        id: "resp_refusal",
        output: [{ content: [{ type: "refusal", refusal: "Cannot comply." }] }],
      }),
  });
  assert.equal(refused.ok, false);
  assert.equal(refused.status, "refused");

  const incomplete = await requestJobIntelligence(sampleInput(), injectedConfig, {
    now: fakeClock([0, 1]),
    fetchImpl: async () =>
      jsonResponse({
        id: "resp_incomplete",
        status: "incomplete",
        incomplete_details: { reason: "max_output_tokens" },
      }),
  });
  assert.equal(incomplete.ok, false);
  assert.equal(incomplete.status, "incomplete");

  const invalid = await requestJobIntelligence(sampleInput(), injectedConfig, {
    now: fakeClock([0, 1]),
    fetchImpl: async () =>
      jsonResponse({
        id: "resp_invalid",
        output_text: JSON.stringify({ nope: true }),
      }),
  });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.status, "failed");
  assert.equal(invalid.errorCode, "INVALID_SCHEMA");
}

async function testQueueDedupAndShadowIsolation() {
  const testId = `job_intelligence_${Date.now()}`;
  process.env.OPENAI_JOB_INTELLIGENCE_MODE = "shadow";
  process.env.OPENAI_API_KEY = "test-key";
  try {
    await prisma.openAiCallCache.deleteMany({
      where: { cacheScope: "job_intelligence", model: "unit-model" },
    });
    const company = await prisma.companyProfile.create({
      data: {
        companyName: testId,
        sector: "Other",
        productType: "Software platform",
        targetUsers: "Engineering teams",
        companyDescription: "Test company",
        realBusinessProblems: "Build reliable software",
      },
    });
    const job = await prisma.jobAnalysis.create({
      data: {
        companyProfileId: company.id,
        jobTitle: "Full Stack Developer",
        roleFamily: "Full-stack",
        seniority: "Mid",
        jobPostText: sampleInput().jobPosting.rawText,
        firstMonthResponsibilities: "Build features",
        successDefinition: "Ship testable software",
        techStack: JSON.stringify(["React", "Node.js"]),
        mustHaveSkills: JSON.stringify(["React", "Node.js"]),
        niceToHaveSkills: JSON.stringify(["AI integration"]),
        criticalSkillAreas: JSON.stringify(["Debugging"]),
        evaluationPriorities: JSON.stringify(["Quality"]),
        analysisDepth: "Dengeli Analiz",
        candidateTimeLimit: "20 dakika",
        scenarioPreference: "Debugging senaryosu",
        analysisOutputJson: JSON.stringify({ roleFamily: "Full-stack" }),
        scenarioBriefJson: JSON.stringify({ roleFamily: "Full-stack" }),
      },
    });

    const offRun = await enqueueJobIntelligenceRun({
      jobAnalysisId: job.id,
      config: sampleConfig("off"),
    });
    assert.equal(offRun, null);

    const first = await enqueueJobIntelligenceRun({
      jobAnalysisId: job.id,
      config: sampleConfig("shadow"),
    });
    assert.ok(first);
    assert.equal(first.status, "queued");

    const duplicate = await enqueueJobIntelligenceRun({
      jobAnalysisId: job.id,
      config: sampleConfig("shadow"),
    });
    assert.equal(duplicate?.id, first.id);

    let requestCalls = 0;
    const processed = await processJobIntelligenceRun(first.id, {
      now: new Date("2026-06-24T10:00:00.000Z"),
      request: async (_input, config) => {
        requestCalls += 1;
        assert.equal(config.model, "unit-model");
        return {
          ok: true,
          status: "completed",
          responseId: "resp_db",
          modelResolved: "unit-model-resolved",
          output: sampleOpenAiOutput(),
          usage: {
            input_tokens: 10,
            output_tokens: 20,
            total_tokens: 30,
          },
          latencyMs: 12,
        };
      },
    });
    assert.equal(processed.status, "completed");
    assert.equal(processed.modelResolved, "unit-model-resolved");
    assert.equal(requestCalls, 1);
    const validationRun = await prisma.jobIntelligenceValidationRun.findFirst({
      where: { jobIntelligenceRunId: first.id },
    });
    assert.ok(validationRun);
    assert.equal(validationRun.status, "completed");

    const unchanged = await prisma.jobAnalysis.findUniqueOrThrow({
      where: { id: job.id },
    });
    assert.equal(unchanged.roleFamily, "Full-stack");
    assert.equal(unchanged.scenarioBriefJson, JSON.stringify({ roleFamily: "Full-stack" }));
    assert.equal(unchanged.roleIntelligenceSnapshotJson, null);

    const secondJob = await prisma.jobAnalysis.create({
      data: {
        companyProfileId: company.id,
        jobTitle: "Full Stack Developer",
        roleFamily: "Full-stack",
        seniority: "Mid",
        jobPostText: sampleInput().jobPosting.rawText,
        firstMonthResponsibilities: "Build features",
        successDefinition: "Ship testable software",
        techStack: JSON.stringify(["React", "Node.js"]),
        mustHaveSkills: JSON.stringify(["React", "Node.js"]),
        niceToHaveSkills: JSON.stringify(["AI integration"]),
        criticalSkillAreas: JSON.stringify(["Debugging"]),
        evaluationPriorities: JSON.stringify(["Quality"]),
        analysisDepth: "Dengeli Analiz",
        candidateTimeLimit: "20 dakika",
        scenarioPreference: "Debugging senaryosu",
        analysisOutputJson: JSON.stringify({ roleFamily: "Full-stack" }),
        scenarioBriefJson: JSON.stringify({ roleFamily: "Full-stack" }),
      },
    });
    const cachedRun = await enqueueJobIntelligenceRun({
      jobAnalysisId: secondJob.id,
      config: sampleConfig("shadow"),
    });
    assert.ok(cachedRun);
    const cachedProcessed = await processJobIntelligenceRun(cachedRun.id, {
      now: new Date("2026-06-24T10:01:00.000Z"),
      request: async () => {
        requestCalls += 1;
        throw new Error("Job intelligence cache miss unexpectedly called OpenAI");
      },
    });
    assert.equal(cachedProcessed.status, "completed");
    assert.equal(cachedProcessed.modelResolved, "unit-model");
    assert.equal(requestCalls, 1, "Second identical job should use cache hit");
    const cacheCount = await prisma.openAiCallCache.count({
      where: { cacheScope: "job_intelligence", model: "unit-model" },
    });
    assert.equal(cacheCount, 1);

    await prisma.jobAnalysis.update({
      where: { id: job.id },
      data: { jobPostText: `${sampleInput().jobPosting.rawText}\nNew line` },
    });
    const changedInput = await enqueueJobIntelligenceRun({
      jobAnalysisId: job.id,
      config: sampleConfig("shadow"),
    });
    assert.ok(changedInput);
    assert.notEqual(changedInput.id, first.id);
  } finally {
    await prisma.companyProfile.deleteMany({
      where: { companyName: testId },
    });
    await prisma.openAiCallCache.deleteMany({
      where: { cacheScope: "job_intelligence", model: "unit-model" },
    });
  }
}

function sampleConfig(mode: "off" | "shadow"): JobIntelligenceConfig {
  return {
    mode,
    apiKey: "test-key",
    model: "unit-model",
    reasoningEffort: "medium",
    maxOutputTokens: 5000,
    timeoutMs: 1000,
    promptVersion: JOB_INTELLIGENCE_PROMPT_VERSION,
    schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
  };
}

function sampleInput(): JobIntelligenceInput {
  const rawText =
    "Title: Full Stack Developer. Minimum 2 years software development experience. Required React, Node.js, REST API, SQL. Preferred AI integrations.";
  const catalog = buildEvidenceCatalog(rawText);
  return {
    jobPosting: {
      rawText,
      sourceType: "unknown",
      evidenceCatalog: toModelEvidenceCatalog(catalog),
    },
    accountCompanyContext: {
      name: "Unit Company",
      sector: "Other",
      productType: "Software",
      targetUsers: ["Engineers"],
      publicDescription: "Builds tools",
    },
    analysisContext: {
      accountCompanyMayDifferFromPostingCompany: true,
      mode: "shadow",
    },
  };
}

function sampleOpenAiOutput(): JobIntelligenceSnapshotOutput {
  const titleEvidence = evidence(
    "Title: Full Stack Developer",
    "title",
    "Explicit title in the posting."
  );
  const skillEvidence = evidence(
    "Required React, Node.js, REST API, SQL",
    "required",
    "Required stack appears in the job text."
  );
  return {
    schemaVersion: JOB_INTELLIGENCE_SCHEMA_VERSION,
    detectedLanguage: "en",
    conciseSummary: "Full-stack software role with React, Node.js and REST API work.",
    company: {
      postingCompanyName: textField(null, "missing", []),
      sector: textField(null, "missing", []),
      productType: textField(null, "missing", []),
      targetUsers: listField([], "missing", []),
      companyDescription: textField(null, "missing", []),
      accountCompanyConflict: {
        hasConflict: false,
        description: null,
        evidence: [],
      },
    },
    employment: {
      jobType: textField(null, "missing", []),
      contractType: textField(null, "missing", []),
      location: textField(null, "missing", []),
      workModel: textField(null, "missing", []),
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
      explicitTitle: textField("Full Stack Developer", "explicit", [titleEvidence]),
      primaryRole: {
        canonicalLabel: "full_stack_developer",
        displayLabel: "Full Stack Developer",
        roleFamily: "full_stack",
        specialization: "JavaScript Full Stack",
        confidence: 0.92,
        evidence: [titleEvidence],
      },
      alternativeRoles: [
        {
          canonicalLabel: "software_engineer",
          displayLabel: "Software Engineer",
          roleFamily: "software_engineering",
          specialization: null,
          confidence: 0.58,
          evidence: [titleEvidence],
        },
      ],
      seniority: {
        suggestedBand: "junior_plus",
        alternatives: ["mid"],
        confidence: 0.74,
        evidence: [
          evidence(
            "Minimum 2 years software development experience",
            "required",
            "Years of experience signal junior-plus to mid range."
          ),
        ],
        requiresCompanyApproval: true,
      },
      primaryResponsibilities: [
        signal("Full-stack feature development", 0.9, [titleEvidence]),
      ],
      implementationSurfaces: [
        signal("React frontend", 0.88, [skillEvidence]),
        signal("Node.js backend", 0.88, [skillEvidence]),
      ],
      supportSignals: [signal("SQL data access", 0.7, [skillEvidence])],
      preferredDepth: [
        signal(
          "AI integrations",
          0.58,
          [evidence("Preferred AI integrations", "preferred", "Preferred signal.")]
        ),
      ],
      domainContext: [],
      avoidAsPrimary: ["Database Administrator", "DevOps / SRE"],
    },
    skills: {
      core: [
        skill("React", "required", "core", [skillEvidence]),
        skill("Node.js", "required", "core", [skillEvidence]),
        skill("REST API", "required", "core", [skillEvidence]),
      ],
      supporting: [skill("SQL", "required", "supporting", [skillEvidence])],
      preferred: [
        skill(
          "AI integrations",
          "preferred",
          "preferred",
          [evidence("Preferred AI integrations", "preferred", "Preferred signal.")]
        ),
      ],
      notAssessmentCritical: [],
      alternativeGroups: [],
    },
    scenarioGuidance: {
      recommendedFormats: [
        {
          format: "feature_design",
          label: "Full-stack feature design",
          reason: "Measures frontend, backend, API and validation thinking.",
          targetSkills: ["React", "Node.js", "REST API"],
          confidence: 0.88,
        },
      ],
      focusAreas: ["Full-stack feature flow", "React UI behavior", "Node.js REST API"],
      avoidAreas: ["DBA operations", "backup/recovery", "DevOps ownership"],
      artifactSuggestions: ["Small feature brief", "API contract", "UI state notes"],
    },
    contradictions: [],
    missingCriticalInformation: [],
    clarificationQuestions: [
      {
        question: "Should AI integration be core or preferred for this role?",
        reason: "The posting marks AI integration as preferred.",
        targetField: "preferredDepth",
        priority: "useful",
      },
    ],
    readiness: "draft_allowed",
  };
}

function textField(
  value: string | null,
  status: "explicit" | "inferred" | "missing" | "conflicting",
  evidenceItems: ReturnType<typeof evidence>[]
) {
  return {
    value,
    status,
    confidence: value ? 0.8 : 0,
    evidence: evidenceItems,
    requiresCompanyApproval: status !== "explicit",
  };
}

function listField(
  values: string[],
  status: "explicit" | "inferred" | "missing" | "conflicting",
  evidenceItems: ReturnType<typeof evidence>[]
) {
  return {
    values,
    status,
    confidence: values.length ? 0.8 : 0,
    evidence: evidenceItems,
    requiresCompanyApproval: status !== "explicit",
  };
}

function signal(label: string, confidence: number, evidenceItems: ReturnType<typeof evidence>[]) {
  return { label, confidence, evidence: evidenceItems };
}

function skill(
  displayLabel: string,
  requirementType:
    | "required"
    | "preferred"
    | "alternative"
    | "at_least_one"
    | "awareness"
    | "willingness"
    | "mentioned",
  relevance: "core" | "supporting" | "preferred" | "not_assessment_critical",
  evidenceItems: ReturnType<typeof evidence>[]
) {
  return {
    canonicalLabel: displayLabel.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, "_"),
    displayLabel,
    requirementType,
    relevance,
    confidence: 0.86,
    evidence: evidenceItems,
    requiresCompanyApproval: relevance !== "core",
  };
}

function evidence(
  quote: string,
  section:
    | "title"
    | "compensation"
    | "company"
    | "role_summary"
    | "responsibilities"
    | "required"
    | "preferred"
    | "culture"
    | "job_type"
    | "unknown",
  rationale: string
) {
  return { sourceSpanId: "S0001", quote, rationale };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fakeClock(values: number[]) {
  let index = 0;
  return () => values[Math.min(index++, values.length - 1)];
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
