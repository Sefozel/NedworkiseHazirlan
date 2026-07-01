import { SECTORS } from "@/lib/job-analysis";

export type SectorCanonicalizationResult = {
  canonicalSector: (typeof SECTORS)[number];
  originalSectorLabel: string;
  reason: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
};

type SectorCanonicalizationInput = {
  importedSectorLabel?: string | null;
  productType?: string | null;
  companyDescription?: string | null;
  allowedSectorOptions?: readonly string[];
};

export function canonicalizeImportedSector({
  importedSectorLabel,
  productType,
  companyDescription,
  allowedSectorOptions = SECTORS,
}: SectorCanonicalizationInput): SectorCanonicalizationResult {
  const originalSectorLabel = importedSectorLabel?.trim() || "";
  const allowed = allowedSectorOptions.filter(Boolean);
  const exact = allowed.find(
    (option) => normalizeSectorText(option) === normalizeSectorText(originalSectorLabel)
  );
  if (exact && isSectorOption(exact)) {
    return {
      canonicalSector: exact,
      originalSectorLabel,
      reason: `NEDA ilan metnindeki “${originalSectorLabel}” sektör bilgisini mevcut seçenekle birebir eşleştirdi.`,
      confidence: "HIGH",
    };
  }

  const text = normalizeSectorText(
    [importedSectorLabel, productType, companyDescription].filter(Boolean).join(" ")
  );

  if (
    hasItConsultingSignal(text) &&
    !hasOwnedIndustrySignal(originalSectorLabel)
  ) {
    const itServicesMatch = matchAllowedSector(allowed, [
      "it consulting",
      "technology services",
      "software services",
    ]);
    const canonical =
      itServicesMatch && isSectorOption(itServicesMatch) ? itServicesMatch : "Other";
    const inferredFrom =
      originalSectorLabel ||
      productType?.trim() ||
      companyDescription?.trim() ||
      "IT danışmanlık / yazılım hizmetleri";

    return {
      canonicalSector: canonical,
      originalSectorLabel: inferredFrom,
      reason:
        canonical === "Other"
          ? `NEDA ilan metnindeki “${inferredFrom}” IT danışmanlık / yazılım hizmetleri bağlamını mevcut sektör seçenekleriyle birebir eşleştiremedi; original label korunarak Other kullanıldı.`
          : `NEDA ilan metnindeki “${inferredFrom}” IT danışmanlık / yazılım hizmetleri bağlamını ${canonical} ile eşleştirdi.`,
      confidence: canonical === "Other" ? "MEDIUM" : "HIGH",
    };
  }

  const mapped =
    matchTextSector(text, allowed, [
      "artificial intelligence",
      "machine learning",
      "large language model",
      "llm",
      "chatbot",
      "rag",
      "model evaluation",
    ], [
      "ai ml",
      "artificial intelligence",
      "machine learning",
    ]) ??
    matchTextSector(text, allowed, [
      "software technology",
      "software platform",
      "software product",
      "technology services",
      "software services",
      "web based business application",
    ], [
      "software technology",
      "software",
      "technology",
      "saas",
    ]) ??
    matchTextSector(text, allowed, ["insurtech", "insurance", "sigorta"], [
      "insurtech",
      "insurance",
      "fintech",
    ]) ??
    matchTextSector(text, allowed, ["financial technology", "fintech"], ["fintech"]) ??
    matchTextSector(text, allowed, ["marketplace", "pazaryeri", "pazar yeri"], [
      "marketplace",
    ]) ??
    matchTextSector(text, allowed, ["ecommerce", "eticaret", "e-commerce"], [
      "ecommerce",
      "e commerce",
    ]) ??
    matchTextSector(text, allowed, ["edtech", "egitim", "education"], ["edtech"]) ??
    matchTextSector(text, allowed, ["healthtech", "saglik", "health"], [
      "healthtech",
    ]) ??
    matchTextSector(text, allowed, ["logistics", "lojistik"], ["logistics"]) ??
    matchTextSector(text, allowed, ["gaming", "game", "mobile game", "oyun"], [
      "gaming",
      "game",
    ]) ??
    matchAllowedSector(allowed, ["other", "diger"]);

  const canonical = mapped && isSectorOption(mapped) ? mapped : "Other";
  const inferredFrom =
    originalSectorLabel ||
    productType?.trim() ||
    companyDescription?.trim() ||
    "ilan metni";
  const hasStrongSignal =
    /artificial intelligence|\bai\b|machine learning|\bml\b|large language model|\bllm\b|chatbot|rag|software platform|software product|technology services|software services|insurtech|insurance|sigorta|fintech|marketplace|pazaryeri|pazar yeri|e-?commerce|edtech|healthtech|logistics|lojistik|gaming|mobile game|oyun/.test(
      text
    );

  return {
    canonicalSector: canonical,
    originalSectorLabel: originalSectorLabel || inferredFrom,
    reason:
      canonical === "Other"
        ? `NEDA ilan metnindeki “${inferredFrom}” sektör bağlamını mevcut seçeneklerle güvenli eşleştiremedi; Other kullanıldı.`
        : `NEDA ilan metninden “${inferredFrom}” bağlamını çıkardı ve mevcut sektör seçeneklerinde ${canonical} ile eşleştirdi.`,
    confidence: hasStrongSignal ? "MEDIUM" : "LOW",
  };
}

function matchAllowedSector(allowed: readonly string[], aliases: string[]) {
  return allowed.find((option) => {
    const normalized = normalizeSectorText(option);
    return aliases.some((alias) => normalized.includes(normalizeSectorText(alias)));
  });
}

function matchTextSector(
  text: string,
  allowed: readonly string[],
  textAliases: string[],
  allowedAliases: string[]
) {
  if (!textAliases.some((alias) => text.includes(normalizeSectorText(alias)))) {
    return undefined;
  }
  return matchAllowedSector(allowed, allowedAliases);
}

function normalizeSectorText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function hasItConsultingSignal(text: string) {
  return /it danismanlik|it consulting|teknoloji hizmetleri|technology services|yazilim hizmetleri|software services|kurumsal yazilim/.test(
    text
  );
}

function hasOwnedIndustrySignal(value: string) {
  const normalized = normalizeSectorText(value);
  return /artificial intelligence|\bai\b|machine learning|\bml\b|large language model|\bllm\b|chatbot|rag|software platform|software product|technology services|software services|insurtech|insurance|sigorta|fintech|marketplace|pazaryeri|ecommerce|eticaret|edtech|healthtech|logistics|lojistik|gaming|game|oyun/.test(
    normalized
  );
}

function isSectorOption(value: string): value is (typeof SECTORS)[number] {
  return SECTORS.includes(value as (typeof SECTORS)[number]);
}
