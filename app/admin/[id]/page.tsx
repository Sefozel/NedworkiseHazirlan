import { AdminShell } from "@/components/admin/admin-shell";
import { EvaluationForm } from "@/components/admin/evaluation-form";
import {
  getAdminCandidates,
  getAdminRubricDebugJsonByCandidateId,
  getScenarioTemplate,
  requireCandidateById,
} from "@/lib/candidates-db";
import { requireAdmin } from "@/lib/auth/guards";
import { sortByOverallFitDesc } from "@/lib/report";

export const dynamic = "force-dynamic";

export default async function AdminCandidatePage({
  params,
}: {
  params: { id: string };
}) {
  await requireAdmin(`/admin/${params.id}`);
  const c = await requireCandidateById(params.id);
  const scenarioTemplate = await getScenarioTemplate();
  const rubricDebugJson = await getAdminRubricDebugJsonByCandidateId(params.id);
  const evaluatedRank =
    sortByOverallFitDesc(await getAdminCandidates())
      .filter((candidate) => candidate.status === "evaluated")
      .findIndex((candidate) => candidate.id === c.id) + 1 || undefined;

  return (
    <AdminShell
      breadcrumbs={[
        { label: "Başvurular", href: "/admin/applications" },
        { label: c.fullName },
      ]}
    >
      <EvaluationForm
        candidateId={c.id}
        candidate={c}
        initial={c.evaluation}
        scenarioTemplate={scenarioTemplate}
        initialRubricDebugJson={rubricDebugJson}
        evaluatedRank={evaluatedRank}
      />
    </AdminShell>
  );
}
