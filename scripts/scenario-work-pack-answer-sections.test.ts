import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileAiWorkPackOutput, type AiWorkPackOutput } from "../lib/scenario-work-pack-ai";
import {
  artifactContent,
  artifactRow,
  buildAiWorkPackTestInput,
} from "./scenario-work-pack-ai-fixtures";

type DomainCase = {
  name: string;
  inputOverrides: NonNullable<Parameters<typeof buildAiWorkPackTestInput>[0]>;
  title: string;
  prompt: string;
  parts: string[];
  forbiddenTerms: RegExp[];
};

const genericContaminationTerms = [
  /API sözleşmesi ve hata davranışını tasarla/i,
  /Panel\/tablo davranışını ve filtreleri açıkla/i,
  /ay, araç ve durum filtreleri/i,
  /Eksik veri, sıfır km, negatif yakıt/i,
  /liters_per_100_km/i,
  /monthly_vehicle_usage/i,
  /Gönderen hesap|Alıcı IBAN|OTP|para transferi|transferFlow/i,
];

const cases: DomainCase[] = [
  {
    name: "jotform_form_builder",
    inputOverrides: {
      jobAnalysisId: "job_jotform_form_builder",
      selectedScenarioId: "scenario_jotform_form_builder",
      generationKey: "job_jotform_form_builder:selected",
      roleFamily: "Full Stack Development",
      jobTitle: "Full Stack Developer",
      companyContext: "No-code form builder product with submissions, conditional logic and integrations.",
      problemContext: "Users need a conditional form flow that validates submissions and preserves draft state.",
      candidateTask: "Review the form builder flow and explain the implementation trade-offs.",
      measuredSkillAreas: ["Form builder UX", "State management", "Validation"],
      testedSkills: ["React", "Node.js", "Form validation"],
    },
    title: "Form koşulları ve submission state'ini açıkla",
    prompt:
      "Koşullu alan görünürlüğü, taslak kaydetme ve submission validation kararlarını form builder materyaline göre yaz.",
    parts: ["conditional visibility", "draft state", "submission validation"],
    forbiddenTerms: genericContaminationTerms,
  },
  {
    name: "game_designer",
    inputOverrides: {
      jobAnalysisId: "job_game_designer",
      selectedScenarioId: "scenario_game_designer",
      generationKey: "job_game_designer:selected",
      roleFamily: "Game Design",
      jobTitle: "Game Designer",
      companyContext: "Mobile game studio working on level progression and economy balance.",
      problemContext: "A level loop needs clearer player motivation, reward pacing and difficulty curve.",
      candidateTask: "Use the game design material to evaluate player progression choices.",
      measuredSkillAreas: ["Game loop design", "Economy balance", "Player motivation"],
      testedSkills: ["Level design", "Balancing", "Player feedback"],
    },
    title: "Level loop ve ödül ritmini değerlendir",
    prompt:
      "Oyuncu motivasyonu, zorluk eğrisi ve reward pacing kararlarını verilen level brief'e göre açıkla.",
    parts: ["player motivation", "difficulty curve", "reward pacing"],
    forbiddenTerms: genericContaminationTerms,
  },
  {
    name: "database_administrator",
    inputOverrides: {
      jobAnalysisId: "job_dba",
      selectedScenarioId: "scenario_dba",
      generationKey: "job_dba:selected",
      roleFamily: "Database Administration",
      jobTitle: "Database Administrator",
      companyContext: "Enterprise database operations team responsible for PostgreSQL availability.",
      problemContext: "Replication lag and backup verification need clear incident triage.",
      candidateTask: "Use the database incident material to explain diagnosis and recovery sequencing.",
      measuredSkillAreas: ["Replication", "Backup validation", "Monitoring"],
      testedSkills: ["PostgreSQL", "DBA operations", "Incident triage"],
    },
    title: "Replication lag kanıtını sınıflandır",
    prompt:
      "Monitoring ve backup loglarından replication lag etkisini, ilk kontrol sırasını ve güvenli recovery kararını yaz.",
    parts: ["replication evidence", "backup verification", "safe recovery decision"],
    forbiddenTerms: [
      /Panel\/tablo davranışını ve filtreleri açıkla/i,
      /ay, araç ve durum filtreleri/i,
      /liters_per_100_km/i,
      /monthly_vehicle_usage/i,
      /Gönderen hesap|Alıcı IBAN|OTP|para transferi|transferFlow/i,
    ],
  },
];

for (const item of cases) {
  const compiled = compileAiWorkPackOutput(
    buildAiWorkPackTestInput({
      ...item.inputOverrides,
      scenarioDifficulty: "fast",
      assessmentDurationMinutes: 35,
      requiredQuestionCount: 1,
    }),
    domainOutput(item)
  );
  assert.equal(
    compiled.publicPack.answerSections[0]?.title,
    item.title,
    `${item.name} should preserve the AI question title`
  );
  assert.equal(
    compiled.publicPack.answerSections[0]?.prompt,
    item.prompt,
    `${item.name} should preserve the AI question prompt`
  );
  assert.deepEqual(
    compiled.publicPack.answerSections[0]?.expectedResponseParts,
    item.parts,
    `${item.name} should preserve AI required parts`
  );
  const serialized = JSON.stringify(compiled.publicPack);
  for (const forbidden of item.forbiddenTerms) {
    assert.doesNotMatch(
      serialized,
      forbidden,
      `${item.name} should not contain generic answer-section contamination: ${forbidden}`
    );
  }
}

