type ImportContextOverrideInput = {
  companyProfileId?: string | null;
  companyName?: string | null;
};

export function canUseImportedCompanyContextOverride({
  companyProfileId,
  companyName,
}: ImportContextOverrideInput) {
  const allowedIds = splitEnvList(process.env.NEDA_IMPORT_CONTEXT_OVERRIDE_COMPANY_IDS);
  if (companyProfileId && allowedIds.includes(companyProfileId)) return true;

  const allowedNames = splitEnvList(
    process.env.NEDA_IMPORT_CONTEXT_OVERRIDE_COMPANY_NAMES
  ).map(normalizeCompanyName);
  const normalizedCompanyName = normalizeCompanyName(companyName ?? "");
  if (normalizedCompanyName && allowedNames.includes(normalizedCompanyName)) {
    return true;
  }

  return (
    process.env.NODE_ENV !== "production" &&
    /(^|[^a-z0-9])nedwork([^a-z0-9]|$)/i.test(normalizedCompanyName)
  );
}

function splitEnvList(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeCompanyName(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/\b(a\.ş\.|as|inc|ltd|limited|şirketi|company)\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
