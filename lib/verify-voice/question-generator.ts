import type {
  VerifyVoiceContext,
  VerifyVoiceQuestion,
} from "@/lib/verify-voice/types";

export function generateVerifyVoiceQuestions(
  context: VerifyVoiceContext
): VerifyVoiceQuestion[] {
  const scenario = scenarioKey(context);
  const isSenior = /senior|lead|staff|principal/i.test(context.seniority ?? "");

  if (scenario === "fullstack_saas") {
    return [
      question(
        "ownership",
        "Yazılı cevabında billing plan ve permission state tutarlılığından bahsettin. Bu senaryoda hangi kayıt veya servis karar sahibi source of truth olmalı?",
        "written_answer",
        "billing plan / permission source of truth"
      ),
      question(
        "evidence",
        "Bu problemi ilk doğrulamak için hangi iki teknik kanıta bakardın?",
        "scenario",
        "permission endpoint / feature flag evidence"
      ),
      question(
        isSenior ? "tradeoff" : "clarification",
        "Deadline baskısı varsa hızlı fix ile migration veya rollback planını nasıl ayırırdın?",
        "system_generated",
        "rollout / rollback trade-off"
      ),
    ];
  }

  if (scenario === "backend_fintech") {
    return [
      question(
        "ownership",
        "Yazılı cevabında transaction state ve ledger tutarlılığına temas ettin. Payment callback geldiğinde hangi state karar sahibi olmalı?",
        "written_answer",
        "transaction / ledger source of truth"
      ),
      question(
        "evidence",
        "Duplicate webhook riskini doğrulamak için hangi log veya kayıtları karşılaştırırdın?",
        "scenario",
        "idempotency / duplicate callback evidence"
      ),
      question(
        "tradeoff",
        "Ledger tutarsızlığı fark edilirse rollback, compensating action veya reconciliation arasında nasıl karar verirdin?",
        "system_generated",
        "financial consistency trade-off"
      ),
    ];
  }

  if (scenario === "backend_logistics") {
    return [
      question(
        "ownership",
        "Shipment status farklı ekranlarda farklı görünüyorsa karar sahibi status kaydı neresi olmalı?",
        "scenario",
        "shipment status source of truth"
      ),
      question(
        "evidence",
        "Carrier API response, route update event ve ETA hesaplama çıktısı arasında ilk hangi iki kanıtı karşılaştırırdın?",
        "scenario",
        "carrier / ETA evidence"
      ),
      question(
        "tradeoff",
        "Eski route event yeni status’u eziyorsa hızlı düzeltme ile kalıcı event ordering çözümünü nasıl ayırırdın?",
        "system_generated",
        "event ordering trade-off"
      ),
    ];
  }

  if (scenario === "frontend_saas") {
    return [
      question(
        "ownership",
        "Yazılı cevabında API response ve component state ilişkisine değindin. Bu ekranda hangi state kararını özellikle sahiplenirdin?",
        "written_answer",
        "component state ownership"
      ),
      question(
        "evidence",
        "Filtre değişiminde eski veri görünüyorsa hangi request/response ve UI state kanıtlarını toplardın?",
        "scenario",
        "frontend async evidence"
      ),
      question(
        "tradeoff",
        "Loading göstermek ile eski veriyi geçici olarak korumak arasında nasıl karar verirdin?",
        "system_generated",
        "loading / stale data trade-off"
      ),
    ];
  }

  return [
    question(
      "ownership",
      "Yazılı cevabındaki ana teknik kararı kendi cümlelerinle nasıl açıklarsın?",
      "written_answer",
      "written answer ownership"
    ),
    question(
      "evidence",
      "Bu kararı doğrulamak için ilk hangi iki teknik kanıta bakardın?",
      "system_generated",
      "technical evidence"
    ),
    question(
      isSenior ? "tradeoff" : "clarification",
      "Hızlı çözüm ile kalıcı çözüm arasında nasıl karar verirdin?",
      "system_generated",
      "decision trade-off"
    ),
  ];
}

function question(
  type: VerifyVoiceQuestion["type"],
  prompt: string,
  source: VerifyVoiceQuestion["source"],
  targetEvidenceArea: string
): VerifyVoiceQuestion {
  return {
    id: `vvq_${slug(targetEvidenceArea)}`,
    type,
    prompt,
    source,
    targetEvidenceArea,
    maxAnswerSeconds: type === "tradeoff" ? 75 : 60,
  };
}

function scenarioKey(context: VerifyVoiceContext) {
  const haystack = [
    context.roleFamily,
    context.sector,
    context.templateId,
    context.scenarioTitle,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/fullstack|full-stack/.test(haystack) && /saas|billing|permission|feature flag/.test(haystack)) {
    return "fullstack_saas";
  }
  if (/backend/.test(haystack) && /fintech|ledger|transaction/.test(haystack)) {
    return "backend_fintech";
  }
  if (/logistics|shipment|carrier|route|eta/.test(haystack)) {
    return "backend_logistics";
  }
  if (/frontend/.test(haystack) && /saas|dashboard|filter|component/.test(haystack)) {
    return "frontend_saas";
  }
  return "generic";
}

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 48);
}
