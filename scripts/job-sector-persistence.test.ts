import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { buildJobAnalysis, jobAnalysisInputSchema } from "../lib/job-analysis";
import { buildJobAnalysisCreateData } from "../lib/job-analysis-create-data";
import {
  buildCatalogJobSectorSelection,
  buildCustomJobSectorSelection,
  buildJobSectorSelectionFromCompanyProfile,
  resolvePersistedJobSectorSelection,
} from "../lib/job-sector-selection";
import { SECTOR_CATALOG } from "../lib/sector-catalog";

async function main() {
  const repositoryRoot = resolve(process.cwd());
  const realDevDb = resolve(repositoryRoot, "prisma/dev.db");
  const temporaryDirectory = mkdtempSync(
    resolve(tmpdir(), "neda-job-sector-persistence-")
  );
  const temporaryDb = resolve(temporaryDirectory, "sector-test.db");
  const temporaryDatabaseUrl = `file:${temporaryDb}`;
  assertSafeWriteTarget(temporaryDatabaseUrl, realDevDb);

  try {
    applyMigrationSql(repositoryRoot, temporaryDb);
    process.env.DATABASE_URL = temporaryDatabaseUrl;
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();

    try {
      const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
        'PRAGMA table_info("JobAnalysis")'
      );
      const columnNames = new Set(columns.map((column) => column.name));
      for (const name of [
        "sectorCatalogId",
        "sectorLabel",
        "sectorSource",
        "sectorNormalized",
      ]) {
        assert.equal(columnNames.has(name), true, `Missing migration column: ${name}`);
      }
      const indexes = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
        'PRAGMA index_list("JobAnalysis")'
      );
      const indexNames = new Set(indexes.map((index) => index.name));
      for (const name of [
        "JobAnalysis_sectorCatalogId_idx",
        "JobAnalysis_sectorSource_idx",
        "JobAnalysis_sectorNormalized_idx",
      ]) {
        assert.equal(indexNames.has(name), true, `Missing migration index: ${name}`);
      }

      const company = await prisma.companyProfile.create({
        data: {
          companyName: "Sector Persistence Test Company",
          sector: "Lojistik",
          productType: "Operasyon platformu",
          targetUsers: "Operasyon ekipleri",
          companyDescription: "Lojistik süreçleri için ürün geliştirir.",
          realBusinessProblems: "Kayıt eşleştirme sorunları.",
        },
      });

      const profileSelection = buildJobSectorSelectionFromCompanyProfile(
        company.sector
      );
      assert.ok(profileSelection);
      const profileJob = await createJob(prisma, company.id, {
        jobTitle: "Profile Sector Job",
        sector: profileSelection.label,
        sectorSelection: profileSelection,
      });

      const customResult = buildCustomJobSectorSelection(
        "Denizcilik ve Liman Teknolojileri"
      );
      assert.equal(customResult.ok, true);
      if (!customResult.ok) throw new Error("Custom sector fixture is invalid");
      const catalogSizeBefore = SECTOR_CATALOG.length;
      const customJob = await createJob(prisma, company.id, {
        jobTitle: "Custom Sector Job",
        sector: customResult.selection.label,
        sectorSelection: customResult.selection,
      });
      assert.equal(SECTOR_CATALOG.length, catalogSizeBefore);
      assert.equal(
        SECTOR_CATALOG.some(
          (item) => item.label === customResult.selection.label
        ),
        false
      );

      const catalogSelection = buildCatalogJobSectorSelection("cybersecurity");
      assert.ok(catalogSelection);
      const catalogJob = await createJob(prisma, company.id, {
        jobTitle: "Catalog Sector Job",
        sector: "Client supplied fake label",
        sectorSelection: catalogSelection,
      });

      const companyBeforeProfileChange = await prisma.companyProfile.findUniqueOrThrow({
        where: { id: company.id },
      });
      assert.equal(
        companyBeforeProfileChange.sector,
        "Lojistik",
        "Creating job-specific sectors must not update CompanyProfile.sector."
      );

      await prisma.companyProfile.update({
        where: { id: company.id },
        data: { sector: "Fintech" },
      });
      const persistedRows = await prisma.jobAnalysis.findMany({
        where: { id: { in: [profileJob.id, customJob.id, catalogJob.id] } },
        include: { companyProfile: true },
      });
      const byId = new Map(persistedRows.map((row) => [row.id, row]));
      assert.deepEqual(resolvePersistedJobSectorSelection(byId.get(profileJob.id)!), {
        source: "COMPANY_PROFILE",
        catalogId: "logistics",
        label: "Lojistik",
      });
      assert.deepEqual(resolvePersistedJobSectorSelection(byId.get(customJob.id)!), {
        source: "CUSTOM",
        catalogId: null,
        label: "Denizcilik ve Liman Teknolojileri",
      });
      assert.deepEqual(resolvePersistedJobSectorSelection(byId.get(catalogJob.id)!), {
        source: "CATALOG",
        catalogId: "cybersecurity",
        label: "Cybersecurity",
      });

      const customRow = byId.get(customJob.id)!;
      assert.equal(customRow.sectorLabel, "Denizcilik ve Liman Teknolojileri");
      assert.equal(customRow.sectorSource, "CUSTOM");
      assert.equal(
        customRow.sectorNormalized,
        "denizcilik ve liman teknolojileri"
      );
      const customDraft = JSON.parse(customRow.draftInputJson) as Record<
        string,
        unknown
      >;
      const customBrief = JSON.parse(customRow.scenarioBriefJson) as Record<
        string,
        unknown
      >;
      assert.deepEqual(customDraft.sectorSelection, customResult.selection);
      assert.deepEqual(customBrief.sectorSelection, customResult.selection);

      await prisma.jobAnalysis.update({
        where: { id: catalogJob.id },
        data: buildJobData(company.id, {
          jobTitle: "Catalog To Custom Sector Job",
          sector: customResult.selection.label,
          sectorSelection: customResult.selection,
        }),
      });
      const convertedRow = await prisma.jobAnalysis.findUniqueOrThrow({
        where: { id: catalogJob.id },
      });
      assert.equal(
        convertedRow.sectorCatalogId,
        null,
        "Changing a catalog draft to custom must clear the previous catalog ID."
      );
      assert.equal(convertedRow.sectorSource, "CUSTOM");

      const beforeInvalid = await prisma.jobAnalysis.count();
      const invalid = buildCustomJobSectorSelection(" ");
      assert.equal(invalid.ok, false);
      const afterInvalid = await prisma.jobAnalysis.count();
      assert.equal(
        afterInvalid,
        beforeInvalid,
        "Invalid sector validation must not leave a partial JobAnalysis row."
      );
    } finally {
      await prisma.$disconnect();
    }
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }

  console.log("job-sector-persistence.test.ts PASS");
}

