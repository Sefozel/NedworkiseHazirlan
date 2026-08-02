import type {
  ScenarioDataPackBuildInput,
  ScenarioWorkPackV1,
} from "@/lib/scenario-work-pack";
import type { CandidateEvidenceBudgetProfile } from "@/lib/candidate-evidence-budget";
import type { CandidateEvidencePlan } from "@/lib/candidate-evidence-plan";

export const STORY_FIRST_SCENARIO_CONTRACT_VERSION =
  "story-first-scenario-contract-v1" as const;

export type StoryMaterialChannel =
  | "email"
  | "meeting"
  | "chat"
  | "ticket"
  | "brief"
  | "survey"
  | "screen_snapshot"
  | "simple_metric_snapshot"
  | "customer_feedback";

export type StoryFirstScenarioContract = {
  version: typeof STORY_FIRST_SCENARIO_CONTRACT_VERSION;
  approvedJobEvidencePack: {
    roleTitle: string;
    roleFamily: string;
    seniority: string | null;
    scenarioType: string;
    companyContext: string | null;
    problemContext: string;
    candidateTask: string;
    measuredSkills: string[];
    testedSkills: string[];
    supportingSkills: string[];
    sourceAnchors: Array<{
      source: string;
      value: string;
    }>;
  };
  story: {
    roleDayIntro: string;
    workplaceMoment: string;
    primaryActor: {
      name: string;
      role: string;
      channel: StoryMaterialChannel;
    };
    visibleTension: string;
    candidateMission: string;
    expectedOutputInstruction: string;
  };
  everydayMaterialPlan: Array<{
    channel: StoryMaterialChannel;
    title: string;
    purpose: string;
    shouldContain: string[];
    mustNotContain: string[];
  }>;
  hiddenTechnicalAssessment: {
    technicalReasoningNeeded: string[];
    commonWrongInterpretations: string[];
    strongAnswerSignals: string[];
    weakAnswerSignals: string[];
  };
  qualityBar: {
    candidateClarityRule: string;
    materialSimplicityRule: string;
    technicalDepthRule: string;
    nonGoalRules: string[];
  };
  promptDirectives: string[];
};

export function buildStoryFirstScenarioContract(
  input: ScenarioDataPackBuildInput
): StoryFirstScenarioContract {
  const roleTitle = clean(input.jobTitle) || clean(input.roleFamily) || "Teknik rol";
  const roleFamily = clean(input.roleFamily) || "Technical";
  const actor = inferPrimaryActor(input);
  const visibleTension = inferVisibleTension(input);
  const measuredSkills = unique(input.measuredSkillAreas).slice(0, 5);
  const testedSkills = unique(input.testedSkills).slice(0, 6);
  const supportingSkills = unique(input.supportingSkills).slice(0, 5);
  const technicalReasoningNeeded = unique([
    ...measuredSkills,
    ...testedSkills,
  ]).slice(0, 7);
  const storyMoment =
    clean(input.problemContext) ||
    "Ekip günlük iş akışında karar vermesi gereken ama nedeni henüz netleşmeyen bir durumla karşılaşır.";
  const candidateTask =
    clean(input.candidateTask) ||
    "Verilen materyale bakıp ilk teknik/ürün yorumunu ve önerdiğin sonraki adımı yaz.";

  return {
    version: STORY_FIRST_SCENARIO_CONTRACT_VERSION,
    approvedJobEvidencePack: {
      roleTitle,
      roleFamily,
      seniority: input.seniority ?? null,
      scenarioType: clean(input.scenarioType),
      companyContext: clean(input.companyContext ?? "") || null,
      problemContext: storyMoment,
      candidateTask,
      measuredSkills,
      testedSkills,
      supportingSkills,
      sourceAnchors: buildSourceAnchors(input),
    },
    story: {
      roleDayIntro: `Bugün aday ${roleTitle} rolünde kısa bir iş gününün içine girer.`,
      workplaceMoment: storyMoment,
      primaryActor: actor,
      visibleTension,
      candidateMission:
        "Adaydan teknik jargonla çözüm dökümü değil, iş bağlamındaki durumu kanıta dayalı yorumlaması ve net sonraki adımı önermesi beklenir.",
      expectedOutputInstruction: buildExpectedOutputInstruction(actor),
    },
    everydayMaterialPlan: buildEverydayMaterialPlan(input, actor),
    hiddenTechnicalAssessment: {
      technicalReasoningNeeded,
      commonWrongInterpretations: commonWrongInterpretationsFor(input),
      strongAnswerSignals: strongSignalsFor(input, technicalReasoningNeeded),
      weakAnswerSignals: weakSignalsFor(input),
    },
    qualityBar: {
      candidateClarityRule:
        "Aday 30 saniye içinde kimin ne istediğini, hangi materyale bakacağını ve ne teslim edeceğini anlayabilmeli.",
      materialSimplicityRule:
        "Materyaller günlük iş ortamı gibi görünmeli; teknik çözümü açıklayan doküman veya checklist olmamalı.",
      technicalDepthRule:
        "Doğru yanıt, materyalde açıkça söylenmeyen teknik/ürün çıkarımı gerektirmeli.",
      nonGoalRules: [
        "Aday ekranında hidden rubric, skor, benchmark veya answer key gösterme.",
        "Materyalde teknik çözüm yolunu öğretme; teknik çıkarımı adaya bırak.",
        "İlanda veya seçilen senaryoda olmayan domain varlıklarını ekleme.",
        "Her rolü API/SQL/tablo problemine dönüştürme.",
      ],
    },
    promptDirectives: [
      "First create the workplace story, then create materials that naturally belong to that story.",
      "Candidate-facing copy should read like an email, meeting note, chat, ticket, survey result, simple screen or brief.",
      "Use technical artifacts only when they are natural for the role and needed by the story.",
      "Do not explain the technical solution inside materials; let the candidate infer it.",
      "Questions should ask for a practical reply, decision, diagnosis, prioritization or next step.",
      "Keep the candidate task simple; keep the evaluator rubric technically precise.",
    ],
  };
}

