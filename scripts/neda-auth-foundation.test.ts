import assert from "node:assert/strict";
import {
  ensureCompanyJobAccessForRoute,
} from "@/lib/auth/guards";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { hashSessionToken } from "@/lib/auth/session";
import { isSafeInternalPath, normalizeEmail, roleHomePath } from "@/lib/auth/types";

async function main() {
  const passwordHash = await hashPassword("CorrectHorse123");
  assert.equal(await verifyPassword("CorrectHorse123", passwordHash), true);
  assert.equal(await verifyPassword("wrong-password", passwordHash), false);
  assert.notEqual(passwordHash, "CorrectHorse123");

  const tokenHash = hashSessionToken("session-token");
  assert.equal(tokenHash, hashSessionToken("session-token"));
  assert.notEqual(tokenHash, "session-token");

  assert.equal(normalizeEmail("  Test@Neda.Local "), "test@neda.local");
  assert.equal(isSafeInternalPath("/company/jobs"), true);
  assert.equal(isSafeInternalPath("https://evil.example"), false);
  assert.equal(isSafeInternalPath("//evil.example"), false);
  assert.equal(roleHomePath("ADMIN"), "/admin");
  assert.equal(roleHomePath("COMPANY"), "/company/jobs");
  assert.equal(roleHomePath("CANDIDATE"), "/candidate");

  const adminAccess = await ensureCompanyJobAccessForRoute("any-job", null);
  assert.equal(adminAccess, null);

  console.log("Auth foundation helper tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
