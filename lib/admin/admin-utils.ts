export const ADMIN_DEFAULT_PAGE_SIZE = 25;
export const ADMIN_MAX_PAGE_SIZE = 100;

export type AdminSearchParams = Record<string, string | string[] | undefined>;

export type DistributionItem = {
  label: string;
  value: number;
};

export function searchParam(
  params: AdminSearchParams | undefined,
  key: string
) {
  const value = params?.[key];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export function cleanQuery(value: string | undefined | null) {
  return value?.trim() ?? "";
}

export function parsePage(value: string | undefined | null) {
  const page = Number(value ?? "1");
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}

export function parsePageSize(value: string | undefined | null) {
  const size = Number(value ?? String(ADMIN_DEFAULT_PAGE_SIZE));
  if (!Number.isFinite(size) || size <= 0) return ADMIN_DEFAULT_PAGE_SIZE;
  return Math.min(ADMIN_MAX_PAGE_SIZE, Math.floor(size));
}

export function paginationFromParams(params?: AdminSearchParams) {
  const page = parsePage(searchParam(params, "page"));
  const pageSize = parsePageSize(searchParam(params, "pageSize"));
  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    take: pageSize,
  };
}

export function pageCount(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function safeDate(value: Date | string | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function dateToIso(value: Date | string | null | undefined) {
  return safeDate(value)?.toISOString() ?? null;
}

export function formatAdminDate(value: Date | string | null | undefined) {
  const date = safeDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function bucket(value: string | null | undefined, fallback = "Bilinmiyor") {
  const cleaned = value?.trim();
  return cleaned ? cleaned : fallback;
}

export function increment(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

export function toDistribution(map: Map<string, number>, limit?: number) {
  const items = Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "tr"));
  return typeof limit === "number" ? items.slice(0, limit) : items;
}

export function parseJsonSafe(value: string | null | undefined) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function parseJsonArray(value: string | null | undefined) {
  const parsed = parseJsonSafe(value);
  return Array.isArray(parsed) ? parsed : [];
}

export function normalizeWorkPackSource(value: string | null | undefined) {
  const source = value?.trim();
  if (!source) return "unknown";
  if (source === "AI_GENERATED" || source === "DETERMINISTIC_FALLBACK") {
    return source;
  }
  return source.toLowerCase().includes("scenario_work_pack")
    ? "legacy / scenario_work_pack_v1"
    : source;
}

export function normalizeApplicationStatus(value: string | null | undefined) {
  const status = value?.trim();
  if (!status) return "unknown";
  return status.toLowerCase();
}

export function normalizeSeniority(value: string | null | undefined) {
  const text = value?.trim().toLowerCase();
  if (!text) return "Bilinmiyor";
  if (text.includes("junior+") || text.includes("junior plus")) return "Junior+";
  if (text.includes("junior")) return "Junior";
  if (text.includes("mid")) return "Mid";
  if (text.includes("senior")) return "Senior";
  if (text.includes("lead")) return "Lead";
  return bucket(value);
}

export function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      isSecretKey(key) ? "[REDACTED]" : redactSecrets(item),
    ])
  );
}

export function isSecretKey(key: string) {
  return /api[-_]?key|token|secret|password|authorization|cookie|session|openai[-_]?key|private[-_]?key/i.test(
    key
  );
}
