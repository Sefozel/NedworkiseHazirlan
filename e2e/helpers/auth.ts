import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const E2E_COMPANY_EMAIL = "company-e2e@nedwork.local";
export const E2E_CANDIDATE_EMAIL = "candidate-e2e@nedwork.local";
export const E2E_ADMIN_EMAIL = "admin-e2e@nedwork.local";
export const E2E_PASSWORD = "Test123456!";

export const AUTH_DIR = path.join(process.cwd(), "playwright", ".auth");
export const COMPANY_AUTH_FILE = path.join(AUTH_DIR, "company.json");
export const CANDIDATE_AUTH_FILE = path.join(AUTH_DIR, "candidate.json");
export const ADMIN_AUTH_FILE = path.join(AUTH_DIR, "admin.json");
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3009";

export async function loginAsCompany(page: Page) {
  await login(page, E2E_COMPANY_EMAIL, E2E_PASSWORD, "/company/jobs");
  await expect(page).toHaveURL(/\/company\/jobs/);
  await expect(page.getByRole("heading", { name: "İlanlarım" })).toBeVisible();
}

export async function loginAsCandidate(page: Page) {
  await login(page, E2E_CANDIDATE_EMAIL, E2E_PASSWORD, "/candidate");
  await expect(page).toHaveURL(/\/candidate/);
  await expect(page.getByRole("heading", { name: /Aday paneli|Profil/ })).toBeVisible();
}

export async function loginAsAdmin(page: Page) {
  await login(page, E2E_ADMIN_EMAIL, E2E_PASSWORD, "/admin");
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByRole("heading", { name: "Operasyon dashboard’u" })).toBeVisible();
}

export async function logout(page: Page) {
  await page.goto("/auth/logout");
  await page.waitForURL(/\/auth\/login/);
}

export async function ensureCompanySession(page: Page) {
  await page.goto("/company/jobs");
  if (page.url().includes("/auth/login")) {
    await loginAsCompany(page);
    return;
  }
  await expect(page.getByRole("heading", { name: "İlanlarım" })).toBeVisible();
}

export async function ensureCandidateSession(page: Page) {
  await page.goto("/candidate");
  if (page.url().includes("/auth/login")) {
    await loginAsCandidate(page);
    return;
  }
  await expect(page.getByRole("heading", { name: /Aday paneli|Profil/ })).toBeVisible();
}

export async function saveStorageState(page: Page, filePath: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  await page.context().storageState({ path: filePath });
}

export async function newCompanyContext(browser: Browser) {
  return browser.newContext({ storageState: COMPANY_AUTH_FILE, baseURL: BASE_URL });
}

export async function newCandidateContext(browser: Browser) {
  return browser.newContext({ storageState: CANDIDATE_AUTH_FILE, baseURL: BASE_URL });
}

export async function newAdminContext(browser: Browser) {
  return browser.newContext({ storageState: ADMIN_AUTH_FILE, baseURL: BASE_URL });
}

async function login(page: Page, email: string, password: string, returnTo: string) {
  await page.goto(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
  await page.getByTestId("login-email-input").fill(email);
  await page.getByTestId("login-password-input").fill(password);
  await page.getByTestId("login-submit").click();
}
