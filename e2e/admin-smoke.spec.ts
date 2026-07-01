import { expect, test } from "@playwright/test";
import {
  newAdminContext,
  newCandidateContext,
  newCompanyContext,
} from "./helpers/auth";

test("admin dashboard, accounts and AI pages load", async ({ browser }) => {
  const context = await newAdminContext(browser);
  const page = await context.newPage();

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Operasyon dashboard’u" })).toBeVisible();
  await expect(page.getByText("Toplam firma")).toBeVisible();

  await page.goto("/admin/accounts/companies");
  await expect(page.getByRole("heading", { name: "Firma hesapları" })).toBeVisible();
  await expect(page.getByText("NEDWORK E2E Company")).toBeVisible();

  await page.goto("/admin/accounts/candidates");
  await expect(page.getByRole("heading", { name: "Aday hesapları" })).toBeVisible();
  await expect(page.getByText("E2E Candidate")).toBeVisible();

  await page.goto("/admin/ai/prompts");
  await expect(page.getByRole("heading", { name: "AI prompt ve model registry" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Job Intelligence", exact: true })).toBeVisible();
  await expect(page.getByText(/sk-/)).toHaveCount(0);
  await expect(page.getByText(/OPENAI_API_KEY/)).toHaveCount(0);

  await page.goto("/admin/ai/operations");
  await expect(page.getByRole("heading", { name: "AI operasyonları" })).toBeVisible();

  await page.goto("/admin/evaluations");
  await expect(page.getByRole("heading", { name: "Değerlendirme JSON merkezi" })).toBeVisible();

  await context.close();
});

test("company and candidate users cannot access admin", async ({ browser }) => {
  const companyContext = await newCompanyContext(browser);
  const companyPage = await companyContext.newPage();
  const companyResponse = await companyPage.goto("/admin");
  expect(companyResponse?.status()).toBe(404);
  await expect(companyPage.getByRole("heading", { name: "Operasyon dashboard’u" })).toHaveCount(0);
  await companyContext.close();

  const candidateContext = await newCandidateContext(browser);
  const candidatePage = await candidateContext.newPage();
  const candidateResponse = await candidatePage.goto("/admin");
  expect(candidateResponse?.status()).toBe(404);
  await expect(candidatePage.getByRole("heading", { name: "Operasyon dashboard’u" })).toHaveCount(0);
  await candidateContext.close();
});
