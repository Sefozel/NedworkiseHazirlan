import { test, expect } from "@playwright/test";
import {
  newCandidateContext,
  newCompanyContext,
} from "./helpers/auth";
import { expectNoTechnicalErrorLeak } from "./helpers/assertions";
import { createPublishedE2EJob } from "./fixtures/job-analysis";

test("company and candidate sessions stay isolated in separate contexts", async ({
  browser,
}) => {
  const companyContext = await newCompanyContext(browser);
  const companyPage = await companyContext.newPage();
  const published = await createPublishedE2EJob(companyPage);
  await companyPage.goto("/company/jobs");
  await expect(companyPage.getByText("İlanlarım").first()).toBeVisible();

  const candidateContext = await newCandidateContext(browser);
  const candidatePage = await candidateContext.newPage();
  await candidatePage.goto(published.publicApplyPath);
  await expect(candidatePage.getByText("Teknik başvuru").first()).toBeVisible();
  await expect(candidatePage.getByText("E2E Candidate").or(candidatePage.getByText("Aday paneli")).first()).toBeVisible();
  await expectNoTechnicalErrorLeak(candidatePage);

  await companyContext.close();
  await candidateContext.close();
});
