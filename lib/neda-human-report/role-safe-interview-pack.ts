import type {
  InterviewQuestionCard,
  InterviewQuestionSet,
} from "@/lib/neda-human-report/types";

export type RoleSafeInterviewContext = {
  jobTitle?: string;
  roleFamily?: string;
  seniority?: string;
  sector?: string;
  scenarioTitle?: string;
  scenarioType?: string;
  candidateTask?: string;
  testedSkills?: string[];
  measuredSkillAreas?: string[];
  candidateAnswers?: string[];
};

type QuestionLike = {
  category?: string;
  question?: string;
  text?: string;
  why?: string;
  signal?: string;
  reason?: string;
  signals?: string[];
};

export const FRONTEND_API_STATE_FORBIDDEN_PATTERNS = [
  /log\/API\/DB/i,
  /Log\/API\/DB/i,
  /\blog,\s*API\s*(veya|ve)?\s*DB\b/i,
  /\bDB\b/i,
  /payment callback/i,
  /duplicate callback/i,
  /\bretry\/idempotency\b/i,
  /\bidempotency\b/i,
  /\bidempotent\b/i,
  /\bcallback\b/i,
  /reconciliation job/i,
  /reconciliation/i,
  /\bSQL\b/i,
  /raw event table/i,
  /event table/i,
  /event kayıtları/i,
  /DB kayd[ıi]/i,
  /database record/i,
  /dashboard metric/i,
  /dashboard metri[ğg]i/i,
  /mobile app response/i,
  /mobil uygulama response'?u/i,
  /operation panel response/i,
  /operation panel/i,
  /operasyon paneli response/i,
  /operasyon paneli/i,
  /endpoint\/log\/tablo çıktısı/i,
  /tablo çıktısı/i,
  /hangi kay[ıi]t doğru kaynak/i,
  /hangi kayd[ıi] doğru kaynak/i,
  /hangi kay[ıi]t.*doğru kaynak/i,
  /hangi kayd[ıi].*doğru kaynak/i,
  /backend queue/i,
  /webhook/i,
  /event processing/i,
  /event.?in ikinci kez işlenmesi/i,
  /senior technical leadership/i,
  /Senior Teknik Liderlik Analizi/i,
];

export const FRONTEND_SAFE_QUESTIONS = [
  {
    category: "UI veri tutarlılığı",
    question:
      "API response ile ekranda görünen başvuru listesi farklıysa önce hangi kaynağı kontrol edersin: network response, component state, cache veya render koşulları?",
    why:
      "Frontend senaryosunda doğru kaynak kararı önce API response, browser network response, component state ve UI state üzerinden doğrulanmalı.",
    signal: "API response / UI state tutarlılığı",
  },
  {
    category: "Request/state sırası",
    question:
      "Yeni API isteği başlatıldığında eski request'in daha sonra dönüp güncel liste state'ini ezmesini nasıl engellersin?",
    why:
      "Adayın request ordering, stale data ve component state riskini frontend bağlamında nasıl yönettiği doğrulanmalı.",
    signal: "Request sırası ve stale data kontrolü",
  },
  {
    category: "Loading/error state doğrulama",
    question:
      "Loading, error ve başarılı response senaryolarını hangi frontend testleriyle tekrar üretip doğrularsın?",
    why:
      "Çözümün kullanıcıya güven veren loading/error/data state davranışıyla doğrulanması beklenir.",
    signal: "Loading/error state testleri",
  },
  {
    category: "Frontend state güvenliği",
    question:
      "Component remount olduğunda previous data veya cache davranışını nasıl doğrularsın?",
    why:
      "Başvuru listesi gibi ekranlarda component lifecycle ve cache davranışı kullanıcıya eski veri gösterebilir.",
    signal: "Component state ve cache davranışı",
  },
  {
    category: "UI veri tutarlılığı",
    question:
      "Yeni başvuru geldiğinde firma panelindeki listenin güncel olduğunu kullanıcıya nasıl güvenilir biçimde gösterirsin?",
    why:
      "Adayın liste güncelliği, kullanıcı güveni ve UI feedback ilişkisini frontend bağlamında kurması beklenir.",
    signal: "Liste güncelliği ve kullanıcı güveni",
  },
  {
    category: "Loading/error state doğrulama",
    question:
      "Error geldiğinde eski data gösterilecekse kullanıcıya bunun güncel olmayabileceğini nasıl anlatırsın?",
    why:
      "Frontend akışında hata durumunda eski verinin nasıl sunulacağı ürün güveni açısından kritik bir karardır.",
    signal: "Error state ve stale data açıklığı",
  },
  {
    category: "Frontend state güvenliği",
    question:
      "Form submit sonrası liste refresh akışında hangi state geçişlerini kontrol edersin?",
    why:
      "Submit, refresh, loading ve success state geçişlerinin tutarlı kurulması beklenir.",
    signal: "Form/list refresh state geçişleri",
  },
  {
    category: "Request/state sırası",
    question:
      "Request sırası, timestamp veya abort controller gibi yaklaşımlardan hangisini kullanırdın ve neden?",
    why:
      "Adayın eski request'in yeni UI state'ini ezmesini engelleyecek frontend stratejiyi açıklaması gerekir.",
    signal: "Request ordering stratejisi",
  },
  {
    category: "Teknik kanıt sırası",
    question:
      "API response, component state ve UI render çıktısını hangi sırayla karşılaştırırsın?",
    why:
      "Debugging kanıt sırası frontend kaynakları üzerinden kurulmalı.",
    signal: "Frontend kanıt sırası",
  },
  {
    category: "Loading/error state doğrulama",
    question:
      "Bu problemi bir regression test haline getirmek istesen hangi loading/error/stale data senaryolarını yazarsın?",
    why:
      "Adayın problemi tekrar üretilebilir frontend test senaryolarına dönüştürmesi beklenir.",
    signal: "Frontend regression testi",
  },
  {
    category: "UI veri tutarlılığı",
    question:
      "Loading state sırasında eski liste görünüyorsa bunun bilinçli bir UX tercihi mi yoksa stale data bug'ı mı olduğunu nasıl ayırt edersin?",
    why:
      "Adayın ürün kararı ile teknik bug ayrımını frontend state üzerinden açıklaması gerekir.",
    signal: "UX tercihi ve stale data ayrımı",
  },
  {
    category: "Frontend state güvenliği",
    question:
      "Kullanıcı yeni başvurunun geldiğinden emin olamıyorsa UI tarafında hangi feedback veya status bilgisini eklersin?",
    why:
      "Başvuru listesi akışında kullanıcıya veri güncelliği ve işlem durumu açık gösterilmeli.",
    signal: "UI feedback ve status bilgisi",
  },
];