export function validateStoryFirstScenarioPack(
  input: ScenarioDataPackBuildInput,
  pack: ScenarioWorkPackV1,
  evidenceContext?: {
    budgetProfile: CandidateEvidenceBudgetProfile;
    evidencePlan?: CandidateEvidencePlan;
  }
) {
  const warnings: string[] = [];
  const errors: string[] = [];
  const visibleText = collectCandidateVisibleText(pack).join(" ");
  const normalized = normalize(visibleText);
  const workplaceHits = countMatches(normalized, [
    /\b(email|mail|e-posta|toplanti|toplantı|meeting|mesaj|chat|slack|teams|ticket|talep|brief|not|anket|survey|musteri|müşteri|kullanici|kullanıcı|ekip|yonetici|yönetici|urun muduru|ürün müdürü|operasyon)\b/g,
  ]);
  const technicalHits = countMatches(normalized, [
    /\b(api|endpoint|schema|sql|database|db|query|sorgu|contract|kod|code|function|validation|cache|service|architecture|log|monitoring)\b/g,
  ]);
  const taskText = normalize(
    [
      pack.candidateBrief?.task,
      ...pack.answerSections.map((section) => section.prompt),
    ].join(" ")
  );

  if (workplaceHits === 0) {
    warnings.push(
      "Story-first quality: candidate-facing pack has no clear workplace surface such as email, meeting, chat, ticket, survey, user/customer note or team message."
    );
  }
  if (technicalHits >= 10 && technicalHits > workplaceHits * 3) {
    warnings.push(
      "Story-first quality: candidate-facing pack appears more like a technical checklist than a workplace story."
    );
  }
  if (
    /\b(api contract|api sozlesmesi|database schema|sql query|endpoint tasarla|service logic|technical implementation plan)\b/.test(
      taskText
    ) &&
    !/\b(ne cevap|yanit|yorum|karar|oner|öner|ilk adim|sonraki adim|priorit|oncelik)\b/.test(
      taskText
    )
  ) {
    warnings.push(
      "Story-first quality: candidate task is framed as direct technical production instead of an understandable workplace reply or decision."
    );
  }
  const candidateArtifacts = pack.artifacts.filter(
    (artifact) => artifact.candidateVisible !== false
  );
  if (
    evidenceContext &&
    candidateArtifacts.length >
      evidenceContext.budgetProfile.maximumCandidateVisibleArtifacts
  ) {
    errors.push(
      `[CANDIDATE_EVIDENCE_BUDGET_EXCEEDED] Story-first candidate material count ${candidateArtifacts.length} exceeds ${evidenceContext.budgetProfile.profileId} profile maximum ${evidenceContext.budgetProfile.maximumCandidateVisibleArtifacts}.`
    );
  }
  if (evidenceContext?.evidencePlan) {
    const evidencePlan = evidenceContext.evidencePlan;
    const plannedArtifactIds = new Set([
      ...evidencePlan.coreArtifactIds,
      ...evidencePlan.supportingArtifactIds,
    ]);
    const actualArtifactIds = new Set(
      candidateArtifacts.map((artifact) => artifact.id)
    );
    if (
      plannedArtifactIds.size !== actualArtifactIds.size ||
      [...plannedArtifactIds].some(
        (artifactId) => !actualArtifactIds.has(artifactId)
      )
    ) {
      errors.push(
        "[CANDIDATE_EVIDENCE_PLAN_MISMATCH] Story-first candidate material does not match the server-authoritative evidence plan."
      );
    }
    if (evidencePlan.redundantArtifactIds.length > 0) {
      errors.push(
        "[ARTIFACT_SEMANTIC_REDUNDANCY] Story-first candidate material contains server-classified redundant evidence."
      );
    }
    const coverageByQuestionId = new Map(
      evidencePlan.questionCoverage.map((coverage) => [
        coverage.questionId,
        coverage,
      ])
    );
    for (const section of pack.answerSections.filter(
      (answerSection) => answerSection.required
    )) {
      if (
        (coverageByQuestionId.get(section.id)?.coreArtifactIds.length ?? 0) ===
        0
      ) {
        errors.push(
          `[QUESTION_CORE_EVIDENCE_UNAVAILABLE] Story-first required question ${section.id} has no core evidence.`
        );
      }
    }
  }
  if (
    candidateArtifacts.length > 0 &&
    candidateArtifacts.every((artifact) =>
      ["api", "database", "code", "observability", "infrastructure"].includes(
        artifact.type
      )
    )
  ) {
    warnings.push(
      "Story-first quality: all materials are technical artifacts; include at least one everyday workplace surface."
    );
  }
  if (
    /\b(product|frontend|full.?stack|data|analyst|ux|support|implementation)\b/i.test(
      [
        input.roleFamily,
        input.jobTitle,
        input.scenarioType,
        ...input.measuredSkillAreas,
      ].join(" ")
    ) &&
    !/\b(kanit|kanıt|evidence|neden|gerekce|gerekçe|varsayim|varsayım|risk|sonraki adim|sonraki adım)\b/.test(
      taskText
    )
  ) {
    warnings.push(
      "Story-first quality: task should ask the candidate to explain evidence, assumption, risk or next step."
    );
  }
  return { errors, warnings };
}

