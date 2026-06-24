import { createHash } from "crypto";
import { z } from "zod";

export const SCENARIO_DATA_PACK_VERSION = "scenario-data-pack-v1" as const;
export const SCENARIO_DATA_PACK_EVALUATION_VERSION =
  "scenario-data-pack-evaluation-v1" as const;
export const SCENARIO_DATA_PACK_BLUEPRINT_VERSION =
  "scenario-data-pack-blueprint-v1" as const;

const primitiveSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

const columnSchema = z.object({
  name: z.string().trim().min(1),
  type: z.enum(["string", "integer", "number", "boolean", "datetime", "json"]),
  nullable: z.boolean(),
  description: z.string().trim().min(1),
});

const relevantColumnsSchema = z.object({
  table: z.string().trim().min(1),
  columns: z.array(z.string().trim().min(1)).min(1),
});

export const scenarioDataPackSchema = z.object({
  version: z.literal(SCENARIO_DATA_PACK_VERSION),
  kind: z.literal("relational_dataset"),
  datasetId: z.string().trim().min(1),
  datasetHash: z.string().trim().min(16),
  seed: z.string().trim().min(1),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  syntheticDataNotice: z.string().trim().min(1),
  candidateBrief: z.object({
    problem: z.string().trim().min(1),
    task: z.string().trim().min(1),
    expectedDeliverables: z.array(z.string().trim().min(1)).min(1),
  }),
  tables: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        description: z.string().trim().min(1),
        columns: z.array(columnSchema).min(1),
        primaryKey: z.array(z.string().trim().min(1)).optional(),
        foreignKeys: z
          .array(
            z.object({
              columns: z.array(z.string().trim().min(1)).min(1),
              referencesTable: z.string().trim().min(1),
              referencesColumns: z.array(z.string().trim().min(1)).min(1),
            })
          )
          .optional(),
        rows: z.array(z.record(z.string(), primitiveSchema)),
      })
    )
    .min(2)
    .max(4),
  relationships: z.array(
    z.object({
      fromTable: z.string().trim().min(1),
      fromColumns: z.array(z.string().trim().min(1)).min(1),
      toTable: z.string().trim().min(1),
      toColumns: z.array(z.string().trim().min(1)).min(1),
      description: z.string().trim().min(1),
    })
  ),
  funnelDefinition: z
    .object({
      name: z.string().trim().min(1),
      orderedSteps: z.array(z.string().trim().min(1)).min(2),
      actorKey: z.string().trim().min(1),
      eventColumn: z.string().trim().min(1),
      timestampColumn: z.string().trim().min(1),
    })
    .optional(),
  metricDefinitions: z.array(
    z.object({
      id: z.string().trim().min(1),
      label: z.string().trim().min(1),
      formulaDescription: z.string().trim().min(1),
      grain: z.string().trim().min(1),
    })
  ),
  timeWindow: z.object({
    description: z.string().trim().min(1),
    start: z.string().trim().optional(),
    end: z.string().trim().optional(),
    comparisonWindow: z.string().trim().optional(),
  }),
  availableSegments: z.array(
    z.object({
      field: z.string().trim().min(1),
      values: z.array(z.string().trim().min(1)).min(1),
      description: z.string().trim().min(1),
    })
  ),
  assumptions: z.array(z.string().trim().min(1)),
  candidateVisibleDataNotes: z.array(z.string().trim().min(1)),
  answerSections: z.array(
    z.object({
      id: z.string().trim().min(1),
      title: z.string().trim().min(1),
      phase: z.enum(["diagnosis", "analysis", "validation", "recommendation"]),
      prompt: z.string().trim().min(1),
      relevantTables: z.array(z.string().trim().min(1)).min(1),
      relevantColumns: z.array(relevantColumnsSchema).min(1),
      expectedResponseParts: z
        .array(
          z.enum(["sql", "finding", "reasoning", "risk", "recommendation"])
        )
        .min(1),
      sqlRequired: z.boolean(),
    })
  ),
  ownershipPrompts: z.array(
    z.object({
      id: z.string().trim().min(1),
      title: z.string().trim().min(1),
      prompt: z.string().trim().min(1),
      evidenceHint: z.string().trim().min(1),
      relevantTables: z.array(z.string().trim().min(1)).min(1),
      relevantColumns: z.array(relevantColumnsSchema).min(1),
    })
  ),
});

