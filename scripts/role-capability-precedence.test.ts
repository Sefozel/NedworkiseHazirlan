import assert from "node:assert/strict";
import {
  ROLE_CAPABILITY_TAXONOMY_VERSION,
  normalizeRoleIdentity,
  resolveRoleCapabilityClassification,
  type RoleCapabilityFamilyId,
  type RoleClassificationSource,
} from "../lib/role-capability-resolver";
import { buildRoleCapabilityProfile } from "../lib/scenario-work-pack";

type RoleCase = {
  id: number;
  label: string;
  roleFamily: string;
  jobTitle: string;
  expectedFamily: RoleCapabilityFamilyId;
  expectedSource: RoleClassificationSource;
  expectedMismatch?: boolean;
  expectedTitleFamily?: RoleCapabilityFamilyId | null;
  testedSkills?: readonly string[];
  supportingSkills?: readonly string[];
};

const SOURCE_CONTRACT = {
  explicit_role_family: { confidence: 0.98, weight: 1 },
  exact_job_title: { confidence: 0.92, weight: 0.9 },
  strong_title_inference: { confidence: 0.84, weight: 0.78 },
  task_context: { confidence: 0.7, weight: 0.62 },
  skill_fallback: { confidence: 0.56, weight: 0.45 },
  default: { confidence: 0.38, weight: 0.2 },
} satisfies Record<
  RoleClassificationSource,
  { confidence: number; weight: number }
>;

const ROLE_CASES = [
  {
    id: 1,
    label: "Frontend stays software engineering",
    roleFamily: "Frontend",
    jobTitle: "Mid Frontend Developer",
    expectedFamily: "software_application_engineering",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "software_application_engineering",
    testedSkills: ["Accessibility", "Design Systems"],
  },
  {
    id: 2,
    label: "Backend stays software engineering",
    roleFamily: "Backend",
    jobTitle: "Senior Backend Engineer",
    expectedFamily: "software_application_engineering",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "software_application_engineering",
    testedSkills: ["API Design"],
    supportingSkills: ["UX research"],
  },
  {
    id: 3,
    label: "Full-stack stays software engineering",
    roleFamily: "Full-stack",
    jobTitle: "Full-Stack Developer",
    expectedFamily: "software_application_engineering",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "software_application_engineering",
    supportingSkills: ["Responsive Design"],
  },
  {
    id: 4,
    label: "Mobile stays software engineering",
    roleFamily: "Mobile",
    jobTitle: "Mobile Engineer",
    expectedFamily: "software_application_engineering",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "software_application_engineering",
    supportingSkills: ["Accessibility"],
  },
  {
    id: 5,
    label: "Product Designer stays UX",
    roleFamily: "Product Designer",
    jobTitle: "Senior Product Designer",
    expectedFamily: "ux_research_design_content",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "ux_research_design_content",
    supportingSkills: ["Frontend Development"],
  },
  {
    id: 6,
    label: "UX stays UX",
    roleFamily: "UX",
    jobTitle: "Lead UX Designer",
    expectedFamily: "ux_research_design_content",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "ux_research_design_content",
    supportingSkills: ["TypeScript"],
  },
  {
    id: 7,
    label: "Other falls back to an exact frontend title",
    roleFamily: "Other",
    jobTitle: "Mid Frontend Developer",
    expectedFamily: "software_application_engineering",
    expectedSource: "exact_job_title",
    expectedTitleFamily: "software_application_engineering",
  },
  {
    id: 8,
    label: "Other falls back to an exact product-design title",
    roleFamily: "Other",
    jobTitle: "Product Designer",
    expectedFamily: "ux_research_design_content",
    expectedSource: "exact_job_title",
    expectedTitleFamily: "ux_research_design_content",
  },
  {
    id: 9,
    label: "Unknown input uses the deterministic software default",
    roleFamily: "Unknown",
    jobTitle: "Generalist",
    expectedFamily: "software_application_engineering",
    expectedSource: "default",
    expectedTitleFamily: null,
  },
  {
    id: 10,
    label: "AI/ML stays AI/ML",
    roleFamily: "AI/ML",
    jobTitle: "AI Engineer",
    expectedFamily: "ai_ml_intelligent_systems",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "ai_ml_intelligent_systems",
    supportingSkills: ["Accessibility"],
  },
  {
    id: 11,
    label: "Data/Analytics stays data",
    roleFamily: "Data/Analytics",
    jobTitle: "Data Analyst",
    expectedFamily: "data_analytics_information",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "data_analytics_information",
    supportingSkills: ["UI Design"],
  },
  {
    id: 12,
    label: "DevOps/Platform stays platform",
    roleFamily: "DevOps/Platform",
    jobTitle: "DevOps Engineer",
    expectedFamily: "platform_cloud_devops_sre",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "platform_cloud_devops_sre",
    supportingSkills: ["Dashboard Design"],
  },
  {
    id: 13,
    label: "QA/Test Automation stays quality engineering",
    roleFamily: "QA/Test Automation",
    jobTitle: "QA Engineer",
    expectedFamily: "quality_engineering_testing",
    expectedSource: "explicit_role_family",
    expectedTitleFamily: "quality_engineering_testing",
  },
  {
    id: 14,
    label: "Explicit Frontend wins a conflicting Product Designer title",
    roleFamily: "Frontend",
    jobTitle: "Product Designer",
    expectedFamily: "software_application_engineering",
    expectedSource: "explicit_role_family",
    expectedMismatch: true,
    expectedTitleFamily: "ux_research_design_content",
  },
] as const satisfies readonly RoleCase[];