function inferPrimaryActor(input: ScenarioDataPackBuildInput) {
  const text = normalize([
    input.roleFamily,
    input.jobTitle,
    input.scenarioType,
    input.companyContext,
    input.problemContext,
    input.candidateTask,
    ...input.measuredSkillAreas,
    ...input.testedSkills,
  ].join(" "));
  if (/\b(product|roadmap|prioriti|funnel|user|kullanici|kullanıcı)\b/.test(text)) {
    return { name: "Leyla", role: "Ürün lideri", channel: "meeting" as const };
  }
  if (/\b(frontend|ui|ux|screen|ekran|react|map|dashboard)\b/.test(text)) {
    return { name: "Deniz", role: "Ürün yöneticisi", channel: "brief" as const };
  }
  if (/\b(support|ticket|customer|musteri|müşteri|sla|incident)\b/.test(text)) {
    return { name: "Ece", role: "Müşteri operasyonları lideri", channel: "ticket" as const };
  }
  if (/\b(data|analytics|metric|metrik|sql|rapor|dashboard)\b/.test(text)) {
    return { name: "Mert", role: "Büyüme ve veri ekip lideri", channel: "meeting" as const };
  }
  if (/\b(devops|sre|monitoring|deployment|oncall|incident)\b/.test(text)) {
    return { name: "Selin", role: "Operasyon lideri", channel: "chat" as const };
  }
  return { name: "Ayşe", role: "Ekip lideri", channel: "email" as const };
}

function inferVisibleTension(input: ScenarioDataPackBuildInput) {
  const problem = clean(input.problemContext);
  if (problem) {
    return `Ekip şu durumu anlamaya çalışıyor: ${limitSentence(problem, 220)}`;
  }
  const task = clean(input.candidateTask);
  if (task) {
    return `Ekip adaydan şu konuda ilk yorumu bekliyor: ${limitSentence(task, 220)}`;
  }
  return "Ekipte bir problem fark edilmiş ama sebep ve öncelik henüz net değil.";
}

