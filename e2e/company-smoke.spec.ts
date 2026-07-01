import { test, expect } from "@playwright/test";
import { COMPANY_AUTH_FILE, ensureCompanySession } from "./helpers/auth";
import { expectNoTechnicalErrorLeak } from "./helpers/assertions";
import { createPublishedE2EJob, E2E_JOB_TEXT } from "./fixtures/job-analysis";

test.use({ storageState: COMPANY_AUTH_FILE });

test("company can create, select, and publish a deterministic e2e job", async ({ page }) => {
  await ensureCompanySession(page);

  await page.goto("/company/job-analysis");
  await expect(page.getByText("İlan Analizi").first()).toBeVisible();
  await page.getByRole("button", { name: /İlan metniyle hızlı başla/ }).click();
  await expect(page.getByTestId("job-analysis-textarea")).toBeVisible();
  await page.getByTestId("job-analysis-textarea").fill(E2E_JOB_TEXT);

  const published = await createPublishedE2EJob(page);
  expect(published.jobAnalysisId).toBeTruthy();
  expect(published.publicJobPath).toMatch(/^\/jobs\//);
  expect(published.publicApplyPath).toMatch(/\/apply$/);

  await page.goto("/company/jobs");
  await expect(page.getByText("Junior Full Stack Developer").first()).toBeVisible();
  await expectNoTechnicalErrorLeak(page);
});
