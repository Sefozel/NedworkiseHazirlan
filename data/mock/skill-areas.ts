/**
 * Sekiz yetenek alanı — her aday raporunda 0-100 skor üretilir.
 * Tek değişiklik noktası burası. UI bileşenleri SKILL_AREAS'ı tüketir.
 */
export const SKILL_AREAS = [
  { key: "ui_component", label: "UI / Component geliştirme" },
  { key: "state_interaction", label: "State ve etkileşim yönetimi" },
  { key: "api_data_flow", label: "API ve veri akışı" },
  { key: "error_debugging", label: "Hata yönetimi / debugging" },
  { key: "typescript_safety", label: "TypeScript / kod güvenliği" },
  { key: "code_quality", label: "Kod kalitesi / mimari düzen" },
  { key: "testing", label: "Test ve kalite farkındalığı" },
  { key: "communication", label: "Teknik iletişim / ürün mantığı" },
] as const;

/** Yetenek alanı anahtarı — Evaluation.skillAreaScores Record'ının key'i. */
export type SkillArea = (typeof SKILL_AREAS)[number]["key"];

/** @deprecated Use `SkillArea`. */
export type SkillAreaKey = SkillArea;

/** @deprecated Use `Evaluation["skillAreaScores"]` directly. */
export type SkillAreaScores = Record<SkillArea, number>;