export const scenarioDataPackEvaluationSchema = z.object({
  version: z.literal(SCENARIO_DATA_PACK_EVALUATION_VERSION),
  expectedFindings: z.array(
    z.object({
      id: z.string().trim().min(1),
      description: z.string().trim().min(1),
      supportingEvidence: z.array(
        z.object({
          table: z.string().trim().min(1),
          columns: z.array(z.string().trim().min(1)).min(1),
          condition: z.string().trim().min(1),
        })
      ),
    })
  ),
  acceptableAlternativeFindings: z.array(z.string().trim().min(1)),
  keyQueryBehaviors: z.array(z.string().trim().min(1)),
  hiddenDataQualityIssues: z.array(
    z.object({
      id: z.string().trim().min(1),
      description: z.string().trim().min(1),
      evidenceLocation: z.string().trim().min(1),
    })
  ),
  expectedRiskChecks: z.array(z.string().trim().min(1)),
  scoringGuidance: z.object({
    strongSignals: z.array(z.string().trim().min(1)),
    weakSignals: z.array(z.string().trim().min(1)),
    disqualifyingClaims: z.array(z.string().trim().min(1)).optional(),
  }),
});

export type ScenarioDataPackV1 = z.infer<typeof scenarioDataPackSchema>;
export type ScenarioDataPackEvaluationV1 = z.infer<
  typeof scenarioDataPackEvaluationSchema
>;

export type ScenarioDataPackBlueprintV1 = {
  version: typeof SCENARIO_DATA_PACK_BLUEPRINT_VERSION;
  title: string;
  problem: string;
  task: string;
  domainHint: string;
  timeWindowDays: number;
  funnelSteps: string[];
  segmentFields: string[];
  anomalyPlan: {
    affectedStep: string;
    affectedSegment: string;
    affectedPlatform: string;
    affectedAppVersion: string;
  };
};

export type ScenarioDataPackBuildInput = {
  jobAnalysisId: string;
  selectedScenarioId: string;
  generationKey: string;
  roleFamily: string;
  scenarioType: string;
  jobTitle: string;
  problemContext: string;
  candidateTask: string;
  measuredSkillAreas: string[];
  testedSkills: string[];
  supportingSkills: string[];
  approvedEvaluationPlanHash?: string | null;
  approvedJobContextHash?: string | null;
};

export type ScenarioDataPackBuildResult = {
  blueprint: ScenarioDataPackBlueprintV1;
  publicPack: ScenarioDataPackV1;
  evaluatorPack: ScenarioDataPackEvaluationV1;
  validation: ScenarioDataPackValidationResult;
};

export type ScenarioDataPackValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

