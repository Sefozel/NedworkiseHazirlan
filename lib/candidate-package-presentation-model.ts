import { WORK_STYLE_QUESTIONS } from "@/data/mock/work-style";
import { resolveEffectiveAssessmentDuration } from "@/lib/assessment-duration";
import {
  buildCandidateArtifactPresentationModel,
  candidateArtifactsInPresentationOrder,
  passiveSyntheticDataNotice,
} from "@/lib/candidate-artifact-presentation-model";
import { candidateReportedObservations } from "@/lib/candidate-reported-observations";
import type {
  CandidateAnswerSectionDto,
  CandidateScenarioPackageDto,
} from "@/lib/candidate-scenario-package.types";
import {
  buildEnglishRoleFitQuestions,
  normalizeEnglishRoleFitConfig,
} from "@/lib/english-role-fit";

const FALLBACK_ANSWER_FIELDS = [
  "Problem analizi",
  "Debugging / inceleme yaklaşımı",
  "Önerilen çözüm",
  "Opsiyonel kod / pseudo-code",
] as const;

const FALLBACK_FOLLOW_UPS = [
  "Bu çözümde en kritik teknik kararın neydi?",
  "Bu problemi gerçek projede nasıl test ederdin?",
  "Bu çözüm production ortamında hangi durumda zayıf kalabilir?",
] as const;

const SENIOR_FALLBACK_ANSWER_FIELDS = [
  "Çözümde doğru bulduğun noktalar",
  "Eksik veya riskli gördüğün noktalar",
  "Production’a almadan önce ne isterdin?",
  "Junior/Mid geliştiriciye nasıl feedback verirdin?",
  "Kalıcı çözüm veya ekip standardı önerin nedir?",
] as const;

const SENIOR_FALLBACK_FOLLOW_UPS = [
  "Bu feedback’i canlı code review’da nasıl ifade ederdin?",
  "Junior/Mid geliştiricinin öğrenmesi için hangi örneği veya kanıtı kullanırdın?",
  "Deadline baskısı varsa hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?",
  "Bu problemi tekrar yaşamamak için ekip standardı olarak ne değiştirirdin?",
] as const;

const SENIOR_LEADERSHIP_STYLE_QUESTIONS = [
  {
    id: "senior-production-risk",
    question: "Kritik bir çözüm production riski taşıyorsa nasıl müdahale edersin?",
    leftLabel: "Küçük bir kanıt/deneme ile riski hızlıca görünür hale getiririm.",
    rightLabel: "Önce risk kriterlerini ve rollback beklentisini ekipçe netleştiririm.",
  },
  {
    id: "senior-deadline-tradeoff",
    question: "Deadline baskısında hızlı fix ile kalıcı çözümü nasıl dengelersin?",
    leftLabel: "Dar kapsamlı çalışan çözümü teslim eder, borcu açık planla takip ederim.",
    rightLabel: "Kapsamı pazarlık ederek daha temiz çözümü korumaya çalışırım.",
  },
  {
    id: "senior-code-review-priority",
    question: "Code review’da asıl önceliğin nedir?",
    leftLabel: "Çözümün çalışması, kullanıcı etkisi ve regresyon riskini netleştirmek.",
    rightLabel: "Okunabilirlik, sürdürülebilirlik ve ekip standardını güçlendirmek.",
  },
  {
    id: "senior-architecture-ambiguity",
    question: "Mimari belirsizlikte nasıl karar verirsin?",
    leftLabel: "Küçük PoC ile seçenekleri somutlaştırıp karar veririm.",
    rightLabel: "Önce ortak kriterleri, trade-off’ları ve rollback planını netleştiririm.",
  },
  {
    id: "senior-repeated-bug",
    question: "Tekrarlayan bir hata sonrası nasıl ilerlersin?",
    leftLabel: "Dar kapsamlı düzeltmeyi hızlı çıkarır, öğrenme maddesini takip ederim.",
    rightLabel: "Guardrail, izleme ve ekip standardını aynı karara bağlarım.",
  },
  {
    id: "senior-junior-incomplete-solution",
    question: "Bir junior/mid geliştirici eksik çözüm getirdiğinde nasıl yaklaşırsın?",
    leftLabel: "Küçük kanıtlarla eksikleri gösterip çözümü birlikte somutlaştırırım.",
    rightLabel: "Önce ortak kriterleri netleştirip feedback’i ekip standardına bağlarım.",
  },
] as const;

