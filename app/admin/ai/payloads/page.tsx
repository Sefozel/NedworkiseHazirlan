import { AdminShell } from "@/components/admin/admin-shell";
import { AiPayloadInspector } from "@/components/admin/ai-payload-inspector";
import { requireAdmin } from "@/lib/auth/guards";
import {
  listAiDebugPayloadEvents,
  listAiDebugPayloadEventsByAttempt,
} from "@/lib/ai-debug-payloads";

export const dynamic = "force-dynamic";

export default async function AdminAiPayloadsPage({
  searchParams,
}: {
  searchParams?: {
    jobAnalysisId?: string;
    draftAnalysisId?: string;
    scenarioSuggestionId?: string;
    scenarioPackageId?: string;
    generationKey?: string;
    workPackAttemptId?: string;
  };
}) {
  await requireAdmin("/admin/ai/payloads");
  const events = searchParams?.workPackAttemptId
    ? await listAiDebugPayloadEventsByAttempt({
        workPackAttemptId: searchParams.workPackAttemptId,
        limit: 150,
      })
    : await listAiDebugPayloadEvents({
        jobAnalysisId: searchParams?.jobAnalysisId,
        draftAnalysisId: searchParams?.draftAnalysisId,
        scenarioSuggestionId: searchParams?.scenarioSuggestionId,
        scenarioPackageId: searchParams?.scenarioPackageId,
        generationKey: searchParams?.generationKey,
        limit: 150,
      });
  const refreshParams = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams ?? {})) {
    if (value) refreshParams.set(key, value);
  }
  const suffix = refreshParams.toString();
  const apiSuffix = suffix ? `?${suffix}` : "";

  return (
    <AdminShell breadcrumbs={[{ label: "AI Yönetimi" }, { label: "Payload Inspector" }]}>
      <AiPayloadInspector
        events={events}
        refreshHref={`/admin/ai/payloads${suffix ? `?${suffix}` : ""}`}
        fetchUrl={`/api/admin/ai-debug-events${apiSuffix}`}
        downloadId={
          searchParams?.jobAnalysisId ??
          searchParams?.draftAnalysisId ??
          searchParams?.scenarioPackageId ??
          "all"
        }
      />
    </AdminShell>
  );
}