async function createJob(
  prisma: {
    jobAnalysis: {
      create(args: { data: ReturnType<typeof buildJobAnalysisCreateData> }): Promise<{
        id: string;
      }>;
    };
  },
  companyProfileId: string,
  overrides: {
    jobTitle: string;
    sector: string;
    sectorSelection: NonNullable<
      ReturnType<typeof buildJobSectorSelectionFromCompanyProfile>
    >;
  }
) {
  return prisma.jobAnalysis.create({
    data: buildJobData(companyProfileId, overrides),
  });
}

function buildJobData(
  companyProfileId: string,
  overrides: {
    jobTitle: string;
    sector: string;
    sectorSelection: NonNullable<
      ReturnType<typeof buildJobSectorSelectionFromCompanyProfile>
    >;
  }
) {
  const input = jobAnalysisInputSchema.parse({
    companyName: "Sector Persistence Test Company",
    sector: overrides.sector,
    sectorSelection: overrides.sectorSelection,
    productType: "Operasyon platformu",
    targetUsers: "Operasyon ekipleri",
    companyDescription: "Operasyon ürünü geliştirir.",
    realBusinessProblems: "Kayıtlar yanlış eşleşiyor.",
    jobTitle: overrides.jobTitle,
    roleFamily: "Frontend",
    seniority: "Mid",
    jobPostText: "Ürün geliştirme rolü.",
    firstMonthResponsibilities: "Akışları analiz et ve iyileştir.",
    successDefinition: "Tutarlı bir kullanıcı akışı.",
    techStack: ["React", "TypeScript"],
    mustHaveSkills: ["React"],
    niceToHaveSkills: [],
    criticalSkillAreas: [],
    evaluationPriorities: [],
    candidateTimeLimit: "20 dakika",
    scenarioPreference: "Ürün/veri akışı senaryosu",
  });
  const { analysisOutput, scenarioBrief } = buildJobAnalysis(input);
  return buildJobAnalysisCreateData({
    companyProfileId,
    input,
    analysisOutput,
    scenarioBrief,
  });
}

function assertSafeWriteTarget(databaseUrl: string, realDevDb: string) {
  if (!databaseUrl.startsWith("file:")) {
    throw new Error("Persistence test requires a disposable file: SQLite URL.");
  }
  const target = resolve(databaseUrl.slice("file:".length));
  if (target === realDevDb) {
    throw new Error("Refusing to run write test against prisma/dev.db.");
  }
}

function applyMigrationSql(repositoryRoot: string, databasePath: string) {
  const migrationsRoot = resolve(repositoryRoot, "prisma/migrations");
  const migrationFiles = readdirSync(migrationsRoot)
    .map((name) => resolve(migrationsRoot, name, "migration.sql"))
    .filter((path) => {
      try {
        return statSync(path).isFile();
      } catch {
        return false;
      }
    })
    .sort();
  assert.ok(migrationFiles.length > 0, "No Prisma migration SQL files found.");
  for (const migrationFile of migrationFiles) {
    execFileSync("sqlite3", [databasePath], {
      input: readFileSync(migrationFile),
      stdio: ["pipe", "pipe", "pipe"],
    });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
