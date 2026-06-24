export const USER_ROLES = ["ADMIN", "COMPANY", "CANDIDATE"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const COMPANY_MEMBER_ROLES = ["OWNER", "MEMBER"] as const;
export type CompanyMemberRole = (typeof COMPANY_MEMBER_ROLES)[number];

export function isUserRole(value: string | null | undefined): value is UserRole {
  return value === "ADMIN" || value === "COMPANY" || value === "CANDIDATE";
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isSafeInternalPath(value: string | null | undefined) {
  return Boolean(
    value &&
      value.startsWith("/") &&
      !value.startsWith("//") &&
      !value.includes("\\")
  );
}

export function roleHomePath(role: string) {
  if (role === "ADMIN") return "/admin";
  if (role === "COMPANY") return "/company/jobs";
  if (role === "CANDIDATE") return "/candidate";
  return "/";
}