export function requiresScenarioDataPack(input: {
  roleFamily?: string | null;
  scenarioType?: string | null;
  measuredSkillAreas?: string[];
  testedSkills?: string[];
  supportingSkills?: string[];
}) {
  const text = [
    input.roleFamily,
    input.scenarioType,
    ...(input.measuredSkillAreas ?? []),
    ...(input.testedSkills ?? []),
    ...(input.supportingSkills ?? []),
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  return /data\/analytics|bi\b|product analytics|veri|metrik|metric|sql|data analysis|analytics/.test(
    text
  );
}

export function buildScenarioDataPack(
  input: ScenarioDataPackBuildInput
): ScenarioDataPackBuildResult {
  const blueprint = buildScenarioDataPackBlueprint(input);
  const seed = sha256(
    [
      input.generationKey,
      input.selectedScenarioId,
      SCENARIO_DATA_PACK_VERSION,
      sha256(stableStringify(blueprint)),
    ].join("|")
  );
  const compiled = compileBlueprintToDataPack(blueprint, seed, input);
  const validation = validateScenarioDataPack(
    compiled.publicPack,
    compiled.evaluatorPack
  );
  return { blueprint, ...compiled, validation };
}

export function buildScenarioDataPackBlueprint(
  input: ScenarioDataPackBuildInput
): ScenarioDataPackBlueprintV1 {
  const problem =
    cleanText(input.problemContext) ||
    "Ürün metriğinde beklenmeyen bir düşüş bildirildi.";
  const task =
    cleanText(input.candidateTask) ||
    "Veri tablolarını SQL veya pseudo-SQL ile inceleyerek düşüşün kaynağını, segment etkisini ve veri kalitesi riskini açıklayın.";
  const domainHint = [
    input.jobTitle,
    input.scenarioType,
    ...input.testedSkills,
    ...input.supportingSkills,
  ].join(" ");
  return {
    version: SCENARIO_DATA_PACK_BLUEPRINT_VERSION,
    title: "Funnel ve segment analizi veri paketi",
    problem,
    task,
    domainHint,
    timeWindowDays: 15,
    funnelSteps: [
      "store_opened",
      "item_selected",
      "payment_initiated",
      "purchase_completed",
    ],
    segmentFields: ["user_segment", "platform", "app_version"],
    anomalyPlan: {
      affectedStep: "payment_initiated",
      affectedSegment: "new",
      affectedPlatform: "ios",
      affectedAppVersion: "2.4.0",
    },
  };
}

function compileBlueprintToDataPack(
  blueprint: ScenarioDataPackBlueprintV1,
  seed: string,
  input: ScenarioDataPackBuildInput
): {
  publicPack: ScenarioDataPackV1;
  evaluatorPack: ScenarioDataPackEvaluationV1;
} {
  const random = mulberry32(seedToNumber(seed));
  const baseDate = Date.UTC(2026, 5, 23, 12, 0, 0);
  const users = Array.from({ length: 28 }, (_, index) => {
    const userNumber = index + 1;
    const platform = index % 3 === 0 ? "ios" : index % 3 === 1 ? "android" : "web";
    const appVersion = index % 4 === 0 ? "2.4.0" : "2.3.8";
    const userSegment =
      index % 3 === 0 ? "new" : index % 3 === 1 ? "active" : "returning";
    const country = index % 5 === 0 ? "DE" : index % 2 === 0 ? "TR" : "US";
    return {
      user_id: `user_${String(userNumber).padStart(3, "0")}`,
      signup_date: isoDate(baseDate - (10 + index) * dayMs()),
      user_segment: userSegment,
      country,
      platform,
      app_version: appVersion,
    };
  });

  const events: Array<Record<string, string | number | boolean | null>> = [];
  const purchases: Array<Record<string, string | number | boolean | null>> = [];
  let eventCounter = 1;
  let purchaseCounter = 1;
  for (const [index, user] of users.entries()) {
    const dayOffset = index % blueprint.timeWindowDays;
    const sessionId = `session_${String(index + 1).padStart(3, "0")}`;
    const eventTime = baseDate - dayOffset * dayMs() + Math.floor(random() * 6) * hourMs();
    const isAffected =
      user.user_segment === blueprint.anomalyPlan.affectedSegment &&
      user.platform === blueprint.anomalyPlan.affectedPlatform &&
      user.app_version === blueprint.anomalyPlan.affectedAppVersion;
    const completedSteps = isAffected
      ? ["store_opened", "item_selected"]
      : index % 7 === 0
        ? ["store_opened", "item_selected", "payment_initiated"]
        : blueprint.funnelSteps;
    for (const [stepIndex, step] of completedSteps.entries()) {
      events.push({
        event_id: `event_${String(eventCounter++).padStart(4, "0")}`,
        user_id: user.user_id,
        session_id: sessionId,
        event_name: step,
        event_timestamp: isoDateTime(eventTime + stepIndex * 4 * 60 * 1000),
        platform: user.platform,
        app_version: user.app_version,
        event_params: JSON.stringify({
          screen: step === "store_opened" ? "store" : "checkout",
          item_category: index % 2 === 0 ? "coins" : "bundle",
        }),
      });
    }
    if (completedSteps.includes("payment_initiated")) {
      const success = completedSteps.includes("purchase_completed") && index % 9 !== 0;
      purchases.push({
        transaction_id: `purchase_${String(purchaseCounter++).padStart(4, "0")}`,
        user_id: user.user_id,
        payment_status: success ? "success" : "failed",
        provider_code: index % 4 === 0 ? "provider_b" : "provider_a",
        amount: success ? 4.99 + (index % 4) : 0,
        currency: "USD",
        purchase_timestamp: isoDateTime(eventTime + 20 * 60 * 1000),
      });
    }
  }

  const packWithoutHash: Omit<ScenarioDataPackV1, "datasetHash"> = {
    version: SCENARIO_DATA_PACK_VERSION,
    kind: "relational_dataset",
    datasetId: `scenario_dataset_${sha256(seed).slice(0, 12)}`,
    seed,
    title: blueprint.title,
    description:
      "Bu sentetik veri paketi, funnel düşüşünü tablo şemaları ve örnek kayıtlar üzerinden analiz etmeniz için hazırlanmıştır.",
    syntheticDataNotice:
      "Bu değerlendirmedeki veriler sentetiktir ve yalnızca aday değerlendirmesi için oluşturulmuştur.",
    candidateBrief: {
      problem: blueprint.problem,
      task:
        "Event ve ödeme verilerini SQL veya pseudo-SQL ile inceleyerek funnel düşüşünün hangi adım ve segmentlerde yoğunlaştığını, veri kalitesi/tracking ihtimalini ve ürün aksiyonunu açıklayın.",
      expectedDeliverables: [
        "SQL veya pseudo-SQL",
        "Funnel ve segment bulgusu",
        "Veri kalitesi / tracking kontrolü",
        "Kısa ürün önerisi ve risk notu",
      ],
    },
    tables: [
      {
        name: "users",
        description: "Adayın segment ve platform kırılımı için kullanacağı kullanıcı tablosu.",
        columns: [
          column("user_id", "string", false, "Sentetik kullanıcı anahtarı"),
          column("signup_date", "datetime", false, "Kullanıcının kayıt tarihi"),
          column("user_segment", "string", false, "new, active veya returning segmenti"),
          column("country", "string", false, "Sentetik ülke kodu"),
          column("platform", "string", false, "ios, android veya web"),
          column("app_version", "string", false, "Uygulama sürümü"),
        ],
        primaryKey: ["user_id"],
        rows: users,
      },
      {
        name: "events",
        description: "Satın alma funnel adımlarının event kayıtları.",
        columns: [
          column("event_id", "string", false, "Sentetik event anahtarı"),
          column("user_id", "string", false, "users.user_id ile ilişki"),
          column("session_id", "string", false, "Sentetik oturum anahtarı"),
          column("event_name", "string", false, "Funnel event adı"),
          column("event_timestamp", "datetime", false, "Event zamanı"),
          column("platform", "string", false, "Event platformu"),
          column("app_version", "string", false, "Event sırasında uygulama sürümü"),
          column("event_params", "json", true, "Ekran ve kategori gibi sentetik parametreler"),
        ],
        primaryKey: ["event_id"],
        foreignKeys: [
          {
            columns: ["user_id"],
            referencesTable: "users",
            referencesColumns: ["user_id"],
          },
        ],
        rows: events,
      },
      {
        name: "purchases",
        description: "Ödeme denemesi ve ödeme sağlayıcı sonucu kayıtları.",
        columns: [
          column("transaction_id", "string", false, "Sentetik satın alma anahtarı"),
          column("user_id", "string", false, "users.user_id ile ilişki"),
          column("payment_status", "string", false, "success veya failed"),
          column("provider_code", "string", false, "Sentetik ödeme sağlayıcı kodu"),
          column("amount", "number", false, "Satın alma tutarı"),
          column("currency", "string", false, "Para birimi"),
          column("purchase_timestamp", "datetime", false, "Satın alma zamanı"),
        ],
        primaryKey: ["transaction_id"],
        foreignKeys: [
          {
            columns: ["user_id"],
            referencesTable: "users",
            referencesColumns: ["user_id"],
          },
        ],
        rows: purchases,
      },
    ],
    relationships: [
      relationship("users", ["user_id"], "events", ["user_id"]),
      relationship("users", ["user_id"], "purchases", ["user_id"]),
    ],
    funnelDefinition: {
      name: "purchase_funnel",
      orderedSteps: blueprint.funnelSteps,
      actorKey: "user_id",
      eventColumn: "event_name",
      timestampColumn: "event_timestamp",
    },
    metricDefinitions: [
      {
        id: "step_conversion_rate",
        label: "Funnel adım dönüşüm oranı",
        formulaDescription:
          "Bir adıma ulaşan benzersiz kullanıcı sayısının önceki adıma ulaşan benzersiz kullanıcı sayısına oranı.",
        grain: "event_name, platform, app_version, user_segment",
      },
      {
        id: "purchase_success_rate",
        label: "Ödeme başarı oranı",
        formulaDescription:
          "payment_status = success olan purchase kayıtlarının tüm purchase kayıtlarına oranı.",
        grain: "provider_code, platform, app_version",
      },
    ],
    timeWindow: {
      description: "Son 15 gün",
      start: isoDate(baseDate - 14 * dayMs()),
      end: isoDate(baseDate),
      comparisonWindow: "Önceki 7 gün ile son 7 gün karşılaştırılabilir.",
    },
    availableSegments: [
      {
        field: "users.user_segment",
        values: ["new", "active", "returning"],
        description: "Kullanıcı yaşam döngüsü segmenti",
      },
      {
        field: "users.platform",
        values: ["ios", "android", "web"],
        description: "Kullanıcının platformu",
      },
      {
        field: "users.app_version",
        values: ["2.3.8", "2.4.0"],
        description: "Uygulama sürümü",
      },
    ],
    assumptions: [
      "Her event satırı tek bir kullanıcı ve oturuma bağlıdır.",
      "Funnel kullanıcı bazında event_name sırasına göre analiz edilir.",
      "Veri sentetiktir; gerçek kullanıcı, ödeme veya müşteri bilgisi içermez.",
    ],
    candidateVisibleDataNotes: [
      "CSV dosyalarını indirip tercih ettiğiniz analiz aracında inceleyebilirsiniz.",
      "SQL sorgunuzu veya pseudo-SQL yaklaşımınızı ve bulgularınızı paylaşın.",
    ],
    answerSections: [
      {
        id: "diagnose_funnel_drop",
        title: "Funnel düşüşünü SQL ile teşhis et",
        phase: "diagnosis",
        prompt:
          "Funnel’ın hangi adımında düşüş olduğunu events tablosu üzerinden SQL veya pseudo-SQL ile inceleyin; kullandığınız sorguyu ve ilk bulgunuzu paylaşın.",
        relevantTables: ["events"],
        relevantColumns: [
          {
            table: "events",
            columns: ["user_id", "event_name", "event_timestamp", "platform", "app_version"],
          },
        ],
        expectedResponseParts: ["sql", "finding", "reasoning"],
        sqlRequired: true,
      },
      {
        id: "segment_analysis",
        title: "Segment kırılımını analiz et",
        phase: "analysis",
        prompt:
          "Düşüşün hangi segment, platform veya app_version kırılımlarında yoğunlaştığını users ve events tablolarıyla inceleyin; ana bulgunuzu açıklayın.",
        relevantTables: ["users", "events"],
        relevantColumns: [
          {
            table: "users",
            columns: ["user_id", "user_segment", "platform", "app_version"],
          },
          {
            table: "events",
            columns: ["user_id", "event_name", "event_timestamp", "platform", "app_version"],
          },
        ],
        expectedResponseParts: ["sql", "finding", "reasoning"],
        sqlRequired: true,
      },
      {
        id: "validate_and_recommend",
        title: "Tracking riskini ve ürün aksiyonunu değerlendir",
        phase: "validation",
        prompt:
          "Bulgunun gerçek kullanıcı davranışı mı yoksa tracking/veri kalitesi problemi mi olduğunu doğrulamak için hangi kontrolleri yaparsınız? Ürün ekibine önerinizi ve risklerinizi açıklayın.",
        relevantTables: ["events", "purchases"],
        relevantColumns: [
          {
            table: "events",
            columns: ["event_name", "event_timestamp", "event_params", "app_version"],
          },
          {
            table: "purchases",
            columns: ["payment_status", "provider_code", "purchase_timestamp"],
          },
        ],
        expectedResponseParts: ["finding", "risk", "recommendation"],
        sqlRequired: false,
      },
    ],
    ownershipPrompts: [
      {
        id: "evidence_used",
        title: "Kanıtı sahiplen",
        prompt:
          "Funnel düşüşünü hangi tablo, kolon ve karşılaştırma üzerinden doğruladınız? Kararınızı değiştiren en güçlü kanıt neydi?",
        evidenceHint: "events.event_name, events.user_id ve users.user_segment karşılaştırmasını referans alabilirsiniz.",
        relevantTables: ["users", "events"],
        relevantColumns: [
          { table: "users", columns: ["user_id", "user_segment", "app_version"] },
          { table: "events", columns: ["user_id", "event_name", "event_timestamp"] },
        ],
      },
      {
        id: "alternative_hypotheses",
        title: "Alternatif açıklamaları ele",
        prompt:
          "Gerçek kullanıcı davranışı dışında hangi alternatif açıklamaları değerlendirdiniz? Tracking, app_version, duplicate kayıt veya payment_status ihtimallerinden hangilerini nasıl elerdiniz?",
        evidenceHint: "events.app_version, events.event_params ve purchases.payment_status alanları doğrulama için kullanılabilir.",
        relevantTables: ["events", "purchases"],
        relevantColumns: [
          { table: "events", columns: ["event_id", "event_name", "event_params", "app_version"] },
          { table: "purchases", columns: ["payment_status", "provider_code"] },
        ],
      },
      {
        id: "risk_validation",
        title: "Risk ve validation planı",
        prompt:
          "Önerdiğiniz çözüm hangi durumda yanlış sonuca götürebilir? Yayına almadan önce hangi ek validation veya monitoring kontrolünü eklersiniz?",
        evidenceHint: "Funnel tanımı, event timestamp ve payment status tutarlılığını kullanabilirsiniz.",
        relevantTables: ["events", "purchases"],
        relevantColumns: [
          { table: "events", columns: ["event_timestamp", "event_name"] },
          { table: "purchases", columns: ["purchase_timestamp", "payment_status"] },
        ],
      },
    ],
  };

  const datasetHash = sha256(stableStringify(packWithoutHash));
  const publicPack: ScenarioDataPackV1 = {
    ...packWithoutHash,
    datasetHash,
  };
  const evaluatorPack: ScenarioDataPackEvaluationV1 = {
    version: SCENARIO_DATA_PACK_EVALUATION_VERSION,
    expectedFindings: [
      {
        id: "payment_step_drop_ios_240_new",
        description:
          "new segmentindeki ios 2.4.0 kullanıcılarında item_selected sonrası payment_initiated adımına geçiş zayıflar.",
        supportingEvidence: [
          {
            table: "events",
            columns: ["event_name", "platform", "app_version", "user_id"],
            condition:
              "ios / 2.4.0 / new kullanıcılarında payment_initiated event sayısı item_selected kullanıcı sayısına göre düşük.",
          },
        ],
      },
      {
        id: "provider_status_alternative",
        description:
          "purchases tablosu ödeme sağlayıcı kaynaklı açıklamayı kontrol etmek için kullanılabilir; başarısız ödeme kayıtları tek açıklama olmayabilir.",
        supportingEvidence: [
          {
            table: "purchases",
            columns: ["payment_status", "provider_code", "purchase_timestamp"],
            condition:
              "failed payment kayıtları incelenmeli fakat funnel düşüşü purchase öncesindeki event adımında başlıyor olabilir.",
          },
        ],
      },
    ],
    acceptableAlternativeFindings: [
      "Sorunun app_version veya platform kırılımında yoğunlaştığını göstermek.",
      "Tracking/event eksikliği ile gerçek kullanıcı davranışını ayırmak için event ve purchase tablolarını karşılaştırmak.",
    ],
    keyQueryBehaviors: [
      "Funnel adımlarını user_id bazında sayar.",
      "Step conversion oranını segment/platform/app_version kırılımında karşılaştırır.",
      "events ve purchases tablolarını yalnızca doğru anahtarlar üzerinden ilişkilendirir.",
    ],
    hiddenDataQualityIssues: [
      {
        id: "missing_payment_initiated_events",
        description:
          "Belirli segment/platform/version kırılımında payment_initiated eventleri beklenenden azdır.",
        evidenceLocation: "events.event_name + users.user_segment + users.app_version",
      },
    ],
    expectedRiskChecks: [
      "Duplicate event kontrolü",
      "Event timestamp ve purchase timestamp sırası",
      "App version rollout etkisi",
      "Payment provider failure oranı",
    ],
    scoringGuidance: {
      strongSignals: [
        "Tablo/kolon referanslarını doğru kullanır.",
        "SQL veya pseudo-SQL ile funnel adımlarını karşılaştırır.",
        "Segment ve data-quality alternatiflerini ayırır.",
      ],
      weakSignals: [
        "Yalnızca genel ürün önerisi verir.",
        "Data pack’te olmayan kolon veya kaynak uydurur.",
      ],
      disqualifyingClaims: [
        "Gerçek kullanıcı/ödeme verisi kullanıldığını iddia eder.",
        "Data pack’te olmayan answer key bulgusunu kesin veri gibi sunar.",
      ],
    },
  };
  return { publicPack, evaluatorPack };
}

export function validateScenarioDataPack(
  publicPack: unknown,
  evaluatorPack?: unknown
): ScenarioDataPackValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed = scenarioDataPackSchema.safeParse(publicPack);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      warnings,
    };
  }
  const pack = parsed.data;
  const tableMap = new Map(pack.tables.map((table) => [table.name, table]));
  const rowCount = pack.tables.reduce((sum, table) => sum + table.rows.length, 0);
  if (rowCount < 30 || rowCount > 200) {
    errors.push(`Total row count must be between 30 and 200; got ${rowCount}.`);
  }
  const payloadBytes = Buffer.byteLength(JSON.stringify(pack), "utf8");
  if (payloadBytes > 250_000) {
    errors.push(`Public data pack payload is too large: ${payloadBytes} bytes.`);
  }
  if (/expectedFindings|hiddenDataQualityIssues|scoringGuidance/.test(JSON.stringify(pack))) {
    errors.push("Candidate-visible data pack contains evaluator-only keys.");
  }
  if (containsPii(JSON.stringify(pack))) {
    errors.push("Candidate-visible data pack appears to contain PII.");
  }

  for (const table of pack.tables) {
    const columns = new Set(table.columns.map((column) => column.name));
    for (const row of table.rows) {
      for (const column of table.columns) {
        if (!(column.name in row)) {
          if (!column.nullable) {
            errors.push(`${table.name}.${column.name} missing from a row.`);
          }
          continue;
        }
        if (row[column.name] === null && !column.nullable) {
          errors.push(`${table.name}.${column.name} is null but non-nullable.`);
        }
      }
    }
    for (const key of table.primaryKey ?? []) {
      if (!columns.has(key)) errors.push(`${table.name} primary key ${key} is not a column.`);
    }
    if (table.primaryKey?.length) {
      const seen = new Set<string>();
      for (const row of table.rows) {
        const key = table.primaryKey.map((column) => String(row[column])).join("|");
        if (seen.has(key)) errors.push(`${table.name} primary key is not unique: ${key}`);
        seen.add(key);
      }
    }
    for (const fk of table.foreignKeys ?? []) {
      const target = tableMap.get(fk.referencesTable);
      if (!target) {
        errors.push(`${table.name} FK references missing table ${fk.referencesTable}.`);
        continue;
      }
      const targetKeys = new Set(
        target.rows.map((row) =>
          fk.referencesColumns.map((column) => String(row[column])).join("|")
        )
      );
      for (const row of table.rows) {
        const key = fk.columns.map((column) => String(row[column])).join("|");
        if (!targetKeys.has(key)) {
          errors.push(`${table.name} FK ${fk.columns.join(",")} has missing target ${key}.`);
        }
      }
    }
  }

  const checkRefs = (
    refs: Array<{ table: string; columns: string[] }>,
    source: string
  ) => {
    for (const ref of refs) {
      const table = tableMap.get(ref.table);
      if (!table) {
        errors.push(`${source} references missing table ${ref.table}.`);
        continue;
      }
      const columns = new Set(table.columns.map((column) => column.name));
      for (const column of ref.columns) {
        if (!columns.has(column)) {
          errors.push(`${source} references missing column ${ref.table}.${column}.`);
        }
      }
    }
  };
  for (const section of pack.answerSections) {
    checkRefs(section.relevantColumns, `answerSections.${section.id}`);
  }
  for (const prompt of pack.ownershipPrompts) {
    checkRefs(prompt.relevantColumns, `ownershipPrompts.${prompt.id}`);
  }
  if (pack.funnelDefinition) {
    const eventColumnValues = new Set<string>();
    for (const table of pack.tables) {
      for (const row of table.rows) {
        const value = row[pack.funnelDefinition.eventColumn];
        if (typeof value === "string") eventColumnValues.add(value);
      }
    }
    for (const step of pack.funnelDefinition.orderedSteps) {
      if (!eventColumnValues.has(step)) {
        errors.push(`Funnel step ${step} is not present in dataset.`);
      }
    }
  }
  for (const segment of pack.availableSegments) {
    const [tableName, columnName] = segment.field.split(".");
    const table = tableMap.get(tableName);
    if (!table || !columnName) {
      errors.push(`Segment ${segment.field} does not point to a table column.`);
      continue;
    }
    const values = new Set(table.rows.map((row) => String(row[columnName])));
    for (const value of segment.values) {
      if (!values.has(value)) {
        warnings.push(`Segment value ${segment.field}=${value} is not present.`);
      }
    }
  }

  if (evaluatorPack !== undefined) {
    const evalParsed = scenarioDataPackEvaluationSchema.safeParse(evaluatorPack);
    if (!evalParsed.success) {
      errors.push(
        ...evalParsed.error.issues.map(
          (issue) => `evaluation.${issue.path.join(".")}: ${issue.message}`
        )
      );
    } else {
      for (const finding of evalParsed.data.expectedFindings) {
        for (const evidence of finding.supportingEvidence) {
          checkRefs(
            [{ table: evidence.table, columns: evidence.columns }],
            `expectedFindings.${finding.id}`
          );
        }
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function parseScenarioDataPack(value?: string | null) {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value);
    const result = scenarioDataPackSchema.safeParse(parsed);
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

export function parseScenarioDataPackEvaluation(value?: string | null) {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value);
    const result = scenarioDataPackEvaluationSchema.safeParse(parsed);
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

export function dataPackTableToCsv(table: ScenarioDataPackV1["tables"][number]) {
  const headers = table.columns.map((column) => column.name);
  const lines = [
    headers.join(","),
    ...table.rows.map((row) =>
      headers.map((header) => csvEscape(row[header])).join(",")
    ),
  ];
  return `${lines.join("\n")}\n`;
}

function column(
  name: string,
  type: ScenarioDataPackV1["tables"][number]["columns"][number]["type"],
  nullable: boolean,
  description: string
) {
  return { name, type, nullable, description };
}

function relationship(
  fromTable: string,
  fromColumns: string[],
  toTable: string,
  toColumns: string[]
) {
  return {
    fromTable,
    fromColumns,
    toTable,
    toColumns,
    description: `${fromTable}.${fromColumns.join(",")} -> ${toTable}.${toColumns.join(",")}`,
  };
}

function containsPii(value: string) {
  return (
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value) ||
    /(?:\+\d{8,}\b|\b0\d{10}\b)/.test(value) ||
    /\b(Ahmet|Mehmet|Ayşe|Fatma|John|Jane|Doe)\b/i.test(value)
  );
}

function csvEscape(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function dayMs() {
  return 24 * hourMs();
}

function hourMs() {
  return 60 * 60 * 1000;
}

function isoDate(value: number) {
  return new Date(value).toISOString().slice(0, 10);
}

function isoDateTime(value: number) {
  return new Date(value).toISOString();
}

function seedToNumber(seed: string) {
  return Number.parseInt(seed.slice(0, 8), 16) || 1;
}

function mulberry32(seed: number) {
  return function next() {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, child]) => `${JSON.stringify(key)}:${stableStringify(child)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function cleanText(value?: string | null) {
  return value?.trim() ?? "";
}
