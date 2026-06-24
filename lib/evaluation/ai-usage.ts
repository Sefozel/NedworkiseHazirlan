export type AiUsageDeclaration = boolean | "unknown";

export function parseAiUsageDeclaration(
  value: string | null | undefined
): AiUsageDeclaration {
  const text = value?.trim();
  if (!text) return "unknown";

  const normalized = text.toLocaleLowerCase("tr-TR");
  if (
    /hayır|hayir|kullanmadım|kullanmadim|kullanmadık|kullanmadik|kullanmadığını|kullanmadigini|ai kullanmad|yapay zeka kullanmad|no\b|did not use|didn't use|without ai/.test(
      normalized
    )
  ) {
    return false;
  }

  if (
    /evet|kullandım|kullandim|kullandık|kullandik|ai kulland|yapay zeka kulland|chatgpt|copilot|destek aldım|destek aldim|yes\b/.test(
      normalized
    )
  ) {
    return true;
  }

  return "unknown";
}

export function summarizeAiUsageDeclaration(value: string | undefined) {
  const declaration = parseAiUsageDeclaration(value);
  if (declaration === false) return "Aday AI kullanmadığını beyan etti.";
  if (declaration === true) return "Aday AI kullanımına dair açıklama paylaştı.";
  return undefined;
}