export type CandidateScenarioBriefPresentation = {
  problem: string;
  symptoms: string[];
  task: string;
};

export function buildCandidatePackagePresentationModel(
  scenarioPackage: CandidateScenarioPackageDto,
  options: { includeArtifacts?: boolean } = {}
) {
  const isSeniorReview =
    scenarioPackage.scenarioMode === "SENIOR_REVIEW_SIMULATION";
  const dataPackAnswerFields =
    scenarioPackage.assessment?.answerSections.map((section) => section.title) ??
    [];
  const answerFields = dataPackAnswerFields.length
    ? dataPackAnswerFields
    : scenarioPackage.answerFieldsJson.length
      ? scenarioPackage.answerFieldsJson
      : isSeniorReview
        ? [...SENIOR_FALLBACK_ANSWER_FIELDS]
        : [...FALLBACK_ANSWER_FIELDS];
  const dataPackFollowUps = scenarioPackage.assessment?.ownershipPrompts ?? [];
  const followUps = dataPackFollowUps.length
    ? dataPackFollowUps.map((question) => ({
        questionId: question.id,
        prompt: question.prompt,
      }))
    : (
        scenarioPackage.followUpQuestionsJson.length
          ? scenarioPackage.followUpQuestionsJson
          : isSeniorReview
            ? [...SENIOR_FALLBACK_FOLLOW_UPS]
            : [...FALLBACK_FOLLOW_UPS]
      ).map((prompt, index) => ({
        questionId: `fallback-ownership-${index + 1}`,
        prompt,
      }));
  const visibleFollowUps = isSeniorReview
    ? followUps.filter((question) => !/ai|yapay zek/i.test(question.prompt))
    : followUps;
  const workStyleQuestions = isSeniorReview
    ? [...SENIOR_LEADERSHIP_STYLE_QUESTIONS]
    : [...WORK_STYLE_QUESTIONS];
  const englishConfig = normalizeEnglishRoleFitConfig({
    enabled:
      scenarioPackage.job.englishAssessmentMode === "active" ||
      (!scenarioPackage.job.englishAssessmentMode &&
        scenarioPackage.job.englishModuleEnabled),
    useCases: scenarioPackage.job.englishModuleUseCases,
    intensity: scenarioPackage.job.englishModuleIntensity,
    scoreImpact: scenarioPackage.job.englishScoreImpact,
    voiceInterviewLanguageMode: scenarioPackage.job.voiceInterviewLanguageMode,
  });
  const englishQuestions = buildEnglishRoleFitQuestions({
    config: englishConfig,
    roleFamily: scenarioPackage.job.roleFamily,
    seniority: scenarioPackage.job.seniority,
    scenarioType: scenarioPackage.scenarioType,
    reportedProblems: scenarioPackage.reportedProblemJson,
    candidateTask: scenarioPackage.candidateTask,
  });
  const brief = buildCandidateScenarioBrief(scenarioPackage);
  const durationMinutes = resolveEffectiveAssessmentDuration({
    workPack: scenarioPackage.assessment,
    candidateTimeLimitMinutes: scenarioPackage.assessmentDurationMinutes,
  }).durationMinutes;
  const artifacts =
    options.includeArtifacts !== false && scenarioPackage.assessment
    ? candidateArtifactsInPresentationOrder(scenarioPackage.assessment).map(
        (artifact, order) => ({
          artifactId: artifact.id,
          order,
          ...buildCandidateArtifactPresentationModel(artifact),
        })
      )
    : [];
  const answerSections =
    scenarioPackage.assessment?.answerSections.map(
      (section, order) => candidateQuestionPresentation(section, order)
    ) ?? answerFields.map((title, order) => ({
      questionId: `fallback-answer-${order + 1}`,
      order,
      title,
      prompt: title,
      responseMode: "text" as const,
      expectedResponseParts: [],
      relevantArtifactIds: [],
      required: true,
      estimatedMinutes: 0,
    }));

  return {
    scenario: {
      title: scenarioPackage.title,
      jobTitle: scenarioPackage.job.title,
      companyName: scenarioPackage.job.companyName,
      scenarioType: scenarioPackage.scenarioType,
      difficulty: scenarioPackage.difficulty,
      durationMinutes,
      problemContext: scenarioPackage.problemContext,
      reportedProblems: scenarioPackage.reportedProblemJson,
      brief,
    },
    instructions: {
      answerHeading: scenarioPackage.presentation.answerHeading,
      answerDescription: scenarioPackage.presentation.answerDescription,
      scenarioRelevanceText:
        scenarioPackage.presentation.scenarioRelevanceText,
      assessmentTitle: scenarioPackage.assessment?.title ?? null,
      assessmentDescription: scenarioPackage.assessment?.description ?? null,
      syntheticDataNotice: scenarioPackage.assessment
        ? passiveSyntheticDataNotice(
            scenarioPackage.assessment.syntheticDataNotice
          )
        : null,
    },
    questions: {
      answerSections,
      ownership: visibleFollowUps.map((question, order) => ({
        questionId: question.questionId,
        order,
        prompt: question.prompt,
      })),
      english: englishQuestions.map((question, order) => ({
        ...question,
        order,
      })),
      workStyle: workStyleQuestions.map((question, order) => ({
        ...question,
        order,
      })),
    },
    outputs: {
      answerFields: answerFields.map((label, order) => ({ order, label })),
      expectedDeliverables:
        scenarioPackage.assessment?.candidateBrief.expectedDeliverables.map(
          (description, order) => ({ order, description })
        ) ?? [],
    },
    artifacts,
    englishScenarioContext: buildEnglishScenarioContext(scenarioPackage),
    runtime: {
      isSeniorReview,
      englishEnabled: englishQuestions.length > 0,
    },
  };
}

