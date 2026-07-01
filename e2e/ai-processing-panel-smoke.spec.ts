import { expect, test } from "@playwright/test";
import { newCompanyContext } from "./helpers/auth";

test("job analysis import shows inline AI processing panel and cleans up on navigation", async ({ browser }) => {
  const context = await newCompanyContext(browser);
  const page = await context.newPage();

  await page.route("**/api/job-analysis/import", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        error: "AI processing panel smoke response",
      }),
    });
  });

  await page.goto("/company/job-analysis");
  await page.getByRole("button", { name: "İlan metniyle hızlı başla" }).click();
  await page.getByTestId("job-analysis-textarea").fill(
    "Full Stack Developer role for React, Node.js and REST API feature development."
  );
  await page.getByRole("button", { name: "NEDA ile analiz et" }).click();

  const overlay = page.locator(
    '[data-neda-ai-processing-overlay="job_analysis"]'
  );
  await expect(overlay).toBeVisible();

  const panel = overlay.locator('[data-ai-processing-scope="job_analysis"]');
  await expect(panel).toBeVisible();
  await expect(panel.getByText("NEDA ilanınızı analiz ediyor")).toBeVisible();
  await expect(panel.getByText(/OpenAI|cache|schema|fallback|API key/i)).toHaveCount(0);

  await page.goto("/company");
  await expect(
    page.locator('[data-neda-ai-processing-overlay="job_analysis"]')
  ).toHaveCount(0);

  await context.close();
});