export function isFrontendApiStateInterviewContext(
  context: RoleSafeInterviewContext
) {
  const roleText = normalizeRoleSafeText(
    [
      context.jobTitle,
      context.roleFamily,
      context.seniority,
      context.sector,
      context.scenarioTitle,
      context.scenarioType,
      context.candidateTask,
      ...(context.testedSkills ?? []),
      ...(context.measuredSkillAreas ?? []),
    ].join(" ")
  );
  const candidateText = normalizeRoleSafeText(
    (context.candidateAnswers ?? []).join(" ")
  );
  const roleLooksFrontend =
    /frontend|front end|front-end|react|typescript|ui|component/.test(roleText);
  const scenarioLooksFrontendState =
    /api response|loading|error state|loading error|frontend state|component state|stale data|previous data|request ordering|request sırası|başvuru listesi|form handling|react/.test(
      `${roleText} ${candidateText}`
    );
  const explicitlyOtherRole =
    /\bbackend\b|data analyst|analytics|veri analisti|sql|postgres|fintech|payment|ödeme|webhook/.test(
      roleText
    );

  return roleLooksFrontend && scenarioLooksFrontendState && !explicitlyOtherRole;
}

export function containsFrontendForbiddenDomainTerm(value: string) {
  return FRONTEND_API_STATE_FORBIDDEN_PATTERNS.some((pattern) =>
    pattern.test(value)
  );
}