function buildEverydayMaterialPlan(
  input: ScenarioDataPackBuildInput,
  actor: StoryFirstScenarioContract["story"]["primaryActor"]
): StoryFirstScenarioContract["everydayMaterialPlan"] {
  const text = normalize([
    input.roleFamily,
    input.jobTitle,
    input.scenarioType,
    input.companyContext,
    input.problemContext,
    input.candidateTask,
    ...input.measuredSkillAreas,
    ...input.testedSkills,
  ].join(" "));
  const plan: StoryFirstScenarioContract["everydayMaterialPlan"] = [
    {
      channel: actor.channel,
      title: `${actor.name} tarafından gönderilen kısa iş bağlamı`,
      purpose:
        "Adayı günlük iş anına sokmak; kimin ne istediğini ve neden şimdi sorduğunu açıklamak.",
      shouldContain: [
        "gündelik dil",
        "net problem belirtisi",
        "adaydan beklenen kısa karar veya yorum",
      ],
      mustNotContain: ["çözüm anahtarı", "rubrik", "skor", "teknik checklist"],
    },
  ];

  if (/\b(product|funnel|survey|anket|kullanici|user|growth|analytics|data|metric|metrik)\b/.test(text)) {
    plan.push({
      channel: /\bsurvey|anket\b/.test(text) ? "survey" : "simple_metric_snapshot",
      title: "Kullanıcı/veri sinyali özeti",
      purpose:
        "Adaya teknik çözümü söylemeden, yorumlaması gereken iş/veri belirtisini göstermek.",
      shouldContain: ["küçük veri özeti", "oran veya sayısal belirti", "belirsizliğe açık sinyal"],
      mustNotContain: ["hazır SQL", "metrik formülü cevabı", "beklenen sonuç etiketi"],
    });
  }

  if (/\b(frontend|ui|ux|screen|ekran|dashboard|mobile|web|react|next)\b/.test(text)) {
    plan.push({
      channel: "screen_snapshot",
      title: "Kısa ekran veya akış gözlemi",
      purpose:
        "Adayın günlük kullanıcı/ekran bağlamını görmesini sağlamak; teknik çıkarımı adaya bırakmak.",
      shouldContain: ["ekran durumu", "kullanıcı davranışı belirtisi", "belirsiz friction"],
      mustNotContain: ["component çözümü", "CSS önerisi", "state machine cevabı"],
    });
  }

  if (/\b(support|ticket|customer|musteri|müşteri|implementation|onboarding)\b/.test(text)) {
    plan.push({
      channel: "customer_feedback",
      title: "Müşteri veya kullanıcı geri bildirimi",
      purpose:
        "Sorunun gerçek kullanıcı dilindeki belirtisini göstermek.",
      shouldContain: ["kısa şikayet", "beklenti", "net olmayan sebep"],
      mustNotContain: ["root cause", "runbook", "çözüm adımı"],
    });
  }

  if (plan.length < 3) {
    plan.push({
      channel: "chat",
      title: "Ekip içi kısa görüş ayrılığı",
      purpose:
        "Adayın yüzeysel ama makul yanlış yorumları ayırmasını sağlamak.",
      shouldContain: ["iki kısa ekip yorumu", "makul ama eksik hipotez", "karar ihtiyacı"],
      mustNotContain: ["doğru cevabı ele veren teknik açıklama", "answer key"],
    });
  }

  return plan.slice(0, 4);
}

function buildExpectedOutputInstruction(
  actor: StoryFirstScenarioContract["story"]["primaryActor"]
) {
  return `${actor.name}'e kısa bir yanıt yaz: gördüğün ana belirtiyi, dayandığın kanıtı, makul teknik/ürün hipotezini ve önerdiğin sonraki adımı açıkla.`;
}

