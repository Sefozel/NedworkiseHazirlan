/**
 * Halka açık yüzeyin ortam bağımlı adresleri.
 *
 * Nedwork adresi env'den okunur çünkü yerelde `http://localhost:3001`, üretimde
 * alan adı. Tanımlı değilse bağlantı LİNK OLMAZ, düz metne düşer — bozuk bir
 * href basmaktansa bağ notunu metin bırakmak doğru davranış.
 *
 * `.env.example`: NEXT_PUBLIC_NEDWORK_URL="http://localhost:3001"
 */
export function nedworkUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_NEDWORK_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    // Yalnız http(s) — env'e yanlışlıkla `javascript:` benzeri bir şema
    // düşerse link basmayalım.
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

/** İletişim/demo talebi için gösterilecek e-posta. */
export function contactEmail(): string {
  return process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "merhaba@neda.work";
}