export function buildCandidateScenarioBrief(
  scenarioPackage: CandidateScenarioPackageDto
): CandidateScenarioBriefPresentation {
  if (scenarioPackage.assessment) {
    return {
      problem: scenarioPackage.assessment.candidateBrief.problem,
      symptoms: candidateReportedObservations(scenarioPackage.assessment),
      task: [
        scenarioPackage.assessment.candidateBrief.task,
        `Beklenen çıktı: ${scenarioPackage.assessment.candidateBrief.expectedDeliverables.join(", ")}`,
      ].join(" "),
    };
  }
  const problem =
    scenarioPackage.problemContext?.trim() ||
    "Bu teknik senaryoda bildirilen problemi kendi yaklaşımınla değerlendir.";
  return {
    problem,
    symptoms: dedupeVisibleSymptoms(
      problem,
      scenarioPackage.reportedProblemJson
    ),
    task:
      scenarioPackage.candidateTask?.trim() ||
      "Problemi nasıl analiz edeceğini, hangi kanıtlara bakacağını ve nasıl karar vereceğini açıkla.",
  };
}

export function buildEnglishScenarioContext(
  scenarioPackage: CandidateScenarioPackageDto
) {
  const problem = scenarioPackage.problemContext?.trim() ?? "";
  const symptoms = dedupeVisibleSymptoms(
    problem,
    scenarioPackage.reportedProblemJson
  ).slice(0, 2);
  const task = scenarioPackage.candidateTask?.trim() ?? "";
  const context = [problem, ...symptoms].filter(Boolean).join(" ") || task;
  const compactContext = context.replace(/\s+/g, " ").trim();
  if (!compactContext) return null;
  if (compactContext.length <= 360) return compactContext;
  return `${compactContext.slice(0, 357).trim()}...`;
}

function candidateQuestionPresentation(
  section: CandidateAnswerSectionDto,
  order: number
) {
  return {
    questionId: section.id,
    order,
    title: section.title,
    prompt: section.prompt,
    responseMode: section.responseMode,
    expectedResponseParts: section.expectedResponseParts,
    relevantArtifactIds: section.relevantArtifactIds,
    required: section.required,
    estimatedMinutes: section.estimatedMinutes,
  };
}

function dedupeVisibleSymptoms(problem: string, symptoms: string[]) {
  const problemKey = normalizeVisibleBriefText(problem);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const symptom of symptoms) {
    const trimmed = symptom.trim();
    if (!trimmed) continue;
    const key = normalizeVisibleBriefText(trimmed);
    if (!key || seen.has(key)) continue;
    if (
      key === problemKey ||
      problemKey.includes(key) ||
      key.includes(problemKey)
    ) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function normalizeVisibleBriefText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
