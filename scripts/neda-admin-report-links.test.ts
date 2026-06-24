import assert from "node:assert/strict";
import { buildCandidateReportViewHref } from "../components/company/report/candidate-report-redesign";

const adminBaseHref = "/admin/applications/app_123";
assert.equal(
  buildCandidateReportViewHref(adminBaseHref, "technical"),
  "/admin/applications/app_123?view=technical",
  "admin technical view should stay on the admin application route"
);
assert.equal(
  buildCandidateReportViewHref(adminBaseHref, "summary"),
  "/admin/applications/app_123",
  "admin summary view should stay on the admin application route"
);
assert.ok(
  !buildCandidateReportViewHref(adminBaseHref, "technical").startsWith(
    "/company/candidate"
  ),
  "admin technical view must never fall back to the legacy company candidate route"
);

const companyBaseHref = "/company/jobs/job_123/applications/app_123";
assert.equal(
  buildCandidateReportViewHref(companyBaseHref, "technical"),
  "/company/jobs/job_123/applications/app_123?view=technical",
  "company technical view should stay on the job-scoped report route"
);
assert.equal(
  buildCandidateReportViewHref(companyBaseHref, "summary"),
  "/company/jobs/job_123/applications/app_123",
  "company summary view should stay on the job-scoped report route"
);

const legacyCompanyBaseHref = "/company/candidate/app_123";
assert.equal(
  buildCandidateReportViewHref(legacyCompanyBaseHref, "technical"),
  "/company/candidate/app_123?view=technical",
  "legacy company candidate technical view should remain available as fallback"
);
assert.equal(
  buildCandidateReportViewHref(legacyCompanyBaseHref, "summary"),
  "/company/candidate/app_123",
  "legacy company candidate summary view should remain available as fallback"
);

console.log("NEDA admin report link tests passed.");
