import { expect, test } from "@playwright/test";
import {
  loginAsAdmin,
  loginAsCompany,
} from "./helpers/auth";
import { baseJobAnalysisPayload } from "./fixtures/job-analysis";

test("company job sector selector uses the profile default and supports accessible overrides", async ({
  page,
}, testInfo) => {
  await loginAsCompany(page);
  await page.goto("/company/job-analysis");
  await page.getByRole("button", { name: /Manuel form doldur/ }).click();

  const trigger = page.getByRole("combobox", { name: "Sektör seçin" });
  await expect(trigger).toContainText("Internal Tools");
  await expect(trigger).toHaveAttribute("aria-required", "true");

  await trigger.click();
  const search = page.getByLabel("Sektör kataloğunda ara");
  const dropdown = page.getByTestId("job-sector-dropdown");
  await expect(search).toBeFocused();
  const dropdownSurface = await dropdown.evaluate((element) => {
    const style = getComputedStyle(element);
    const colorParts = style.backgroundColor
      .match(/[\d.]+/g)
      ?.map(Number) ?? [];
    return {
      backgroundColor: style.backgroundColor,
      alpha: colorParts.length === 4 ? colorParts[3] : 1,
      overflow: style.overflow,
      zIndex: Number(style.zIndex),
    };
  });
  expect(dropdownSurface.backgroundColor).not.toBe("transparent");
  expect(dropdownSurface.alpha).toBe(1);
  expect(dropdownSurface.overflow).toBe("hidden");
  expect(dropdownSurface.zIndex).toBeGreaterThanOrEqual(50);

  const searchBackgroundAlpha = await search.evaluate((element) => {
    const colorParts = getComputedStyle(element)
      .backgroundColor.match(/[\d.]+/g)
      ?.map(Number) ?? [];
    return colorParts.length === 4 ? colorParts[3] : 1;
  });
  expect(searchBackgroundAlpha).toBe(1);

  const listbox = page.getByRole("listbox");
  const listSurface = await listbox.evaluate((element) => {
    const style = getComputedStyle(element);
    const colorParts = style.backgroundColor
      .match(/[\d.]+/g)
      ?.map(Number) ?? [];
    return {
      alpha: colorParts.length === 4 ? colorParts[3] : 1,
      scrollable: element.scrollHeight > element.clientHeight,
    };
  });
  expect(listSurface.alpha).toBe(1);
  expect(listSurface.scrollable).toBe(true);
  await listbox.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  expect(await listbox.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.screenshot({
    path: testInfo.outputPath("sector-dropdown-opaque.png"),
    fullPage: true,
  });

  const options = page.locator("[data-sector-option='true']");
  const optionLabels = await options.allTextContents();
  expect(optionLabels[0]).toContain("Internal Tools");
  expect(optionLabels[1]).toContain("Sektör adını kendiniz yazın");
  await expect(
    page.getByRole("option", { name: "Other", exact: true })
  ).toHaveCount(0);
  await expect(
    page.getByRole("option", { name: /Internal Tools/ })
  ).toHaveCount(1);

  await search.press("ArrowDown");
  expect(
    await page.evaluate(() => document.activeElement?.getAttribute("role"))
  ).toBe("option");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(search).toHaveCount(0);

  await trigger.click();
  await page
    .getByRole("option", { name: "Sektör adını kendiniz yazın" })
    .click();
  const customInput = page.getByLabel("Özel sektör adı");
  await customInput.fill("A");
  await page.getByRole("button", { name: "Kullan" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "en az 2 karakter" })
  ).toBeVisible();

  await customInput.fill("  Denizcilik   ve Liman Teknolojileri  ");
  await page.getByRole("button", { name: "Kullan" }).click();
  await expect(trigger).toContainText("Denizcilik ve Liman Teknolojileri");

  await trigger.click();
  await page.getByLabel("Sektör kataloğunda ara").fill("Siber Güvenlik");
  await page.getByRole("option", { name: "Cybersecurity" }).click();
  await expect(trigger).toContainText("Cybersecurity");
  await expect(
    page.getByText("NEDWORK sektör kataloğundan seçildi.")
  ).toBeVisible();

  const invalidCatalogResponse = await page.request.post(
    "/api/evaluation-plan",
    {
      data: {
        evaluationIntent: "balanced_evidence",
        sectorSelection: {
          source: "CATALOG",
          catalogId: "not_a_real_sector",
          label: "Client supplied label",
        },
      },
    }
  );
  expect(invalidCatalogResponse.status()).toBe(400);
  const invalidCatalogBody = await invalidCatalogResponse.json();
  expect(invalidCatalogBody.details).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ path: "sectorSelection.catalogId" }),
    ])
  );

  const customLabel =
    "Liman Operasyonları ve Deniz Taşımacılığı Teknolojileri";
  const customSelection = {
    source: "CUSTOM" as const,
    catalogId: null,
    label: customLabel,
  };
  const base = {
    ...baseJobAnalysisPayload(),
    jobTitle: `Custom Sector E2E ${Date.now()}`,
    sector: customLabel,
    sectorSelection: customSelection,
  };
  const planResponse = await page.request.post("/api/evaluation-plan", {
    data: {
      manual: true,
      approvedJobAnalysisId: "pending-job-analysis",
      evaluationIntent: base.evaluationIntent,
      jobTitle: base.jobTitle,
      roleFamily: base.roleFamily,
      specialization: null,
      seniority: base.seniority,
      sector: base.sector,
      sectorSelection: customSelection,
      productType: base.productType,
      targetUsers: base.targetUsers,
      realJobProblem: base.realBusinessProblems,
      responsibilities: base.firstMonthResponsibilities,
      coreSkills: base.mustHaveSkills,
      supportingSkills: base.techStack.filter(
        (skill) => !base.mustHaveSkills.includes(skill)
      ),
      preferredSkills: base.niceToHaveSkills,
    },
  });
  expect(planResponse.status()).toBe(200);
  const planBody = await planResponse.json();
  const draft = planBody.draft;
  const approvedEvaluationPlan = {
    schemaVersion: "approved-evaluation-plan-v1",
    catalogVersion: draft.catalogVersion,
    approvedJobAnalysisId: "pending-job-analysis",
    evaluationIntent: draft.evaluationIntent,
    measurementAreaIds: [
      "ui_component_behavior",
      "state_management",
      "responsive_accessibility",
      "api_service_behavior",
    ],
    customMeasurementAreas: [],
    priorityIds: [
      "correctness_quality",
      "validation_testing",
      "product_business_logic",
      "ux_accessibility",
    ],
    approachId: "code_review",
    customApproach: null,
    durationMinutes: 75,
    depth: draft.suggestedDepth,
    companyNotes: "Job sector E2E approval.",
    approvedBy: "E2E Company User",
    approvedAt: new Date().toISOString(),
    sourceAiPlanRunId: draft.planRunId,
    planInputHash: draft.inputHash,
  };
  const createResponse = await page.request.post("/api/job-analysis", {
    data: {
      ...base,
      aiEvaluationPlanDraft: draft,
      approvedEvaluationPlan,
    },
  });
  expect(createResponse.status()).toBe(200);
  expect((await createResponse.json()).ok).toBe(true);

  const expectStale = async (data: Record<string, unknown>) => {
    const response = await page.request.post("/api/job-analysis", { data });
    expect(response.status()).toBe(409);
    const responseText = await response.text();
    const responseBody = JSON.parse(responseText);
    expect(responseBody).toMatchObject({
      ok: false,
      code: "EVALUATION_PLAN_STALE",
      message:
        "İlan veya rol bilgileriniz değerlendirme planı oluşturulduktan sonra değişmiş. Planı yeniden oluşturup onaylayın.",
      retryable: true,
      requiredAction: "REGENERATE_EVALUATION_PLAN",
    });
    expect(responseBody.message).not.toMatch(/sektör değişti/i);
    expect(responseText).not.toMatch(/\b[a-f0-9]{64}\b/i);
    expect(responseText).not.toContain(draft.inputHash);
  };

  const changedCustomSelection = {
    source: "CUSTOM" as const,
    catalogId: null,
    label: "Denizcilik Yazılımları",
  };
  const changedCustomBase = {
    ...base,
    sector: changedCustomSelection.label,
    sectorSelection: changedCustomSelection,
  };
  await expectStale({
    ...changedCustomBase,
    aiEvaluationPlanDraft: draft,
    approvedEvaluationPlan,
  });
  await expectStale({
    ...base,
    roleFamily: "Backend",
    aiEvaluationPlanDraft: draft,
    approvedEvaluationPlan,
  });

  const regeneratedPlanResponse = await page.request.post(
    "/api/evaluation-plan",
    {
      data: {
        manual: true,
        approvedJobAnalysisId: "pending-job-analysis",
        evaluationIntent: changedCustomBase.evaluationIntent,
        jobTitle: changedCustomBase.jobTitle,
        roleFamily: changedCustomBase.roleFamily,
        specialization: null,
        seniority: changedCustomBase.seniority,
        sector: changedCustomBase.sector,
        sectorSelection: changedCustomSelection,
        productType: changedCustomBase.productType,
        targetUsers: changedCustomBase.targetUsers,
        realJobProblem: changedCustomBase.realBusinessProblems,
        responsibilities: changedCustomBase.firstMonthResponsibilities,
        coreSkills: changedCustomBase.mustHaveSkills,
        supportingSkills: changedCustomBase.techStack.filter(
          (skill) => !changedCustomBase.mustHaveSkills.includes(skill)
        ),
        preferredSkills: changedCustomBase.niceToHaveSkills,
      },
    }
  );
  expect(regeneratedPlanResponse.status()).toBe(200);
  const regeneratedDraft = (await regeneratedPlanResponse.json()).draft;
  const regeneratedApprovedPlan = {
    ...approvedEvaluationPlan,
    evaluationIntent: regeneratedDraft.evaluationIntent,
    sourceAiPlanRunId: regeneratedDraft.planRunId,
    planInputHash: regeneratedDraft.inputHash,
  };
  const regeneratedCreateResponse = await page.request.post(
    "/api/job-analysis",
    {
      data: {
        ...changedCustomBase,
        aiEvaluationPlanDraft: regeneratedDraft,
        approvedEvaluationPlan: regeneratedApprovedPlan,
      },
    }
  );
  expect(regeneratedCreateResponse.status()).toBe(200);
  expect((await regeneratedCreateResponse.json()).ok).toBe(true);
  await expectStale({
    ...base,
    seniority: "Senior",
    aiEvaluationPlanDraft: draft,
    approvedEvaluationPlan,
  });
  await expectStale({
    ...base,
    realBusinessProblems: "Farklı bir tenant eşleştirme problemi.",
    aiEvaluationPlanDraft: draft,
    approvedEvaluationPlan,
  });
  await expectStale({
    ...base,
    mustHaveSkills: [...base.mustHaveSkills, "GraphQL"],
    aiEvaluationPlanDraft: draft,
    approvedEvaluationPlan,
  });

  const catalogSelection = {
    source: "CATALOG" as const,
    catalogId: "logistics",
    label: "Logistics",
  };
  const catalogBase = {
    ...base,
    jobTitle: `${base.jobTitle} Catalog`,
    sector: catalogSelection.label,
    sectorSelection: catalogSelection,
  };
  const catalogPlanResponse = await page.request.post(
    "/api/evaluation-plan",
    {
      data: {
        manual: true,
        approvedJobAnalysisId: "pending-job-analysis",
        evaluationIntent: catalogBase.evaluationIntent,
        jobTitle: catalogBase.jobTitle,
        roleFamily: catalogBase.roleFamily,
        specialization: null,
        seniority: catalogBase.seniority,
        sector: catalogBase.sector,
        sectorSelection: catalogSelection,
        productType: catalogBase.productType,
        targetUsers: catalogBase.targetUsers,
        realJobProblem: catalogBase.realBusinessProblems,
        responsibilities: catalogBase.firstMonthResponsibilities,
        coreSkills: catalogBase.mustHaveSkills,
        supportingSkills: catalogBase.techStack.filter(
          (skill) => !catalogBase.mustHaveSkills.includes(skill)
        ),
        preferredSkills: catalogBase.niceToHaveSkills,
      },
    }
  );
  expect(catalogPlanResponse.status()).toBe(200);
  const catalogDraft = (await catalogPlanResponse.json()).draft;
  const catalogApprovedPlan = {
    ...approvedEvaluationPlan,
    evaluationIntent: catalogDraft.evaluationIntent,
    sourceAiPlanRunId: catalogDraft.planRunId,
    planInputHash: catalogDraft.inputHash,
  };
  const catalogStaleResponse = await page.request.post("/api/job-analysis", {
    data: {
      ...catalogBase,
      sector: "SaaS",
      sectorSelection: {
        source: "CATALOG",
        catalogId: "saas",
        label: "SaaS",
      },
      aiEvaluationPlanDraft: catalogDraft,
      approvedEvaluationPlan: catalogApprovedPlan,
    },
  });
  expect(catalogStaleResponse.status()).toBe(409);
  const catalogStaleBody = await catalogStaleResponse.json();
  expect(catalogStaleBody.code).toBe("EVALUATION_PLAN_STALE");
  expect(JSON.stringify(catalogStaleBody)).not.toMatch(/\b[a-f0-9]{64}\b/i);

  await page.goto("/company/job-analysis");
  await page.getByRole("button", { name: /Manuel form doldur/ }).click();
  await expect(
    page.getByRole("combobox", { name: "Sektör seçin" })
  ).toContainText("Internal Tools");

  await page.goto("/company/job-analyses");
  await expect(page.getByText(base.jobTitle).first()).toBeVisible();
  await expect(page.getByText(customLabel).first()).toBeVisible();
});

test("sector dropdown stays opaque and inside a mobile viewport", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsCompany(page);
  await page.goto("/company/job-analysis");
  await page.getByRole("button", { name: /Manuel form doldur/ }).click();
  await page.getByRole("combobox", { name: "Sektör seçin" }).click();

  const dropdown = page.getByTestId("job-sector-dropdown");
  const box = await dropdown.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(
    await dropdown.evaluate((element) => {
      const colorParts = getComputedStyle(element)
        .backgroundColor.match(/[\d.]+/g)
        ?.map(Number) ?? [];
      return colorParts.length === 4 ? colorParts[3] : 1;
    })
  ).toBe(1);
  await page.screenshot({
    path: testInfo.outputPath("sector-dropdown-mobile-opaque.png"),
    fullPage: true,
  });
});

test("sector insights is hidden from company users", async ({ page }) => {
  await loginAsCompany(page);
  const response = await page.goto("/admin/sector-insights");
  expect(response?.status()).toBe(404);
});

test("sector insights is admin-only and read-only", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/admin/sector-insights");
  await expect(
    page.getByRole("heading", { name: "Sektör Girdileri" })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /kataloğa ekle/i })
  ).toHaveCount(0);
});
