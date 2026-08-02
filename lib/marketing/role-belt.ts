import { NEDA_OCCUPATIONS } from "@/lib/role-intelligence/internal-taxonomy";

/**
 * Ana sayfadaki sonsuz rol şeridinin ("dönen kemer") içeriği.
 *
 * Liste UYDURULMAZ — gerçek rol taksonomisinden (`internal-taxonomy.ts`)
 * türetilir. Pazarlama yüzeyi ürünün gerçekten yaptığı işi göstermek zorunda:
 * şeritte NEDA'nın senaryo üretebildiği roller yazar, hayali bir katalog değil.
 *
 * Taksonomi İngilizce çalışır (eşleştirme sinyalleri İngilizce metinle de
 * kurulur); şerit Türkçe konuşur. Eşleme burada, id üzerinden. Yeni bir rol
 * eklenip burada unutulursa İngilizce başlık düşer — sessizce kaybolmaz.
 */
const TR_LABEL: Record<string, string> = {
  "neda-javascript-fullstack": "Full Stack Geliştirici",
  "neda-java-spring-backend": "Java Backend Geliştirici",
  "neda-ai-code-evaluation": "YZ Kod Değerlendirme Mühendisi",
  "neda-data-analyst": "Veri Analisti",
  "neda-frontend": "Frontend Geliştirici",
  "neda-devops-sre": "DevOps / SRE Mühendisi",
  "neda-dba": "Veritabanı Yöneticisi",
  "neda-product-manager-ai": "Ürün Yöneticisi",
  "neda-qa-automation": "QA / Test Otomasyon Mühendisi",
  "neda-technical-support": "Teknik Destek / Uygulama Uzmanı",
};

export type RoleBeltItem = { id: string; label: string; family: string };

export function roleBeltItems(): RoleBeltItem[] {
  return NEDA_OCCUPATIONS.map((occupation) => ({
    id: occupation.id,
    label: TR_LABEL[occupation.id] ?? occupation.title,
    family: occupation.family,
  }));
}
