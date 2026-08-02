import assert from "node:assert/strict";
import { buildScenarioDataPack } from "../lib/scenario-work-pack";

type Fixture = {
  id: string;
  input: Parameters<typeof buildScenarioDataPack>[0];
  mustInclude: string[];
  mustNotMatch: RegExp;
  maximumCandidateArtifactCount?: number;
};

const base = {
  jobAnalysisId: "job_fixture",
  selectedScenarioId: "scenario_fixture",
  generationKey: "job_fixture:selected",
  companyContext: "Synthetic company context",
  reportedProblems: [],
  seniority: "Mid",
  approvedEvaluationPlanHash: "plan_hash",
  approvedJobContextHash: "job_hash",
};

const fixtures: Fixture[] = [
  {
    id: "soma-fullstack-fleet",
    input: {
      ...base,
      roleFamily: "Full Stack Development",
      jobTitle: "Junior Full-Stack Developer",
      scenarioType: "Araç Bazlı Yakıt Tüketimini Gösteren Raporlama ve Tutarsızlık Kontrolü",
      problemContext: "Araç bazlı yakıt tüketimi raporunda km ve litre tutarsızlığı var.",
      candidateTask: "DB schema, API, UI validation ve test yaklaşımını tasarlayın.",
      measuredSkillAreas: ["Full-stack implementation"],
      testedSkills: ["React", "REST API", "Database", "Validation", "Test"],
      supportingSkills: ["SQL awareness"],
    },
    mustInclude: ["api", "database", "data", "testing"],
    mustNotMatch: /users|events|purchases|purchase_funnel|payment provider|app_version|segment analysis|tracking event/i,
    maximumCandidateArtifactCount: 4,
  },
  {
    id: "vertigo-data-analyst",
    input: {
      ...base,
      roleFamily: "Data/Analytics",
      jobTitle: "Data Analyst",
      scenarioType: "In-Game Event Başarı Oranında Düşüş",
      problemContext: "In-game event success ratio önceki döneme göre düşüyor.",
      candidateTask: "SQL/data artifact ile event_success_ratio hesaplayıp dönem karşılaştırması yapın.",
      measuredSkillAreas: ["SQL", "Metric analysis"],
      testedSkills: ["SQL", "Event success ratio", "Dashboard"],
      supportingSkills: ["Product analytics"],
    },
    mustInclude: ["data", "database"],
    mustNotMatch: /payment provider|checkout|purchase_funnel/i,
  },
  {
    id: "saas-backend",
    input: {
      ...base,
      roleFamily: "Backend Development",
      jobTitle: "Backend Engineer",
      scenarioType: "Webhook idempotency and error handling",
      problemContext: "Third-party webhook duplicate callback creates inconsistent records.",
      candidateTask: "API contract, service code, DB schema and tests for idempotency.",
      measuredSkillAreas: ["Backend API"],
      testedSkills: ["REST API", "Database", "Idempotency", "Tests"],
      supportingSkills: ["Observability"],
    },
    mustInclude: ["api", "code", "database", "data"],
    mustNotMatch: /purchase_funnel|store_opened|item_selected/i,
    maximumCandidateArtifactCount: 4,
  },
  {
    id: "ai-ml",
    input: {
      ...base,
      roleFamily: "AI/ML Engineering",
      jobTitle: "AI Engineer",
      scenarioType: "RAG answer quality evaluation",
      problemContext: "Model outputs sometimes answer ambiguous prompts without asking clarification.",
      candidateTask: "Use eval dataset, model output and metric definitions to propose an experiment.",
      measuredSkillAreas: ["AI evaluation"],
      testedSkills: ["LLM", "RAG", "eval dataset", "model output"],
      supportingSkills: ["Python"],
    },
    mustInclude: ["ai_ml"],
    mustNotMatch: /only SQL analyst|purchase_funnel|checkout/i,
  },
  {
    id: "qa",
    input: {
      ...base,
      roleFamily: "QA Automation",
      jobTitle: "QA Automation Engineer",
      scenarioType: "Requirement to automation coverage",
      problemContext: "A form accepts invalid edge-case inputs.",
      candidateTask: "Review requirement, bug behavior and write a test plan.",
      measuredSkillAreas: ["Testing"],
      testedSkills: ["Requirement", "Bug report", "Automation", "Test plan"],
      supportingSkills: ["API"],
    },
    mustInclude: ["testing"],
    mustNotMatch: /purchase_funnel|payment provider/i,
  },
  {
    id: "devops",
    input: {
      ...base,
      roleFamily: "DevOps/SRE",
      jobTitle: "SRE",
      scenarioType: "Deployment incident diagnosis",
      problemContext: "Latency and error rate increased after deployment.",
      candidateTask: "Use logs, metrics, config and runbook thinking to diagnose.",
      measuredSkillAreas: ["Incident response"],
      testedSkills: ["logs", "metrics", "deployment", "runbook"],
      supportingSkills: ["CI/CD"],
    },
    mustInclude: ["observability"],
    mustNotMatch: /purchase_funnel|users.csv/i,
    maximumCandidateArtifactCount: 4,
  },
  {
    id: "ux-product",
    input: {
      ...base,
      roleFamily: "UX/Product",
      jobTitle: "Product Manager",
      scenarioType: "User feedback prioritisation",
      problemContext: "Users do not understand a reporting screen's metric.",
      candidateTask: "Use feedback, UI state and product metric to prioritize.",
      measuredSkillAreas: ["Product decision"],
      testedSkills: ["User feedback", "Prioritisation", "Acceptance criteria"],
      supportingSkills: ["UX"],
    },
    mustInclude: ["screen_mock"],
    mustNotMatch: /must write SQL|code solution required|purchase_funnel/i,
    maximumCandidateArtifactCount: 4,
  },
  {
    id: "cybersecurity",
    input: {
      ...base,
      roleFamily: "Cybersecurity",
      jobTitle: "Security Engineer",
      scenarioType: "Access policy finding remediation",
      problemContext: "A synthetic log shows broad export access.",
      candidateTask: "Review finding, risk and remediation plan.",
      measuredSkillAreas: ["Security"],
      testedSkills: ["threat", "access policy", "remediation"],
      supportingSkills: ["logs"],
    },
    mustInclude: ["security"],
    mustNotMatch: /purchase_funnel|checkout/i,
  },
  {
    id: "unknown-other",
    input: {
      ...base,
      roleFamily: "Other",
      jobTitle: "Technical Specialist",
      scenarioType: "Customer integration issue",
      problemContext: "A customer integration returns inconsistent API responses.",
      candidateTask: "Use approved problem context to produce meaningful artifacts.",
      measuredSkillAreas: ["API reasoning"],
      testedSkills: ["API", "debugging"],
      supportingSkills: [],
    },
    mustInclude: ["api"],
    mustNotMatch: /purchase_funnel|store_opened|payment_initiated/i,
  },
];

function main() {
  for (const fixture of fixtures) {
    const result = buildScenarioDataPack(fixture.input);
    assert.equal(result.validation.ok, true, `${fixture.id}: ${result.validation.errors.join("; ")}`);
    assert.ok(
      result.publicPack.artifacts.length <=
        (fixture.maximumCandidateArtifactCount ?? 6),
      `${fixture.id}: candidate artifact count ${result.publicPack.artifacts.length} exceeds the P2 evidence budget`
    );
    const serialized = JSON.stringify(result.publicPack);
    for (const type of fixture.mustInclude) {
      assert.ok(
        result.publicPack.artifacts.some((artifact) => artifact.type === type),
        `${fixture.id}: missing ${type}`
      );
    }
    assert.doesNotMatch(serialized, fixture.mustNotMatch, fixture.id);
    for (const section of result.publicPack.answerSections) {
      assert.ok(section.relevantArtifactIds.length > 0, `${fixture.id}: section ${section.id} has no artifact refs`);
    }
  }

  console.log("scenario-semantic-alignment tests passed");
}

main();
