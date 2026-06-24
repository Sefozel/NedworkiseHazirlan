/**
 * Pilot rolün statik tanımı. Tek değişiklik noktası burası.
 * Aday tarafı (landing, role summary) ve şirket tarafı (panel, rapor)
 * aynı kaynağı tüketir.
 */

export const ROLE = {
  title: "Product Frontend Developer",
  shortTitle: "Frontend Developer",
  stack: ["React", "TypeScript", "API", "State", "Debugging"],
  tagline: "Adayı sadece seçmez, işe hazırlar.",
  promise:
    "İşeHazır, NEDA değerlendirme motoruyla karar vericilere açıklanabilir aday kanıtı ve görüşme doğrulama planı sunar.",
  description:
    "Ürün ekranlarında React + TypeScript ile veri çeken, state yöneten ve hataları sorumluluk alarak çözen bir frontend geliştirici arıyoruz.",
  evaluationAreas: [
    "React component mimarisi",
    "TypeScript ve tip güvenliği",
    "REST API entegrasyonu",
    "State yönetimi",
    "Hata ve loading akışı (debugging)",
    "GitHub kanıtı",
    "Motivasyon ve rol uyumu",
  ],
} as const;

export type Role = typeof ROLE;
