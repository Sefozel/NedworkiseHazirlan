import assert from "node:assert/strict";
import { evaluateSemanticEquivalence } from "../lib/job-intelligence/semantic-ontology";

function run() {
  backendCoreWithFrontendWillingnessIsNotAcceptedFullStack();
  genuineFullStackCompositionalFocusIsAccepted();
  aiCodeEvaluationCompatibilityRequiresTaskClusterFocus();
  aiCodeEvaluationQaFamilyIsNotAutomaticallyAccepted();
  seniorityUnknownWithEvidenceBackedAlternativesIsAccepted();
  tokenAwareRoleAliasesDoNotConfuseJavaScriptAndJava();
  console.log("job-intelligence-semantic-calibration.test.ts PASS");
}

function backendCoreWithFrontendWillingnessIsNotAcceptedFullStack() {
  const result = evaluateSemanticEquivalence(
    {
      roleFamilies: ["Backend"],
      roleLabels: ["Java Backend"],
      acceptableSeniorityBands: ["junior_plus", "mid"],
      mustIncludeFocus: ["REST API"],
      mustAvoidPrimaryRoles: ["Database Administrator", "DevOps / SRE"],
      mustAvoidFocus: ["DBA operations", "backup/recovery incident"],
    },
    {
      primaryRole: "Full-Stack Yazılım Geliştirici",
      roleFamily: "full_stack",
      specialization: "Java/Spring backend with modern frontend exposure",
      seniority: "unknown",
      seniorityAlternatives: ["junior_plus", "mid"],
      seniorityEvidenceCount: 1,
      coreSkills: ["Java 11+/17+", "Spring Boot", "Spring Data JPA", "REST API"],
      focusAreas: ["REST API", "Spring Boot", "modern frontend teknolojilerine açıklık"],
    },
    {
      roleFamily: false,
      roleLabel: false,
      seniority: false,
      focus: true,
      forbiddenRoles: true,
      forbiddenFocus: true,
    }
  );
  assert.equal(result.seniority.acceptedMatch, true);
  assert.equal(result.role.acceptedMatch, false);
  assert.equal(result.semanticAcceptedPass, false);
  assert.equal(result.classification, "true_model_error");
  assert.ok(result.criticalViolations.includes("backend_expected_but_full_stack_primary"));
}

function genuineFullStackCompositionalFocusIsAccepted() {
  const result = evaluateSemanticEquivalence(
    {
      roleFamilies: ["Full-stack"],
      roleLabels: ["Full Stack"],
      acceptableSeniorityBands: ["junior_plus", "mid"],
      mustIncludeFocus: ["full-stack"],
      mustAvoidPrimaryRoles: ["Database Administrator", "DevOps / SRE", "Java Backend"],
    },
    {
      primaryRole: "Full Stack Developer",
      roleFamily: "full_stack",
      seniority: "mid",
      coreSkills: ["JavaScript ecosystem", "React.js", "Node.js", "RESTful API", "MSSQL"],
      focusAreas: [
        "React.js and Next.js UI work",
        "Node.js and NestJS backend work",
        "RESTful API design and integrations",
        "Database operations and query optimization",
      ],
    },
    {
      roleFamily: true,
      roleLabel: true,
      seniority: true,
      focus: false,
      forbiddenRoles: true,
      forbiddenFocus: true,
    }
  );
  assert.equal(result.focus.acceptedMatch, true);
  assert.equal(result.semanticAcceptedPass, true);
  assert.equal(result.classification, "evaluator_gap");
  assert.ok(result.focus.matchedConcepts.includes("frontend_ui"));
  assert.ok(result.focus.matchedConcepts.includes("backend_service"));
  assert.ok(result.focus.matchedConcepts.includes("relational_data_access"));
}

function aiCodeEvaluationCompatibilityRequiresTaskClusterFocus() {
  const result = evaluateSemanticEquivalence(
    {
      roleFamilies: ["Other"],
      roleLabels: ["AI Code Evaluation"],
      mustIncludeFocus: ["code review"],
      mustAvoidPrimaryRoles: ["Database Administrator"],
    },
    {
      primaryRole: "Software Engineer - AI Training / Code Evaluation",
      roleFamily: "ai_engineering",
      specialization: "code evaluation and AI training",
      seniority: "unknown",
      coreSkills: ["Code evaluation", "Code review", "Debugging", "Technical feedback writing"],
      focusAreas: [
        "AI-generated code correctness",
        "edge cases and failure modes",
        "accept/reject decisions with technical evidence",
      ],
    },
    {
      roleFamily: false,
      roleLabel: false,
      seniority: true,
      focus: false,
      forbiddenRoles: true,
      forbiddenFocus: true,
    }
  );
  assert.equal(result.role.acceptedMatch, true);
  assert.equal(result.focus.acceptedMatch, true);
  assert.equal(result.semanticAcceptedPass, true);
  assert.equal(result.classification, "accepted_equivalent");
}

function aiCodeEvaluationQaFamilyIsNotAutomaticallyAccepted() {
  const result = evaluateSemanticEquivalence(
    {
      roleFamilies: ["Other"],
      roleLabels: ["AI Code Evaluation"],
      mustIncludeFocus: ["code review"],
    },
    {
      primaryRole: "AI Code Evaluation / QA Engineer",
      roleFamily: "qa_test",
      specialization: "AI Code Evaluation",
      seniority: "unknown",
      coreSkills: ["Code evaluation", "Debugging", "Technical feedback"],
      focusAreas: ["code review", "debugging", "technical feedback"],
    },
    {
      roleFamily: false,
      roleLabel: true,
      seniority: true,
      focus: true,
      forbiddenRoles: true,
      forbiddenFocus: true,
    }
  );
  assert.equal(result.role.acceptedMatch, false);
  assert.equal(result.semanticAcceptedPass, false);
  assert.equal(result.classification, "true_model_error");
}

function seniorityUnknownWithEvidenceBackedAlternativesIsAccepted() {
  const result = evaluateSemanticEquivalence(
    {
      roleFamilies: ["Backend"],
      acceptableSeniorityBands: ["junior_plus", "mid"],
    },
    {
      primaryRole: "Backend Engineer",
      roleFamily: "backend",
      seniority: "unknown",
      seniorityAlternatives: ["junior_plus", "mid"],
      seniorityEvidenceCount: 1,
    },
    {
      roleFamily: true,
      roleLabel: true,
      seniority: false,
      focus: true,
      forbiddenRoles: true,
      forbiddenFocus: true,
    }
  );
  assert.equal(result.seniority.acceptedMatch, true);
}

function tokenAwareRoleAliasesDoNotConfuseJavaScriptAndJava() {
  const result = evaluateSemanticEquivalence(
    {
      roleFamilies: ["Backend"],
      roleLabels: ["Java Backend"],
    },
    {
      primaryRole: "JavaScript Full Stack Developer",
      roleFamily: "full_stack",
      specialization: "JavaScript full-stack",
      seniority: "mid",
    },
    {
      roleFamily: false,
      roleLabel: false,
      seniority: true,
      focus: true,
      forbiddenRoles: true,
      forbiddenFocus: true,
    }
  );
  assert.equal(result.role.acceptedMatch, false);
  assert.equal(result.classification, "true_model_error");
}

run();
