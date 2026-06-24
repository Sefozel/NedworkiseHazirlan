import type { RoleIntelligenceMode } from "@/lib/role-intelligence/types";

export function getRoleIntelligenceMode(
  env: Record<string, string | undefined> = process.env
): RoleIntelligenceMode {
  const raw = env.ROLE_INTELLIGENCE_MODE?.trim().toLowerCase();
  if (raw === "off" || raw === "shadow" || raw === "assist") return raw;
  return env.NODE_ENV === "production" ? "shadow" : "assist";
}

export function isRoleIntelligenceEnabled(mode = getRoleIntelligenceMode()) {
  return mode !== "off";
}
