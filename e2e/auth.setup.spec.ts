import { test } from "@playwright/test";
import {
  ADMIN_AUTH_FILE,
  CANDIDATE_AUTH_FILE,
  COMPANY_AUTH_FILE,
  loginAsAdmin,
  loginAsCandidate,
  loginAsCompany,
  saveStorageState,
} from "./helpers/auth";

test("create admin, company and candidate storage states", async ({ browser }) => {
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await loginAsAdmin(adminPage);
  await saveStorageState(adminPage, ADMIN_AUTH_FILE);
  await adminContext.close();

  const companyContext = await browser.newContext();
  const companyPage = await companyContext.newPage();
  await loginAsCompany(companyPage);
  await saveStorageState(companyPage, COMPANY_AUTH_FILE);
  await companyContext.close();

  const candidateContext = await browser.newContext();
  const candidatePage = await candidateContext.newPage();
  await loginAsCandidate(candidatePage);
  await saveStorageState(candidatePage, CANDIDATE_AUTH_FILE);
  await candidateContext.close();
});
