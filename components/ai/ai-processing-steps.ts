export type AiProcessingScope =
  | "job_analysis"
  | "evaluation_plan"
  | "scenario_generation"
  | "scenario_work_pack"
  | "candidate_evaluation"
  | "report_generation"
  | "admin_ai";

export type AiProcessingStepStatus =
  | "queued"
  | "running"
  | "done"
  | "warning"
  | "error";

export type AiProcessingStep = {
  id: string;
  label: string;
  value?: string | null;
  status?: AiProcessingStepStatus;
  detail?: string;
};

export type AiProcessingContext = {
  companyName?: string | null;
  sector?: string | null;
  productType?: string | null;
  targetUsers?: string | null;
  roleTitle?: string | null;
  roleFamily?: string | null;
  seniority?: string | null;
  workModel?: string | null;
  technologies?: string[];
  scenarioTitle?: string | null;
  model?: string | null;
};

export function getAiProcessingTitle(scope: AiProcessingScope) {
  switch (scope) {
    case "job_analysis":
      return "NEDA ilanınızı analiz ediyor";
    case "evaluation_plan":
      return "NEDA değerlendirme planını hazırlıyor";
    case "scenario_generation":
      return "NEDA senaryo önerileri oluşturuyor";
    case "scenario_work_pack":
      return "NEDA seçilen senaryo için çalışma paketini hazırlıyor";
    case "candidate_evaluation":
      return "NEDA aday yanıtlarını değerlendiriyor";
    case "report_generation":
      return "NEDA raporu hazırlıyor";
    case "admin_ai":
      return "NEDA AI operasyonlarını okuyor";
  }
}

export function getAiProcessingSubtitle(scope: AiProcessingScope) {
  switch (scope) {
    case "job_analysis":
      return "İlan metni, firma bağlamı, rol sinyalleri ve teknik beklentiler ayrıştırılıyor.";
    case "evaluation_plan":
      return "Rol girdileri ölçüm alanları ve değerlendirme yaklaşımıyla eşleştiriliyor.";
    case "scenario_generation":
      return "Onaylı plan ve rol bağlamından uygulanabilir senaryo seçenekleri hazırlanıyor.";
    case "scenario_work_pack":
      return "Seçtiğiniz senaryoya göre adayın cevaplayacağı sorular, yardımcı materyaller ve değerlendirme akışı oluşturuluyor.";
    case "candidate_evaluation":
      return "Aday cevapları kanıt alanlarıyla karşılaştırılıyor ve sonuç hazırlanıyor.";
    case "report_generation":
      return "Değerlendirme çıktısı insan okunur bir rapora dönüştürülüyor.";
    case "admin_ai":
      return "AI cache, model, prompt ve fallback durumları admin görünümü için özetleniyor.";
  }
}

export function getAiProcessingSteps(
  scope: AiProcessingScope,
  context: AiProcessingContext = {}
): AiProcessingStep[] {
  switch (scope) {
    case "job_analysis":
      return [
        contextualStep("job_text", "İlan metni okunuyor", context.roleTitle),
        contextualStep("company", "Firma bilgisi ayrıştırılıyor", context.companyName ? `Firma algılandı: ${context.companyName}` : null),
        contextualStep("sector", "Sektör eşleştiriliyor", context.sector ? `Sektör eşleştirildi: ${context.sector}` : null),
        contextualStep("role", "Rol ailesi belirleniyor", context.roleFamily ?? context.roleTitle),
        contextualStep("seniority", "Kıdem sinyalleri analiz ediliyor", context.seniority, "Kıdem sonucu yalnızca analiz tamamlanınca kesinleşir."),
        contextualStep("work_model", "Çalışma modeli okunuyor", context.workModel ? `Çalışma modeli alındı: ${context.workModel}` : null),
        contextualStep("tech", "Teknolojiler ve yetkinlikler çıkarılıyor", formatTechnologies(context.technologies)),
        { id: "problem", label: "Gerçek iş problemi netleştiriliyor" },
        { id: "draft", label: "Ön analiz hazırlanıyor" },
      ];
    case "evaluation_plan":
      return [
        contextualStep("role_inputs", "Rol girdileri okunuyor", context.roleTitle ?? context.roleFamily),
        { id: "areas", label: "Ölçüm alanları hazırlanıyor" },
        { id: "priorities", label: "Öncelikler kalibre ediliyor" },
        { id: "guards", label: "Guard kuralları kontrol ediliyor" },
        contextualStep("approach", "Değerlendirme yaklaşımı oluşturuluyor", context.roleFamily),
        { id: "plan", label: "Plan önerisi hazırlanıyor" },
      ];
    case "scenario_generation":
      return [
        { id: "plan", label: "Onaylı plan okunuyor" },
        contextualStep("role", "Role uygun senaryo formatları seçiliyor", context.roleFamily),
        contextualStep("company", "Firma bağlamı senaryoya bağlanıyor", context.companyName),
        contextualStep("skills", "Teknik beceri sinyalleri eşleştiriliyor", formatTechnologies(context.technologies)),
        { id: "filter", label: "Zayıf destekleyici beceriler filtreleniyor" },
        { id: "suggestions", label: "Senaryo önerileri hazırlanıyor" },
      ];
    case "scenario_work_pack":
      return [
        contextualStep("scenario", "Seçilen senaryo okunuyor", context.scenarioTitle),
        { id: "candidate_tasks", label: "Aday görevleri tasarlanıyor" },
        { id: "materials", label: "Yardımcı materyaller oluşturuluyor" },
        { id: "links", label: "Materyal-soru bağlantıları doğrulanıyor" },
        { id: "domain_quality", label: "Domain ve kalite kontrolü yapılıyor" },
        { id: "retry", label: "Gerekirse yeniden deneniyor" },
      ];
    case "candidate_evaluation":
      return [
        contextualStep("candidate", "Aday cevapları okunuyor", context.roleTitle),
        { id: "evidence", label: "Kanıt alanları ayrıştırılıyor" },
        { id: "rubric", label: "Rubric ile karşılaştırılıyor" },
        { id: "signals", label: "Güçlü ve zayıf sinyaller çıkarılıyor" },
        { id: "json", label: "Değerlendirme sonucu hazırlanıyor" },
      ];
    case "report_generation":
      return [
        { id: "evaluation", label: "Değerlendirme çıktısı okunuyor" },
        { id: "narrative", label: "İnsan okunur rapor hazırlanıyor" },
        { id: "risks", label: "Riskler ve güçlü yönler özetleniyor" },
        { id: "result", label: "Sonuç bölümü oluşturuluyor" },
      ];
    case "admin_ai":
      return [
        { id: "records", label: "AI kayıtları okunuyor" },
        contextualStep("model", "Model/prompt metadata toplanıyor", context.model),
        { id: "cache", label: "Cache ve fallback durumları hesaplanıyor" },
        { id: "view", label: "Admin görünümü hazırlanıyor" },
      ];
  }
}

function contextualStep(
  id: string,
  label: string,
  value?: string | null,
  detail?: string
): AiProcessingStep {
  const cleaned = value?.trim();
  return cleaned
    ? { id, label, value: cleaned, status: "done", detail }
    : { id, label, detail };
}

function formatTechnologies(values?: string[]) {
  const cleaned = values?.map((value) => value.trim()).filter(Boolean) ?? [];
  if (!cleaned.length) return null;
  return cleaned.slice(0, 5).join(", ") + (cleaned.length > 5 ? ` +${cleaned.length - 5}` : "");
}
