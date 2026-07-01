import { Bot } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminJsonViewer } from "@/components/admin/json-viewer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminAiPromptsPage } from "@/lib/admin/admin-ai-data";
import { formatAdminDate } from "@/lib/admin/admin-utils";

export const dynamic = "force-dynamic";

export default async function AdminAiPromptsPage() {
  await requireAdmin("/admin/ai/prompts");
  const prompts = await getAdminAiPromptsPage();
  return (
    <AdminShell breadcrumbs={[{ label: "AI Yönetimi" }, { label: "Promptlar" }]}>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">AI prompt ve model registry</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Scope bazlı model, promptVersion, schemaVersion, cache scope ve source file görünümü. API key ve secret değerleri gösterilmez.
        </p>
      </div>
      <div className="grid gap-4">
        {prompts.map((prompt) => (
          <Card key={prompt.scope}>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-muted-foreground" />
                    {prompt.label}
                  </CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">{prompt.description}</p>
                </div>
                <Badge variant="outline">{prompt.scope}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 text-sm md:grid-cols-2 lg:grid-cols-4">
                <Info label="Model" value={prompt.model} />
                <Info label="Prompt version" value={prompt.promptVersion} />
                <Info label="Schema version" value={prompt.schemaVersion} />
                <Info label="Context version" value={prompt.contextVersion ?? "—"} />
                <Info label="Cache scope" value={prompt.cacheScope} />
                <Info label="Cache hit" value={String(prompt.cacheHitCount)} />
                <Info label="Son kullanım" value={formatAdminDate(prompt.lastUsedAt)} />
                <Info label="Source file" value={prompt.sourceFile} />
              </div>
              <AdminJsonViewer
                title={`${prompt.label} metadata`}
                fileName={`ai-prompt-${prompt.scope}.json`}
                value={prompt}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </AdminShell>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/20 p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 break-words font-medium">{value}</div>
    </div>
  );
}