function buildSourceAnchors(input: ScenarioDataPackBuildInput) {
  return [
    ["selectedScenario.title", input.selectedScenarioTitle],
    ["selectedScenario.companyContext", input.companyContext],
    ["selectedScenario.problemContext", input.problemContext],
    ["selectedScenario.candidateTask", input.candidateTask],
    ["selectedScenario.reportedProblems", (input.reportedProblems ?? []).join(" | ")],
    ["selectedScenario.measuredSkillAreas", input.measuredSkillAreas.join(" | ")],
    ["selectedScenario.testedSkills", input.testedSkills.join(" | ")],
    ["selectedScenario.supportingSkills", input.supportingSkills.join(" | ")],
  ]
    .map(([source, value]) => ({ source: String(source), value: clean(String(value ?? "")) }))
    .filter((item) => item.value)
    .slice(0, 8);
}

function commonWrongInterpretationsFor(input: ScenarioDataPackBuildInput) {
  const text = normalize([
    input.roleFamily,
    input.jobTitle,
    input.scenarioType,
    input.problemContext,
    input.candidateTask,
    ...input.measuredSkillAreas,
    ...input.testedSkills,
  ].join(" "));
  const common = [
    "Yalnızca yüzeyde görünen semptoma bakıp altta yatan veri/akış/validasyon ihtimalini kaçırmak.",
    "Materyalde olmayan domain, endpoint, tablo veya müşteri detayı uydurmak.",
  ];
  if (/\b(frontend|ui|ux|screen|ekran)\b/.test(text)) {
    common.push("Sorunu yalnızca görsel tasarım veya renk problemi sanmak.");
  }
  if (/\b(data|analytics|metric|metrik|funnel)\b/.test(text)) {
    common.push("Veri tanımı, segment veya ölçüm penceresini sorgulamadan tek sayıya karar vermek.");
  }
  if (/\b(api|backend|full.?stack|service)\b/.test(text)) {
    common.push("Kullanıcı/iş etkisini açıklamadan yalnızca teknik çözüm listesi yazmak.");
  }
  return unique(common).slice(0, 5);
}

function strongSignalsFor(
  input: ScenarioDataPackBuildInput,
  technicalReasoningNeeded: string[]
) {
  const skills = technicalReasoningNeeded.length
    ? technicalReasoningNeeded
    : ["kanıt okuma", "varsayım kurma", "sonraki adım önerme"];
  return [
    "Aday, kararını materyaldeki açık belirti veya sayısal/ekran kanıtına bağlar.",
    "Aday, ilk görünen yorum ile daha derin teknik/ürün hipotezini ayırır.",
    `Aday, şu ölçüm alanlarını doğal biçimde kullanır: ${skills.slice(0, 4).join(", ")}.`,
    "Aday, belirsiz kalan veri veya kullanıcı davranışı için küçük bir doğrulama adımı önerir.",
  ];
}

function weakSignalsFor(input: ScenarioDataPackBuildInput) {
  void input;
  return [
    "Aday, materyaldeki kanıta referans vermeden genel öneri yazar.",
    "Aday, teknik çözüm listeler ama iş bağlamındaki soruyu cevaplamaz.",
    "Aday, makul görünen yanlış yorumları ayırmaz.",
    "Aday, belirsizlik veya sonraki doğrulama adımı belirtmez.",
  ];
}

function collectCandidateVisibleText(pack: ScenarioWorkPackV1) {
  return [
    pack.title,
    pack.description,
    pack.syntheticDataNotice,
    pack.candidateBrief?.problem,
    pack.candidateBrief?.task,
    ...(pack.candidateBrief?.expectedDeliverables ?? []),
    ...pack.publicFacts,
    ...pack.candidateVisibleNotes,
    ...pack.artifacts.flatMap((artifact) => [
      artifact.title,
      artifact.description,
      JSON.stringify(artifact.content),
    ]),
    ...pack.answerSections.flatMap((section) => [
      section.title,
      section.prompt,
      ...section.expectedResponseParts,
    ]),
    ...pack.ownershipPrompts.flatMap((prompt) => [
      prompt.title,
      prompt.prompt,
      prompt.evidenceHint,
    ]),
  ].filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function countMatches(value: string, patterns: RegExp[]) {
  return patterns.reduce((sum, pattern) => {
    const matches = value.match(pattern);
    return sum + (matches?.length ?? 0);
  }, 0);
}

function limitSentence(value: string, maxLength: number) {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1).trim()}…`;
}

function clean(value: string | null | undefined) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function normalize(value: string) {
  return clean(value)
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function unique(items: string[]) {
  const seen = new Set<string>();
  return items
    .map(clean)
    .filter((item) => {
      const key = item.toLocaleLowerCase("tr-TR");
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
