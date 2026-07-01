import { test, expect } from "@playwright/test";
import {
  CANDIDATE_AUTH_FILE,
  COMPANY_AUTH_FILE,
  newCompanyContext,
} from "./helpers/auth";
import { expectNoTechnicalErrorLeak } from "./helpers/assertions";
import { createPublishedE2EJob } from "./fixtures/job-analysis";

test.use({ storageState: CANDIDATE_AUTH_FILE });

test("candidate can open a published e2e job and scenario work pack", async ({
  browser,
  page,
}) => {
  const companyContext = await newCompanyContext(browser);
  const companyPage = await companyContext.newPage();
  const published = await createPublishedE2EJob(companyPage);
  await companyContext.close();

  await page.goto(published.publicJobPath);
  await expect(page.getByText("Junior Full Stack Developer").first()).toBeVisible();
  await expect(page.getByText("Teknik senaryo").first()).toBeVisible();
  await expect(page.getByText("İç operasyon paneli geliştirme").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Müşteri vakası");
  await expect(page.getByTestId("candidate-start-application").first()).toBeVisible();
  await expectNoTechnicalErrorLeak(page);

  await page.getByTestId("candidate-start-application").first().click();
  await expect(page).toHaveURL(new RegExp(`${published.jobAnalysisId}/apply`));
  await expect(page.getByText("Teknik başvuru").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/answer key|evaluator pack/i);

  await page.getByPlaceholder(/0555/).fill("0555 111 22 33");
  await page.locator("select").selectOption("Junior");
  await page.getByRole("button", { name: /Devam/ }).click();
  await page.getByRole("button", { name: /Devam/ }).click();
  await expect(page.getByTestId("scenario-work-pack").first()).toBeVisible();
  await expect(page.getByText("Araç tüketim çalışma paketi").first()).toBeVisible();
  await expect(page.getByTestId("answer-section-card").first()).toBeVisible();
  await page.getByTestId("answer-section-card").first().click();
  await expect(page.getByTestId("answer-modal")).toBeVisible();
  await expect(page.getByTestId("answer-save-draft")).toBeVisible();
  await expect(page.getByTestId("answer-code-editor").or(page.getByTestId("answer-sql-editor")).first()).toBeVisible();
  await page.getByTestId("answer-save-draft").click();
  await expectNoTechnicalErrorLeak(page);
});