export function sanitizeRoleSafeReportText(
  value: string,
  context: RoleSafeInterviewContext,
  fallback = "API response, browser network response, component state ve UI render çıktısı aynı başvuru listesini gösteriyor mu?"
) {
  if (!isFrontendApiStateInterviewContext(context)) return value;
  if (!value.trim()) return value;
  let result = value;
  result = result
    .replace(
      /Frontend senaryosunda doğru kaynak kararı backend kayıtlarından önce API response ve UI state üzerinden doğrulanmalı\.?/gi,
      "Frontend senaryosunda doğru kaynak kararı önce API response, browser network response, component state ve UI state üzerinden doğrulanmalı."
    )
    .replace(
      /Frontend\/dashboard\/browser network response\/event\/dashboard-state senaryosunda/gi,
      "Başvuru listesi, API response, browser network çıktısı ve component state bağlamında"
    )
    .replace(
      /Frontend\/dashboard\/API-state senaryosunda/gi,
      "Başvuru listesi, API response ve component state bağlamında"
    )
    .replace(
      /frontend\/dashboard veri akışı senaryosunda/gi,
      "başvuru listesi, API response ve component state akışında"
    )
    .replace(
      /frontend\/dashboard async veri akışı/gi,
      "frontend API response ve component state akışı"
    )
    .replace(
      /event\/dashboard-state/gi,
      "API response/component state"
    )
    .replace(
      /dashboard-state/gi,
      "component state"
    )
    .replace(
      /dashboard state/gi,
      "component state"
    )
    .replace(
      /backend kayıtları/gi,
      "browser network response ve component state"
    )
    .replace(
      /Log\/API\/DB kanıtlarına değiniyor\.?/gi,
      "API response, browser network çıktısı ve component state arasındaki ilişkiye değiniyor."
    )
    .replace(
      /Retry\/idempotency kontrolü sınırlı\.?/gi,
      "Eski request'in yeni state'i ezmesini engelleme ve request sırası kontrolü sınırlı."
    )
    .replace(
      /Retry\/idempotency riskini fark ediyor\.?/gi,
      "Request sırası ve stale data riskini fark ediyor."
    )
    .replace(
      /log\/API\/DB kayıtlarından hangisini hangi sırayla karşılaştırırsın\??/gi,
      "Browser network response, component state ve UI render çıktısını hangi sırayla karşılaştırırsın?"
    )
    .replace(
      /ilk hangi log\/API\/DB kaydına bakar/gi,
      "ilk hangi browser network response ve component state çıktısına bakar"
    )
    .replace(
      /hangi log\/API\/DB kanıtıyla/gi,
      "hangi browser network response ve component state kanıtıyla"
    )
    .replace(
      /hangi log\/API\/DB kaydıyla/gi,
      "hangi browser network response ve component state çıktısıyla"
    )
    .replace(
      /log, API veya DB/gi,
      "browser network response, API response veya component state"
    )
    .replace(
      /log\/API\/DB/gi,
      "browser network response / API response / component state"
    )
    .replace(
      /mobil uygulama response'?u ile operasyon paneli response'?unu karşılaştıracağını söylüyorsun\.?/gi,
      "API response ile firma panelinde görünen başvuru listesini karşılaştıracağını söylüyorsun."
    )
    .replace(
      /mobile app response ile operation panel response'?unu karşılaştıracağını söylüyorsun\.?/gi,
      "API response ile firma panelinde görünen başvuru listesini karşılaştıracağını söylüyorsun."
    )
    .replace(
      /endpoint\/log\/tablo çıktısıyla gösterebilirsin/gi,
      "network response, component state veya frontend test çıktısıyla gösterebilirsin"
    )
    .replace(
      /endpoint\/log\/tablo çıktısı/gi,
      "network response, component state veya frontend test çıktısı"
    )
    .replace(/tablo çıktısı/gi, "frontend test çıktısı")
    .replace(/raw event table/gi, "browser network response")
    .replace(/event table/gi, "browser network response")
    .replace(/event kayıtları/gi, "browser network kayıtları")
    .replace(/database record/gi, "component state")
    .replace(/DB kayd[ıi]/gi, "component state")
    .replace(/\bSQL\b/g, "browser network response")
    .replace(/\bDB\b/g, "component state")
    .replace(/payment callback/gi, "API request")
    .replace(/duplicate callback/gi, "eski request")
    .replace(/\bcallback\b/gi, "request")
    .replace(/retry\/idempotency/gi, "request sırası")
    .replace(/\bidempotency\b/gi, "request sırası kontrolü")
    .replace(/\bidempotent\b/gi, "request sırası güvenli")
    .replace(/reconciliation job/gi, "frontend test doğrulaması")
    .replace(/reconciliation/gi, "frontend test doğrulaması")
    .replace(/mobile app response/gi, "API response")
    .replace(/mobil uygulama response'?u/gi, "API response")
    .replace(/operation panel response/gi, "firma panelinde görünen başvuru listesi")
    .replace(/operasyon paneli response'?u/gi, "firma panelinde görünen başvuru listesi")
    .replace(/operation panel/gi, "firma paneli")
    .replace(/operasyon paneli/gi, "firma paneli")
    .replace(
      /hangi kayd[ıi]? doğru kaynak kabul edersin/gi,
      "API response, cache ve component state çeliştiğinde hangi kaynağı önce kontrol edersin"
    )
    .replace(
      /hangi kay[ıi]t doğru kaynak kabul edilecek/gi,
      "API response, cache ve component state çeliştiğinde hangi kaynak önce kontrol edilecek"
    )
    .replace(
      /hangi kayıtları karşılaştırır, hangisini karar verici kabul edersin/gi,
      "browser network response, component state ve UI render çıktısını hangi sırayla karşılaştırırsın"
    )
    .replace(/backend queue/gi, "frontend request sırası")
    .replace(/webhook/gi, "API request")
    .replace(/event processing/gi, "frontend state güncellemesi")
    .replace(/event.?in ikinci kez işlenmesi/gi, "eski request'in yeni state'i ezmesi")
    .replace(/Senior Teknik Liderlik Analizi/gi, "Teknik Cevap Özeti")
    .replace(/senior technical leadership/gi, "technical answer review");

  if (containsFrontendForbiddenDomainTerm(result)) {
    return fallback;
  }
  return result;
}

export function sanitizeRoleSafeReportTexts(
  values: string[],
  context: RoleSafeInterviewContext
) {
  return values.map((value, index) =>
    sanitizeRoleSafeReportText(
      value,
      context,
      frontendSafeReplacement(index).question
    )
  );
}

export function sanitizeRoleSafeInterviewQuestionSet(
  set: InterviewQuestionSet,
  context: RoleSafeInterviewContext
): InterviewQuestionSet {
  if (!isFrontendApiStateInterviewContext(context)) return set;
  return {
    primaryQuestions: sanitizeRoleSafeInterviewCards(set.primaryQuestions, context),
    deepDiveQuestions: sanitizeRoleSafeInterviewCards(set.deepDiveQuestions, context),
  };
}

export function sanitizeRoleSafeInterviewCards<T extends QuestionLike>(
  cards: T[],
  context: RoleSafeInterviewContext
): T[] {
  if (!isFrontendApiStateInterviewContext(context)) return cards;
  return cards.map((card, index) => sanitizeRoleSafeInterviewCard(card, context, index));
}

export function sanitizeRoleSafeInterviewCard<T extends QuestionLike>(
  card: T,
  context: RoleSafeInterviewContext,
  index = 0
): T {
  if (!isFrontendApiStateInterviewContext(context)) return card;
  const text = [card.question, card.text, card.category, card.why, card.reason, card.signal]
    .filter(Boolean)
    .join(" ");
  if (!containsFrontendForbiddenDomainTerm(text)) {
    return {
      ...card,
      category:
        card.category === undefined
          ? undefined
          : sanitizeRoleSafeReportText(card.category, context),
      question:
        card.question === undefined
          ? undefined
          : sanitizeRoleSafeReportText(card.question, context),
      text:
        card.text === undefined
          ? undefined
          : sanitizeRoleSafeReportText(card.text, context),
      why:
        card.why === undefined
          ? undefined
          : sanitizeRoleSafeReportText(card.why, context),
      reason:
        card.reason === undefined
          ? undefined
          : sanitizeRoleSafeReportText(card.reason, context),
      signal:
        card.signal === undefined
          ? undefined
          : sanitizeRoleSafeReportText(card.signal, context),
      signals:
        card.signals === undefined
          ? undefined
          : sanitizeRoleSafeReportTexts(card.signals, context),
    } as T;
  }
  const replacement = frontendSafeReplacement(index, card.category);
  return {
    ...card,
    category: replacement.category,
    question: card.question === undefined ? undefined : replacement.question,
    text: card.text === undefined ? undefined : replacement.question,
    why: card.why === undefined ? undefined : replacement.why,
    reason: card.reason === undefined ? undefined : replacement.why,
    signal: card.signal === undefined ? undefined : replacement.signal,
    signals: card.signals === undefined ? undefined : [replacement.signal],
  } as T;
}

export function sanitizeRoleSafeQuestionStrings(
  questions: string[],
  context: RoleSafeInterviewContext
) {
  if (!isFrontendApiStateInterviewContext(context)) return questions;
  return questions.map((question, index) =>
    containsFrontendForbiddenDomainTerm(question)
      ? frontendSafeReplacement(index).question
      : sanitizeRoleSafeReportText(question, context, frontendSafeReplacement(index).question)
  );
}

export function sanitizeRoleSafeFirstVerificationPoint(
  value: string,
  context: RoleSafeInterviewContext
) {
  if (!isFrontendApiStateInterviewContext(context)) return value;
  if (!value.trim() || containsFrontendForbiddenDomainTerm(value)) {
    return "İlk doğrulama frontend bağlamında yapılmalı: API response, component state, cache ve UI render çıktısı aynı başvuru listesini gösteriyor mu?";
  }
  return value;
}

export function frontendSafeReplacement(index = 0, category?: string) {
  const normalized = normalizeRoleSafeText(category ?? "");
  if (/doğru kaynak|kay[ıi]t|source/.test(normalized)) {
    return FRONTEND_SAFE_QUESTIONS[0];
  }
  if (/retry|idempot|production|guardrail|request|state/.test(normalized)) {
    return FRONTEND_SAFE_QUESTIONS[1];
  }
  if (/reconciliation|test|kalite|do[ğg]rulama/.test(normalized)) {
    return FRONTEND_SAFE_QUESTIONS[2];
  }
  return FRONTEND_SAFE_QUESTIONS[index % FRONTEND_SAFE_QUESTIONS.length];
}

function normalizeRoleSafeText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/[ıİ]/g, "i")
    .replace(/\s+/g, " ")
    .trim();
}
