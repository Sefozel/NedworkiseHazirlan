import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildPublicJobPostingStructuredData,
  getPublicJobDetail,
} from "../lib/public-jobs";
import { prisma } from "../lib/prisma";

const created = {
  companies: [] as string[],
  analyses: [] as string[],
  packages: [] as string[],
};

function source(path: string) {
  return readFileSync(path, "utf8");
}

function compact(value: string) {
  return value.replace(/\s+/g, " ");
}

async function createCompany() {
  const suffix = `${Date.now()}-${Math.random()}`;
  const company = await prisma.companyProfile.create({
    data: {
      companyName: `Public Polish Test ${suffix}`,
      sector: "Other",
      productType: "Online sigorta pazaryeri",
      targetUsers: "Online sigorta pazaryeri",
      companyDescription:
        "Sigorta satın alma ve operasyon süreçlerini dijitalleştiren bir ekip. Adaylar hızlı öğrenme ve sahiplenme gerektiren ürün problemleriyle çalışır.",
      realBusinessProblems:
        "Operasyon ekipleri kritik müşteri akışlarında veri tutarlılığını ve servis sağlığını korumak ister.",
    },
  });
  created.companies.push(company.id);
  return company;
}

async function createPublishedJob({
  companyProfileId,
  title,
  englishModuleEnabled = false,
  englishScoreImpact = "REPORT_ONLY",
  voiceInterviewLanguageMode = "TURKISH",
  successDefinition =
    "Başarı, üretim etkisini doğru önceliklendirmek ve çözümü anlaşılır biçimde açıklamakla görünür.",
  practicalHiringInfoJson = {},
}: {
  companyProfileId: string;
  title: string;
  englishModuleEnabled?: boolean;
  englishScoreImpact?: string;
  voiceInterviewLanguageMode?: string;
  successDefinition?: string;
  practicalHiringInfoJson?: Record<string, unknown>;
}) {
  const job = await prisma.jobAnalysis.create({
    data: {
      companyProfileId,
      jobTitle: title,
      roleFamily: "Database",
      seniority: "Junior",
      jobPostText:
        "Veritabanı sürekliliği, operasyonel görünürlük ve güvenilir servis deneyimi için çalışan junior rol.",
      firstMonthResponsibilities:
        "- Monitoring, availability ve capacity metriklerini takip eder.\n- Backup/recovery süreçlerinde troubleshooting yapar.\n- Monitoring, availability ve capacity metriklerini takip eder.",
      successDefinition,
      techStack: JSON.stringify(["PostgreSQL", "Patoni", "Patoni", "HAProxy"]),
      mustHaveSkills: JSON.stringify([
        "Performance troubleshooting",
        "HA/clustering concepts",
        "Performance troubleshooting",
        "",
      ]),
      niceToHaveSkills: JSON.stringify([
        "Oracle Database administration basics",
      ]),
      criticalSkillAreas: JSON.stringify(["Operasyonel görünürlük"]),
      evaluationPriorities: JSON.stringify(["Güvenilirlik"]),
      analysisDepth: "Hızlı Analiz",
      candidateTimeLimit: "18 dakika",
      scenarioPreference: "Operasyonel incident incelemesi",
      practicalHiringInfoJson: JSON.stringify(practicalHiringInfoJson),
      analysisOutputJson: "{}",
      scenarioBriefJson: JSON.stringify({
        sector: "Other",
        recommendedScenarioType: "Operasyonel incident incelemesi",
        problemContext: [
          "Monitoring, availability ve capacity metriklerini takip eder.",
          "NEDA senaryo odak notu: strong signal ve rubric burada kalmalı.",
          "Üretim veritabanında erişim gecikmesi ve kapasite baskısını kullanıcı etkisiyle ilişkilendirir.",
        ],
      }),
      englishModuleEnabled,
      englishAssessmentMode: englishModuleEnabled ? "active" : "disabled",
      englishScoreImpact,
      voiceInterviewLanguageMode,
      publicationStatus: "PUBLISHED",
      publishedAt: new Date(),
    },
  });
  created.analyses.push(job.id);

  const pkg = await prisma.scenarioPackage.create({
    data: {
      jobAnalysisId: job.id,
      sourceScenarioSuggestionId: `public-polish-suggestion-${Date.now()}-${Math.random()}`,
      status: "PUBLISHED",
      title: "Veritabanı erişim gecikmesi vaka incelemesi",
      variant: "A",
      scenarioType: "Operasyonel incident incelemesi",
      difficulty: "Junior",
      estimatedDurationMinutes: 18,
      companyContext: "Dijital sigorta operasyonu",
      problemContext: "Veritabanı erişim gecikmesi",
      reportedProblemJson: JSON.stringify(["Erişim gecikmesi"]),
      candidateTask: "İlk kontrol edeceğin yerleri açıkla.",
      answerFieldsJson: JSON.stringify(["Problem analizi"]),
      measuredSkillAreasJson: JSON.stringify(["Operasyonel görünürlük"]),
      testedSkillsJson: JSON.stringify(["PostgreSQL"]),
      supportingSkillsJson: JSON.stringify(["Grafana"]),
      expectedStrongSignalsJson: JSON.stringify([]),
      weakSignalsJson: JSON.stringify([]),
      followUpQuestionsJson: JSON.stringify([]),
      rubricProfile: "junior",
      companyExplanation: "Public polish test",
      publishedAt: new Date(),
    },
  });
  created.packages.push(pkg.id);
  return job;
}

