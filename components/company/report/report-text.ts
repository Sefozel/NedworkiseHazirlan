/**
 * Aday raporu — saf metin işleme yardımcıları (leaf modül).
 *
 * Tamamen saf string/dizi fonksiyonları; hiçbir tip, bileşen veya başka rapor
 * modülüne bağlı değildir. Hem ana rapor dosyası hem alt bileşenler buradan
 * import eder.
 */
export function dedupeByLabel<T extends { label: string }>(items: T[]) {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const key = item.label.toLocaleLowerCase("tr-TR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

export function dedupeStrings(items: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const key = normalizeDisplayText(item);
    const isDuplicate = Array.from(seen).some(
      (existing) =>
        existing === key ||
        (existing.includes(key) && key.length > 18) ||
        (key.includes(existing) && existing.length > 18)
    );
    if (!key || isDuplicate) continue;
    seen.add(key);
    result.push(item.trim());
  }
  return result;
}

export function limitSentences(value: string, maxSentences: number) {
  const sentences = value
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  if (sentences.length <= maxSentences) return value;
  return sentences.slice(0, maxSentences).join(" ");
}

export function compactSummary(value: string, maxSentences = 3, maxChars = 340) {
  return compactPublicText(limitSentences(value, maxSentences), maxChars);
}

export function compactPublicText(value: string, maxLength: number) {
  const clean = publicCopy(value).replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const slice = clean.slice(0, maxLength).trim();
  const lastSentence = Math.max(
    slice.lastIndexOf("."),
    slice.lastIndexOf("?"),
    slice.lastIndexOf("!")
  );
  if (lastSentence > maxLength * 0.55) return slice.slice(0, lastSentence + 1);
  const lastSpace = slice.lastIndexOf(" ");
  return `${slice.slice(0, lastSpace > 0 ? lastSpace : maxLength).trim()}...`;
}

export function publicCopy(value: string) {
  return value
    .replace(/senior review simulation/gi, "Senior teknik liderlik değerlendirmesi")
    .replace(/senior review/gi, "Senior teknik liderlik değerlendirmesi")
    .replace(/anchor/gi, "sinyal")
    .replace(/cap applied/gi, "kalibrasyon notu")
    .replace(/weak mixed generic/gi, "kanıtı sınırlı genel cevap")
    .replace(/long generic/gi, "uzun ama kanıtı sınırlı cevap")
    .replace(/evidence density/gi, "kanıt yoğunluğu")
    .replace(/narrative lens/gi, "değerlendirme yorumu")
    .replace(/production readiness/gi, "üretime hazırlık")
    .replace(/source of truth/gi, "doğru kaynak")
    .replace(/permission state \(kullanıcının yetki durumu\)/gi, "yetki durumu")
    .replace(/permission state/gi, "yetki durumu")
    .replace(/feature flag \(özelliği açıp kapatan kontrol\)/gi, "feature flag")
    .replace(/billing plan/gi, "billing plan");
}

export function compactInterviewQuestion(value: string) {
  let text = publicCopy(value)
    .replace(
      /Kısa cevabında değindiğin yetki durumu ile feature flag kararını teknik detayları ve doğrulama yolları ile açıklar mısın\?/i,
      "Yetki durumu ile feature flag kararını nasıl doğrularsın? İlk bakacağın teknik kanıt ne olur?"
    )
    .replace(
      /yetki durumu, feature flag ve billing plan birbirini tutmadığında hangi kaydı doğru kabul eder ve bunu hangi log, API veya DB kaydıyla kanıtlayabilirsin\?/i,
      "Yetki durumu, feature flag ve billing plan çeliştiğinde hangi kaydı doğru kabul edersin? Bunu hangi log/API/DB kaydıyla doğrularsın?"
    )
    .replace(/log, API veya DB/gi, "log/API/DB")
    .replace(/teknik detayları ve doğrulama yolları ile/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!/[?]$/.test(text)) text = `${text.replace(/[.]+$/, "")}?`;
  return text;
}

export function compactEvidenceList(items: string[], max = 4) {
  return dedupeStrings(items.map(compactEvidenceLabel)).slice(0, max);
}

export function compactEvidenceLabel(value: string) {
  const text = publicCopy(value);
  const lower = text.toLocaleLowerCase("tr-TR");
  if (/github|proje katkısı|public repo/.test(lower)) return "Proje/GitHub katkısı";
  if (/karar sahiplen/.test(lower)) return "Karar sahiplenme";
  if (/source of truth|doğru kaynak|doğru kabul|hangi kayıt/.test(lower)) {
    return "Doğru kaynak kararı";
  }
  if (/incident|gerçek proje|gerçek örnek/.test(lower)) {
    return "Gerçek proje/incident örneği";
  }
  if (/senior teknik liderlik/.test(lower)) {
    return "Senior teknik liderlik değerlendirmesi";
  }
  if (/teknik senaryo/.test(lower)) return "Teknik senaryo cevabı";
  if (/kanıt yoğunluğu/.test(lower)) return "Teknik kanıt yoğunluğu";
  return compactPublicText(text, 70);
}

export function normalizeDisplayText(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ");
}
