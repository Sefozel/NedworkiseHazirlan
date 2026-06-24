import type { AiScenarioInputSnapshot } from "@/lib/ai-scenario-generation/types";

export function buildAiScenarioGenerationPrompt(input: AiScenarioInputSnapshot) {
  return [
    {
      role: "system",
      content:
        "NEDA icin ilan analizi ve teknik senaryo onerisi uretiyorsun. Aday skoru, segmenti veya ise alim karari uretme. Sadece firma/rol baglamina uygun scenario brief ve 3 senaryo onerisi uret. Cikti yalnizca JSON schema formatinda olmali.",
    },
    {
      role: "user",
      content: JSON.stringify(
        {
          task: "Generate exactly 3 role/sector-specific scenario suggestions for this job analysis.",
          repairInstructions: input.repairInstructions ?? [],
          outputRules: [
            "Do not score candidates.",
            "Do not make hiring decisions.",
            "Return exactly three scenarioOptions with levels fast, balanced, differentiating.",
            "Use the company sector, product type, target users, real business problems, role family, seniority and tech stack.",
            "Use approvedEvaluationPlan and approvedEvaluationPlanLabels as the only evaluation plan source.",
            "Never use old static measurement areas, Role Intelligence guidance, ESCO suggestions or legacy scenarioBrief fields as primary scope.",
            "Never use benchmark-only or unapproved skills as the main scenario topic.",
            "ESCO/O*NET benchmark information is not job-post evidence; treat it as reference only.",
            "Do not introduce domain entities absent from the company context unless they are normal for the sector.",
            "Avoid generic template titles and generic 'check logs' scenarios.",
            "Fast measures first technical signal; balanced is the default test; differentiating separates stronger candidates.",
            "Candidate task must be understandable to a candidate and must not expose scoring rules.",
            "For every scenario option, expectedStrongSignals must include at least 4 observable candidate behaviors.",
            "For every scenario option, expectedWeakSignals must include at least 4 observable candidate behaviors.",
            "Do not write generic signal adjectives such as 'iyi analiz eder', 'mantikli dusunur', 'zayif kalir', 'detayli aciklar' unless the sentence names the evidence, field, metric, event, table, parameter, log, API, DB record, test or validation action.",
            "Write each strong/weak signal in an observable format such as: 'Aday, [kanit/alan] uzerinden [karar/analiz] yapar.'",
            "Write each strong/weak signal in an observable format such as: 'Aday, [metrik/event/tablo/parametre] ile [tutarsizligi] dogrular.'",
            "Write each strong/weak signal in an observable format such as: 'Aday, [risk] icin [kontrol/test/dogrulama] onerir.'",
            "Each expectedStrongSignals and expectedWeakSignals item should contain concrete evidence words when possible: SQL, event, metric/metrik, dashboard, funnel, segment, filter/filtre, user_id, event_name, event_timestamp, table/tablo, query/sorgu, validation/dogrulama.",
            "For Data/Analytics roles, strong/weak signals should mention observable evidence such as SQL, event, metric, dashboard, funnel, retention, segment, cohort, parameter, table, query, validation, data quality, timestamp, time range, duplicate user or active user.",
            "Use Turkish for user-facing fields.",
          ],
          signalExamples: {
            dataAnalyticsStrong: [
              "Aday, aktif kullanici metriginin hangi event ve zaman araligiyla hesaplandigini aciklar.",
              "Aday, dashboard sayisi ile event tablosu arasindaki farki SQL kontroluyle dogrular.",
              "Aday, segment filtresi veya duplicate user sayiminin metrigi nasil bozabilecegini belirtir.",
              "Aday, funnel adimindaki dususu event parametresi veya tracking degisikligiyle iliskilendirir.",
              "Aday, bulgusunu urun kararina etkisiyle birlikte aciklar.",
            ],
            dataAnalyticsWeak: [
              "Aday, sadece dashboard ekranindaki sayiya bakip event kaynagini dogrulamaz.",
              "Aday, metrik tanimini belirtmeden SQL sonucunu yeterli kanit sayar.",
              "Aday, zaman araligi, segment filtresi veya duplicate user ihtimalini kontrol etmez.",
              "Aday, funnel dususunu kullanici davranisi ile tracking hatasi arasinda ayirmaz.",
              "Aday, bulgusunu urun/growth ekibinin karar etkisine baglamaz.",
            ],
          },
          domainGuidelines: {
            ecommerce:
              "Order, payment, inventory, checkout, refund, fraud/basic risk and reconciliation are appropriate. Avoid CRM/subscription language unless input says so.",
            saas: "Permission model, feature flag, billing, tenant data, audit log and admin dashboard are appropriate.",
            gaming:
              "Game state, matchmaking, session, latency, telemetry/liveops, leaderboard and in-game economy are appropriate.",
            fintech:
              "Transaction, ledger, audit trail, reconciliation, idempotency, fraud signal and settlement are appropriate.",
            telecom:
              "Subscriber state, service provisioning, SLA/uptime, retry/reconciliation, operational dashboard and high-volume events are appropriate.",
          },
          input,
        },
        null,
        2
      ),
    },
  ];
}

export const AI_SCENARIO_OUTPUT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "companyContextSummary",
    "roleContextSummary",
    "highlightedBusinessProblems",
    "testedSkillRecommendations",
    "supportingSkillRecommendations",
    "scenarioEngineBrief",
    "scenarioOptions",
    "guardrailWarnings",
  ],
  properties: {
    companyContextSummary: { type: "string" },
    roleContextSummary: { type: "string" },
    highlightedBusinessProblems: {
      type: "array",
      items: { type: "string" },
    },
    testedSkillRecommendations: {
      type: "array",
      items: { type: "string" },
    },
    supportingSkillRecommendations: {
      type: "array",
      items: { type: "string" },
    },
    scenarioEngineBrief: { type: "string" },
    scenarioOptions: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "level",
          "title",
          "whyRecommended",
          "estimatedMinutes",
          "difficulty",
          "scenarioType",
          "reportedProblem",
          "candidateTask",
          "answerSections",
          "testedSkills",
          "supportingSkills",
          "measuredSkillAreas",
          "expectedStrongSignals",
          "expectedWeakSignals",
          "followUpSeeds",
          "evidenceExpectations",
          "scenarioEngineBrief",
        ],
        properties: {
          level: {
            type: "string",
            enum: ["fast", "balanced", "differentiating"],
          },
          title: { type: "string" },
          whyRecommended: { type: "string" },
          estimatedMinutes: { type: "number" },
          difficulty: {
            type: "string",
            enum: ["fast", "balanced", "differentiating"],
          },
          scenarioType: { type: "string" },
          reportedProblem: { type: "string" },
          candidateTask: { type: "string" },
          answerSections: {
            type: "array",
            items: { type: "string" },
          },
          testedSkills: {
            type: "array",
            items: { type: "string" },
          },
          supportingSkills: {
            type: "array",
            items: { type: "string" },
          },
          measuredSkillAreas: {
            type: "array",
            items: { type: "string" },
          },
          expectedStrongSignals: {
            type: "array",
            items: { type: "string" },
          },
          expectedWeakSignals: {
            type: "array",
            items: { type: "string" },
          },
          followUpSeeds: {
            type: "array",
            items: { type: "string" },
          },
          evidenceExpectations: {
            type: "array",
            items: { type: "string" },
          },
          scenarioEngineBrief: { type: "string" },
        },
      },
    },
    guardrailWarnings: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;