async function assertViewModelPolish() {
  const company = await createCompany();
  const minimalConditionsJob = await createPublishedJob({
    companyProfileId: company.id,
    title: "Junior Database Administrator",
    practicalHiringInfoJson: {
      workModel: "Belirsiz / görüşmede netleşsin",
      salaryVisible: false,
      salaryMin: 45000,
      salaryMax: 55000,
      salaryCurrency: "TRY",
    },
  });
  const richConditionsJob = await createPublishedJob({
    companyProfileId: company.id,
    title: "Junior Database Administrator Remote",
    englishModuleEnabled: true,
    englishScoreImpact: "OVERALL_5",
    voiceInterviewLanguageMode: "TURKISH_PLUS_ONE_ENGLISH",
    successDefinition: "",
    practicalHiringInfoJson: {
      location: "İstanbul",
      workModel: "Remote",
      salaryVisible: true,
      salaryMin: 50000,
      salaryMax: 65000,
      salaryCurrency: "TRY",
      startDateType: "Hemen",
      onCallExpectation: "Var",
    },
  });

  const minimalDetail = await getPublicJobDetail(minimalConditionsJob.id);
  assert.ok(minimalDetail, "Published public detail should resolve");
  assert.equal(minimalDetail.companyDescription?.includes("Sigorta"), true);
  assert.equal(minimalDetail.company.sector, null);
  assert.equal(minimalDetail.companySignals.length, 1);
  assert.equal(minimalDetail.companySignals[0], "Online sigorta pazaryeri");

  assert.deepEqual(minimalDetail.responsibilities, [
    "İzleme, erişilebilirlik ve kapasite metriklerini takip eder.",
    "Yedekleme ve kurtarma süreçlerinde sorun inceleme yapar.",
  ]);
  assert.ok(
    minimalDetail.realBusinessProblem.includes("Veritabanı erişim gecikmesi"),
    "Selected scenario problem should be the public real problem"
  );
  assert.ok(
    !/NEDA senaryo odak notu|strong signal|rubric/i.test(
      minimalDetail.realBusinessProblem
    ),
    "Internal scenario notes should not be public"
  );
  assert.ok(
    !minimalDetail.realBusinessProblem.includes("İzleme, erişilebilirlik"),
    "Real problem should not repeat responsibility lines"
  );

  assert.deepEqual(minimalDetail.mustHaveSkills, [
    "Performans sorunlarını inceleme",
    "HA ve cluster temelleri",
  ]);
  assert.deepEqual(minimalDetail.niceToHaveSkills, [
    "Oracle Database yönetim temelleri",
  ]);
  assert.deepEqual(minimalDetail.techStack, [
    "PostgreSQL",
    "Patroni",
    "HAProxy",
  ]);
  assert.equal(
    minimalDetail.conditions.length,
    0,
    "Only seniority/hidden salary should not render work conditions"
  );
  assert.ok(
    !minimalDetail.applicationSteps.some((step) => /İngilizce/.test(step)),
    "English step should be hidden when disabled"
  );
  assert.ok(
    minimalDetail.applicationNeeds.includes("Varsa proje veya GitHub bağlantın")
  );

  const structuredHiddenSalary =
    buildPublicJobPostingStructuredData(minimalDetail);
  assert.ok(
    structuredHiddenSalary && !("baseSalary" in structuredHiddenSalary),
    "Hidden salary should not enter JobPosting JSON-LD"
  );

  const richDetail = await getPublicJobDetail(richConditionsJob.id);
  assert.ok(richDetail, "Second published public detail should resolve");
  assert.equal(richDetail.successDefinition, "");
  assert.deepEqual(
    richDetail.conditions.map((item) => item.label),
    [
      "Lokasyon",
      "Çalışma modeli",
      "Maaş aralığı",
      "Başlama tarihi",
      "Mesai dışı nöbet / alarm sorumluluğu",
    ]
  );
  assert.ok(
    richDetail.applicationSteps.includes(
      "Kısa İngilizce değerlendirmeyi tamamla"
    )
  );
  assert.ok(richDetail.applicationNeeds.includes("Kısa İngilizce yanıtın"));
  assert.equal(richDetail.scenarioType, "Operasyonel vaka incelemesi");
  const structuredPublicSalary = buildPublicJobPostingStructuredData(richDetail);
  assert.ok(
    structuredPublicSalary && "baseSalary" in structuredPublicSalary,
    "Public salary should enter JobPosting JSON-LD"
  );
}

function assertStaticPolish() {
  const page = source("app/jobs/[jobAnalysisId]/page.tsx");
  const compactPage = compact(page);
  const publicJobs = source("lib/public-jobs.ts");
  const skillGroup = source("components/candidate/public-job-skill-group.tsx");
  assert.ok(page.includes("lg:sticky lg:top-24"));
  assert.ok(page.includes("Yaklaşık süre"));
  assert.ok(page.includes("Değerlendirme"));
  assert.ok(publicJobs.includes("Role özel değerlendirmeyi tamamla"));
  assert.ok(compactPage.includes("Tek bir puan yerine"));
  assert.ok(!page.includes("Skorlar tek başına"));
  assert.ok(!page.includes("Belirtilmedi"));
  assert.ok(skillGroup.includes("aria-expanded={expanded}"));
  assert.ok(skillGroup.includes("Daha az göster"));
  assert.ok(skillGroup.includes("initialLimit"));
}

async function main() {
  assertStaticPolish();
  try {
    await assertViewModelPolish();
    console.log("Public job detail content polish tests passed.");
  } finally {
    await prisma.scenarioPackage.deleteMany({
      where: { id: { in: created.packages } },
    });
    await prisma.jobAnalysis.deleteMany({
      where: { id: { in: created.analyses } },
    });
    await prisma.companyProfile.deleteMany({
      where: { id: { in: created.companies } },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
