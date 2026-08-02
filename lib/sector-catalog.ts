export type SectorCatalogItem = {
  id: string;
  label: string;
  aliases: readonly string[];
};

export const SECTOR_CATALOG = [
  {
    id: "ai_ml",
    label: "AI / ML",
    aliases: [
      "Artificial Intelligence / Machine Learning",
      "Artificial Intelligence",
      "Machine Learning",
      "AI tools and language models",
      "Yapay Zeka",
      "Yapay Zekâ",
    ],
  },
  {
    id: "saas",
    label: "SaaS",
    aliases: ["Software as a Service"],
  },
  {
    id: "software_technology",
    label: "Software / Technology",
    aliases: [
      "Software & Technology",
      "Yazılım / Teknoloji",
      "Yazılım ve Teknoloji",
    ],
  },
  {
    id: "ecommerce",
    label: "E-commerce",
    aliases: ["Ecommerce", "E-Ticaret", "E ticaret"],
  },
  {
    id: "marketplace",
    label: "Marketplace",
    aliases: ["Pazaryeri", "Pazar Yeri"],
  },
  {
    id: "fintech",
    label: "Fintech",
    aliases: ["Financial Technology", "Finansal Teknolojiler"],
  },
  {
    id: "gaming",
    label: "Gaming",
    aliases: ["Games Industry", "Oyun", "Oyun Sektörü"],
  },
  {
    id: "telecom",
    label: "Telecom",
    aliases: ["Telecommunications", "Telekom", "Telekomünikasyon"],
  },
  {
    id: "logistics",
    label: "Logistics",
    aliases: [
      "Lojistik",
      "Transportation",
      "Transportation / Logistics",
      "Taşımacılık / Lojistik",
    ],
  },
  {
    id: "edtech",
    label: "EdTech",
    aliases: ["Education Technology", "Eğitim Teknolojileri"],
  },
  {
    id: "healthtech",
    label: "HealthTech",
    aliases: ["Health Technology", "Sağlık Teknolojileri"],
  },
  {
    id: "internal_tools",
    label: "Internal Tools",
    aliases: ["Internal Operations Tools", "İç Araçlar", "Dahili Araçlar"],
  },
  {
    id: "banking_financial_services",
    label: "Banking / Financial Services",
    aliases: [
      "Banking",
      "Banking / Finance",
      "Bankacılık / Finansal Hizmetler",
      "Banka Finans",
    ],
  },
  {
    id: "insurance_insurtech",
    label: "Insurance / InsurTech",
    aliases: ["Insurance", "InsurTech", "Sigorta", "Sigorta Teknolojileri"],
  },
  {
    id: "cybersecurity",
    label: "Cybersecurity",
    aliases: ["Cyber Security", "Siber Güvenlik"],
  },
  {
    id: "retail_consumer_goods",
    label: "Retail / Consumer Goods",
    aliases: ["Retail", "Consumer Goods", "Perakende / Tüketici Ürünleri"],
  },
  {
    id: "manufacturing_industrial",
    label: "Manufacturing / Industrial",
    aliases: ["Manufacturing", "Industrial", "Üretim / Sanayi"],
  },
  {
    id: "energy_utilities",
    label: "Energy / Utilities",
    aliases: ["Energy", "Utilities", "Enerji / Altyapı Hizmetleri"],
  },
  {
    id: "automotive_mobility",
    label: "Automotive / Mobility",
    aliases: ["Automotive", "Mobility", "Otomotiv / Mobilite"],
  },
  {
    id: "travel_hospitality",
    label: "Travel / Hospitality",
    aliases: ["Travel", "Hospitality", "Seyahat / Konaklama"],
  },
  {
    id: "media_entertainment",
    label: "Media / Entertainment",
    aliases: ["Media", "Entertainment", "Medya / Eğlence"],
  },
  {
    id: "real_estate_proptech",
    label: "Real Estate / PropTech",
    aliases: ["Real Estate", "PropTech", "Gayrimenkul Teknolojileri"],
  },
  {
    id: "hr_hrtech",
    label: "HR / HRTech",
    aliases: ["HRTech", "Human Resources Technology", "İK Teknolojileri"],
  },
  {
    id: "professional_services_consulting",
    label: "Professional Services / Consulting",
    aliases: [
      "Professional Services",
      "Consulting",
      "Profesyonel Hizmetler / Danışmanlık",
    ],
  },
  {
    id: "public_sector_defense",
    label: "Public Sector / Defense",
    aliases: ["Public Sector", "Defense", "Kamu / Savunma"],
  },
  {
    id: "construction_infrastructure",
    label: "Construction / Infrastructure",
    aliases: ["Construction", "Infrastructure", "İnşaat / Altyapı"],
  },
  {
    id: "legal_legaltech",
    label: "Legal / LegalTech",
    aliases: ["Legal", "LegalTech", "Hukuk Teknolojileri"],
  },
  {
    id: "advertising_marketing_adtech",
    label: "Advertising / Marketing / AdTech",
    aliases: ["Advertising", "Marketing / AdTech", "Reklam / Pazarlama / AdTech"],
  },
  {
    id: "food_delivery",
    label: "Food / Delivery",
    aliases: ["Food Delivery", "Yemek / Teslimat"],
  },
  {
    id: "agriculture_agritech",
    label: "Agriculture / AgriTech",
    aliases: ["Agriculture", "AgriTech", "Tarım Teknolojileri"],
  },
] as const satisfies readonly SectorCatalogItem[];

export type SectorCatalogId = (typeof SECTOR_CATALOG)[number]["id"];
export type SectorCatalogLabel = (typeof SECTOR_CATALOG)[number]["label"];

export const LEGACY_OTHER_SECTOR = "Other" as const;
export type LegacySectorLabel = typeof LEGACY_OTHER_SECTOR;

export const SECTOR_CATALOG_LABELS = SECTOR_CATALOG.map(
  (item) => item.label
) as readonly SectorCatalogLabel[];

export const LEGACY_COMPATIBLE_SECTOR_LABELS = [
  ...SECTOR_CATALOG_LABELS,
  LEGACY_OTHER_SECTOR,
] as readonly (SectorCatalogLabel | LegacySectorLabel)[];

export function sectorCatalogItemById(
  id: unknown
): (typeof SECTOR_CATALOG)[number] | null {
  if (typeof id !== "string") return null;
  return SECTOR_CATALOG.find((item) => item.id === id) ?? null;
}

export function normalizeSectorLookupKey(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findSectorCatalogItem(
  value: unknown
): (typeof SECTOR_CATALOG)[number] | null {
  const key = normalizeSectorLookupKey(value);
  if (!key) return null;
  return (
    SECTOR_CATALOG.find((item) =>
      [item.label, ...item.aliases].some(
        (candidate) => normalizeSectorLookupKey(candidate) === key
      )
    ) ?? null
  );
}