function expectedEvidenceValue(testCase: RoleCase) {
  if (testCase.expectedSource === "explicit_role_family") {
    return testCase.roleFamily;
  }
  if (
    testCase.expectedSource === "exact_job_title" ||
    testCase.expectedSource === "strong_title_inference"
  ) {
    return testCase.jobTitle;
  }
  return testCase.expectedFamily;
}

function assertDecisionContract(
  label: string,
  actual: ReturnType<typeof resolveRoleCapabilityClassification>,
  expected: {
    family: RoleCapabilityFamilyId;
    source: RoleClassificationSource;
    evidenceValue: string;
  }
) {
  const sourceContract = SOURCE_CONTRACT[expected.source];
  assert.equal(actual.version, ROLE_CAPABILITY_TAXONOMY_VERSION, `${label}: version`);
  assert.equal(actual.primaryFamilyId, expected.family, `${label}: family`);
  assert.equal(actual.source, expected.source, `${label}: source`);
  assert.equal(actual.confidence, sourceContract.confidence, `${label}: confidence`);
  assert.deepEqual(
    actual.evidence,
    [
      {
        origin: expected.source,
        value: expected.evidenceValue,
        weight: sourceContract.weight,
      },
    ],
    `${label}: evidence`
  );
}

function assertFourteenRoleCases() {
  assert.equal(ROLE_CASES.length, 14);
  assert.deepEqual(
    ROLE_CASES.map((testCase) => testCase.id),
    Array.from({ length: 14 }, (_, index) => index + 1)
  );

  for (const testCase of ROLE_CASES) {
    const input = {
      roleFamily: testCase.roleFamily,
      jobTitle: testCase.jobTitle,
      testedSkills:
        "testedSkills" in testCase ? testCase.testedSkills : undefined,
      supportingSkills:
        "supportingSkills" in testCase
          ? testCase.supportingSkills
          : undefined,
    };
    const actual = resolveRoleCapabilityClassification(input);
    const repeated = resolveRoleCapabilityClassification(input);
    const label = `case ${testCase.id} (${testCase.label})`;

    assert.deepEqual(repeated, actual, `${label}: resolution must be deterministic`);
    assertDecisionContract(label, actual, {
      family: testCase.expectedFamily,
      source: testCase.expectedSource,
      evidenceValue: expectedEvidenceValue(testCase),
    });
    assert.equal(
      actual.titleInferredFamilyId,
      testCase.expectedTitleFamily ?? null,
      `${label}: title family`
    );
    assert.equal(
      actual.mismatch,
      "expectedMismatch" in testCase
        ? testCase.expectedMismatch
        : false,
      `${label}: mismatch`
    );
    assert.equal(actual.explicitRoleFamily, testCase.roleFamily, `${label}: explicit value`);

    if (
      "expectedMismatch" in testCase &&
      testCase.expectedMismatch === true
    ) {
      assert.deepEqual(actual.warnings, [
        "Explicit role family remains authoritative; the controlled job-title classification resolves to ux_research_design_content.",
      ]);
    } else {
      assert.deepEqual(actual.warnings, [], `${label}: warnings`);
    }
  }
}

function assertNormalizationContract() {
  const normalizationCases = [
    ["ＱＡ／Ｔｅｓｔ—Ａｕｔｏｍａｔｉｏｎ", "qa test automation"],
    ["  DİĞER  ", "diger"],
    ["Full‑stack", "full stack"],
    ["AI／ML—Engineering", "ai ml engineering"],
    ["UX/UI-Designer", "ux ui designer"],
  ] as const;

  for (const [input, expected] of normalizationCases) {
    assert.equal(normalizeRoleIdentity(input), expected, `normalize ${JSON.stringify(input)}`);
  }

  assertDecisionContract(
    "NFKC/slash/dash role-family classification",
    resolveRoleCapabilityClassification({
      roleFamily: "ＱＡ／Ｔｅｓｔ—Ａｕｔｏｍａｔｉｏｎ",
      jobTitle: "QA Engineer",
    }),
    {
      family: "quality_engineering_testing",
      source: "explicit_role_family",
      evidenceValue: "QA/Test—Automation",
    }
  );

  assertDecisionContract(
    "Turkish generic role-family title fallback",
    resolveRoleCapabilityClassification({
      roleFamily: "DİĞER",
      jobTitle: "Frontend Developer",
    }),
    {
      family: "software_application_engineering",
      source: "exact_job_title",
      evidenceValue: "Frontend Developer",
    }
  );
}

