const TOKEN_ONLY_MATCHES = new Set([
  "db",
  "dba",
  "qa",
  "ai",
  "api",
  "go",
  "c",
  "r",
  "sql",
  "java",
  "javascript",
  "typescript",
]);

export function normalizeRoleText(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizedTokenSet(value: string) {
  return new Set(tokenizeRoleText(value));
}

export function tokenizeRoleText(value: string) {
  return normalizeRoleText(value).match(/[a-z0-9+#.]+/g) ?? [];
}

export function hasRoleTextMatch(text: string, needle: string) {
  const normalizedNeedle = normalizeRoleText(needle);
  if (!normalizedNeedle) return false;
  if (TOKEN_ONLY_MATCHES.has(normalizedNeedle)) {
    return normalizedTokenSet(text).has(normalizedNeedle);
  }
  return normalizeRoleText(text).includes(normalizedNeedle);
}

export function countMatches(text: string, needles: string[]) {
  return needles.filter((needle) => hasRoleTextMatch(text, needle)).length;
}

export function uniqueStrings(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const cleaned = value.trim();
    if (!cleaned) continue;
    const key = normalizeRoleText(cleaned);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

export function stableKey(value: string) {
  return normalizeRoleText(value)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function textWindow(text: string, match: string, radius = 120) {
  const normalizedText = normalizeRoleText(text);
  const normalizedMatch = normalizeRoleText(match);
  const index = normalizedText.indexOf(normalizedMatch);
  if (index < 0) return text.slice(0, radius * 2).trim();
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + match.length + radius);
  return text.slice(start, end).replace(/\s+/g, " ").trim();
}
