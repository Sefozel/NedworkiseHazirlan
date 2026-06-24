import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

function source(path: string) {
  return readFileSync(path, "utf8");
}

function assertRoutesAndNavigation() {
  assert.ok(
    existsSync("app/company/jobs/[jobAnalysisId]/page.tsx"),
    "Job detail route should exist"
  );
  assert.ok(
    existsSync("app/company/jobs/[jobAnalysisId]/applications/page.tsx"),
    "Applications subroute should exist"
  );
  assert.ok(
    existsSync("components/company/jobs/job-workspace-header.tsx"),
    "Workspace header component should exist"
  );

  const jobsList = source("app/company/jobs/page.tsx");
  const reportPage = source(
    "app/company/jobs/[jobAnalysisId]/applications/[applicationId]/page.tsx"
  );
  const header = source("components/company/jobs/job-workspace-header.tsx");

  assert.ok(
    jobsList.includes("/applications"),
    "Jobs list should link to the applications subroute"
  );
  assert.ok(
    !jobsList.includes("#applications"),
    "Jobs list should no longer generate #applications links"
  );
  assert.ok(
    !reportPage.includes("#applications"),
    "Candidate report back link should no longer use #applications"
  );
  assert.ok(header.includes('aria-current={active ? "page" : undefined}'));
  assert.ok(header.includes("Başvurular ("));
}

function assertDetailPageSeparation() {
  const detail = source("app/company/jobs/[jobAnalysisId]/page.tsx");

  assert.ok(detail.includes("JobWorkspaceHeader"));
  assert.ok(detail.includes('activeTab="detail"'));
  assert.ok(detail.includes("NEDA Değerlendirme Planı"));
  assert.ok(detail.includes("Senaryo ayrıntısını gör"));
  assert.ok(detail.includes("Başvuruları gör"));
  assert.ok(
    !detail.includes("getApplicationsForJob"),
    "Job detail page should not fetch applications"
  );
  assert.ok(!detail.includes("<table"), "Job detail page should not render a candidate table");
  assert.ok(!detail.includes("Ortalama overall"));
  assert.ok(!detail.includes("English module"));
  assert.ok(!detail.includes("NEDA Senaryo Paketi"));
}

function assertApplicationsPageFocus() {
  const applications = source("app/company/jobs/[jobAnalysisId]/applications/page.tsx");

  assert.ok(applications.includes("getCompanyJobApplicationsWorkspace"));
  assert.ok(applications.includes('activeTab="applications"'));
  assert.ok(applications.includes("Görüşme kararı"));
  assert.ok(applications.includes("Kanıt güveni"));
  assert.ok(applications.includes("Öne çıkan sinyaller"));
  assert.ok(applications.includes("Raporu aç"));
  assert.ok(applications.includes("decision"));
  assert.ok(applications.includes("evidence"));
  assert.ok(applications.includes("highest-fit"));
  assert.ok(applications.includes("lowest-fit"));
  assert.ok(!applications.includes("PublicationPanel"));
  assert.ok(!applications.includes("NEDA Değerlendirme Planı"));
  assert.ok(!applications.includes("Gerçek iş problemi"));
  assert.ok(!applications.includes("Başarı beklentisi"));
}

function assertDataHelperAndCopy() {
  const db = source("lib/company-jobs-db.ts");
  const detail = source("app/company/jobs/[jobAnalysisId]/page.tsx");
  const applications = source("app/company/jobs/[jobAnalysisId]/applications/page.tsx");
  const changedUi = [detail, applications, source("components/company/jobs/publication-panel.tsx")].join(
    "\n"
  );

  assert.ok(db.includes("getCompanyJobApplicationsWorkspace"));
  assert.ok(
    db.includes("companyProfileId: scope.companyProfileId"),
    "Applications workspace helper should preserve tenant scope"
  );
  assert.ok(!changedUi.includes("canonical"));
  assert.ok(!changedUi.includes("snapshot"));
  assert.ok(!changedUi.includes("ScenarioPackage"));
  assert.ok(!changedUi.includes("resolver"));
  assert.ok(!changedUi.includes("English Module"));
}

assertRoutesAndNavigation();
assertDetailPageSeparation();
assertApplicationsPageFocus();
assertDataHelperAndCopy();

console.log("Company job workspace separation tests passed.");