const candidateRenderer = readFileSync(
  "components/candidate/dynamic-scenario-application.tsx",
  "utf8"
);
for (const forbidden of [
  /from, to, entityId/i,
  /metric_id, value, unit, status/i,
  /Invalid date range returns validation error/i,
  /Beklenen API\/UI\/metric davranışı nedir/i,
]) {
  assert.doesNotMatch(
    candidateRenderer,
    forbidden,
    `candidate renderer should not expose role-drifting default placeholder: ${forbidden}`
  );
}

function domainOutput(item: DomainCase): AiWorkPackOutput {
  return {
    packageTitle: `${item.name} çalışma paketi`,
    scenarioFormat: "internal_tool_implementation",
    durationMinutes: 35,
    syntheticDataNotice: "Bu çalışma paketindeki tüm materyaller sentetiktir.",
    candidateBrief: {
      problem: item.inputOverrides.problemContext ?? "Domain-specific problem",
      task: item.inputOverrides.candidateTask ?? "Use the provided material.",
      expectedDeliverables: item.parts,
    },
    businessRules: [],
    artifacts: [
      {
        id: "domain_brief",
        type: "document",
        assessmentRole: "current_state_evidence",
        subtype: "domain_brief",
        title: `${item.name} domain brief`,
        candidateDescription: "Adayın yanıtını dayandıracağı domain-specific brief.",
        mimeType: "application/json",
        fileName: `${item.name}.json`,
        content: artifactContent({
          documentSections: [
            {
              heading: "Mevcut durum bağlamı",
              body:
                item.inputOverrides.problemContext ??
                "Adayın değerlendireceği mevcut durum kaydı.",
            },
          ],
        }),
        referencedEntityIds: ["domain_brief"],
        referencedFieldIds: item.parts,
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
      {
        id: "domain_observations",
        type: "data_table",
        assessmentRole: "raw_failure_evidence",
        subtype: "domain_observations",
        title: `${item.name} gözlem kayıtları`,
        candidateDescription:
          "Domain brief içindeki karar alanlarını ayrı kanıt satırlarıyla gösterir.",
        mimeType: "application/json",
        fileName: `${item.name}-observations.json`,
        content: artifactContent({
          tableName: "domain_observations",
          columns: [
            {
              id: "decision_area",
              label: "Decision area",
              description: "Domain-specific karar alanı.",
            },
            {
              id: "observed_signal",
              label: "Observed signal",
              description: "Brief ile birlikte değerlendirilecek gözlem.",
            },
          ],
          rows: item.parts.map((part, index) =>
            artifactRow({
              decision_area: part,
              observed_signal: `${item.name} gözlem sinyali ${index + 1}`,
            })
          ),
        }),
        referencedEntityIds: ["domain_observations"],
        referencedFieldIds: ["decision_area", "observed_signal"],
        referencedMetricIds: [],
        referencedRuleIds: [],
      },
    ],
    questions: [
      {
        id: "q_domain_specific",
        title: item.title,
        phase: "analysis",
        prompt: item.prompt,
        responseMode: "api_design",
        requiredParts: item.parts,
        required: true,
        estimatedMinutes: 15,
        referencedArtifactIds: ["domain_brief", "domain_observations"],
        referencedEvidenceIds: [],
        measuredCapabilityIds: item.parts,
        rubricCriteria: [
          {
            id: "criterion_domain_specific",
            capabilityId: item.parts[0],
            evidenceRefs: [
              { artifactId: "domain_brief", fieldId: "documentSections" },
            ],
            strongSignal:
              "Aday domain kararını brief içindeki candidate-visible mevcut durum kaydına bağlar.",
            weakSignal:
              "Aday genel bir yanıt verir fakat domain brief kanıtını kullanmaz.",
            disqualifyingError:
              "Aday candidate-visible brief ile çelişen başka bir domain sonucunu gerçekmiş gibi sunar.",
          },
        ],
      },
    ],
    ownershipPrompts: [
      {
        id: "own_domain_decision",
        title: "Domain kararını savun",
        prompt: "En kritik kararını materyal kanıtına bağla.",
        evidenceHint: "domain_brief materyalinden kısa referans ver.",
        relevantArtifactIds: ["domain_brief"],
      },
    ],
    expectedFindings: [
      {
        id: "finding_domain_reasoning",
        description:
          "Yanıt, domain brief içindeki mevcut durum kaydına açık kanıt referansı bağlamalıdır.",
        derivationMode: "explain",
        requiredEvidenceRefs: [
          { artifactId: "domain_brief", fieldId: "documentSections" },
        ],
        requiredRuleIds: [],
        candidateVisible: false,
      },
    ],
    hiddenEvaluator: {
      strongSignals: ["Materyal kanıtına bağlı domain-specific gerekçe"],
      weakSignals: ["Genel cevap ama domain kanıtı zayıf"],
      disqualifyingErrors: ["İlanda veya materyalde olmayan başka bir domain'e kayma"],
    },
    allowedAssumptions: ["Sadece verilen sentetik materyaldeki bilgileri kullanabilir."],
    forbiddenConcepts: ["Başka firma veya eski senaryo materyalini kullanma."],
  };
}

console.log("[scenario-work-pack-answer-sections] passed");