function assertRemainingEvidenceSources() {
  assertDecisionContract(
    "strong title inference",
    resolveRoleCapabilityClassification({
      roleFamily: "Other",
      jobTitle: "Lead Game Designer",
    }),
    {
      family: "game_interactive_media_engineering",
      source: "strong_title_inference",
      evidenceValue: "Lead Game Designer",
    }
  );

  assertDecisionContract(
    "task context fallback",
    resolveRoleCapabilityClassification({
      roleFamily: "Other",
      candidateTask: "Review the current source code and API endpoint behavior.",
    }),
    {
      family: "software_application_engineering",
      source: "task_context",
      evidenceValue: "software_application_engineering",
    }
  );

  assertDecisionContract(
    "skill fallback",
    resolveRoleCapabilityClassification({
      roleFamily: "Unspecified",
      testedSkills: ["Accessibility"],
    }),
    {
      family: "ux_research_design_content",
      source: "skill_fallback",
      evidenceValue: "ux_research_design_content",
    }
  );
}

function assertMaviFrontendProfile() {
  const measuredSkillAreas = [
    "Responsive ve erişilebilirlik",
    "UI component davranışı",
    "Defect ve risk analizi",
    "State yönetimi",
    "API ve servis davranışı",
  ];
  const testedSkills = [
    "Responsive Design",
    "Accessibility",
    "Frontend Testing",
    "State Management",
    "Frontend Development",
    "API Response Handling",
  ];
  const profile = buildRoleCapabilityProfile({
    roleFamily: "Frontend",
    jobTitle: "Mid Frontend Developer",
    scenarioType: "Özellik geliştirme",
    problemContext:
      "MaviLiman masaüstü ve tablet operasyon akışındaki kritik güncelleme tutarsızlığı incelenecek.",
    candidateTask:
      "Mevcut React/TypeScript frontend akışını code review ile inceleyin; responsive, accessibility, state ve API davranışı risklerini kanıtla değerlendirin.",
    companyContext:
      "MaviLiman frontend uygulaması React, TypeScript, Next.js, REST API ve Playwright kullanır.",
    measuredSkillAreas,
    testedSkills,
    supportingSkills: ["React", "TypeScript", "Next.js", "REST API", "Playwright"],
  });

  assert.equal(profile.version, ROLE_CAPABILITY_TAXONOMY_VERSION);
  assert.equal(profile.primaryFamilyId, "software_application_engineering");
  assert.notEqual(profile.primaryFamilyId, "ux_research_design_content");
  assert.equal(profile.confidence, SOURCE_CONTRACT.explicit_role_family.confidence);
  assert.deepEqual(profile.evidence, [
    {
      origin: "explicit_role_family",
      value: "Frontend",
      weight: SOURCE_CONTRACT.explicit_role_family.weight,
    },
  ]);

  for (const specialization of [
    "Frontend",
    "Application engineering",
    ...measuredSkillAreas,
  ]) {
    assert.ok(
      profile.specializations.includes(specialization),
      `Mavi specialization missing: ${specialization}`
    );
  }
  assert.equal(new Set(profile.specializations).size, profile.specializations.length);
  assert.ok(profile.specializations.length <= 12);

  const expectedCapabilityIds = [
    "software_application_engineering",
    "responsive_ve_erisilebilirlik",
    "ui_component_davranisi",
    "defect_ve_risk_analizi",
    "state_yonetimi",
    "api_ve_servis_davranisi",
    "responsive_design",
    "accessibility",
    "frontend_testing",
    "state_management",
    "frontend_development",
    "api_response_handling",
  ];
  for (const capabilityId of expectedCapabilityIds) {
    assert.ok(
      profile.capabilityIds.includes(capabilityId),
      `Mavi capability missing: ${capabilityId}`
    );
  }
  assert.equal(profile.capabilityIds[0], "software_application_engineering");
  assert.equal(new Set(profile.capabilityIds).size, profile.capabilityIds.length);
  assert.ok(!profile.secondaryFamilyIds.includes(profile.primaryFamilyId));
}

function main() {
  assertFourteenRoleCases();
  assertNormalizationContract();
  assertRemainingEvidenceSources();
  assertMaviFrontendProfile();
  console.log("role capability precedence: 14 cases and profile contract passed");
}

main();
