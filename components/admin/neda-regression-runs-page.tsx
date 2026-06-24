import fs from "node:fs/promises";
import path from "node:path";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  NedaRegressionRunsViewer,
  type ApplicationReevaluationRunFile,
  type RegressionRunFile,
} from "@/components/admin/neda-regression-runs-viewer";
import { requireAdmin } from "@/lib/auth/guards";

export async function NedaRegressionRunsPageContent({ returnTo }: { returnTo: string }) {
  await requireAdmin(returnTo);
  const runs = await readRegressionRuns();
  const applicationRuns = await readApplicationReevaluationRuns();

  return (
    <AdminShell
      breadcrumbs={[
        { label: "Başvurular", href: "/admin/applications" },
        { label: "NEDA Testleri" },
      ]}
    >
      <NedaRegressionRunsViewer runs={runs} applicationRuns={applicationRuns} />
    </AdminShell>
  );
}

async function readRegressionRuns() {
  const runsDir = path.join(process.cwd(), "tests/evaluation/runs");
  const runFilePattern = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-neda-regression\.json$/;
  try {
    const files = await fs.readdir(runsDir);
    const runs = (
      await Promise.all(
        files
          .filter((file) => runFilePattern.test(file))
          .map(async (file) => {
            const filePath = path.join(runsDir, file);
            try {
              const raw = await fs.readFile(filePath, "utf8");
              return {
                file,
                filePath,
                json: JSON.parse(raw),
                raw,
              };
            } catch {
              return null;
            }
          })
      )
    ).filter(Boolean);
    return runs
      .sort((a, b) =>
        String(b!.json.startedAt ?? "").localeCompare(String(a!.json.startedAt ?? ""))
      )
      .slice(0, 30) as RegressionRunFile[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function readApplicationReevaluationRuns() {
  const runsDir = path.join(process.cwd(), "tests/evaluation/application-runs");
  const runFilePattern =
    /^application-reevaluation-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/;
  try {
    const files = await fs.readdir(runsDir);
    const runs = (
      await Promise.all(
        files
          .filter((file) => runFilePattern.test(file))
          .map(async (file) => {
            const filePath = path.join(runsDir, file);
            try {
              const raw = await fs.readFile(filePath, "utf8");
              return {
                file,
                filePath,
                json: JSON.parse(raw),
                raw,
              };
            } catch {
              return null;
            }
          })
      )
    ).filter(Boolean);
    return runs
      .sort((a, b) =>
        String(b!.json.generatedAt ?? "").localeCompare(String(a!.json.generatedAt ?? ""))
      )
      .slice(0, 20) as ApplicationReevaluationRunFile[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}
