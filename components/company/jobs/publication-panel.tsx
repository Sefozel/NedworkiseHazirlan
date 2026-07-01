"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { NedaAiProcessingOverlay } from "@/components/ai/neda-ai-processing-overlay";
import { ApplyLinkButton } from "@/components/company/jobs/apply-link-button";
import { UnpublishJobButton } from "@/components/company/jobs/unpublish-job-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type PublicationStatus =
  | "DRAFT"
  | "READY_TO_PUBLISH"
  | "PUBLISHED"
  | "PAUSED";

export function PublicationPanel({
  jobAnalysisId,
  initialStatus,
  initialPublishedAt,
  publicJobPath,
  aiProcessingContext,
}: {
  jobAnalysisId: string;
  initialStatus: PublicationStatus;
  initialPublishedAt?: string;
  publicJobPath: string;
  aiProcessingContext?: {
    scenarioTitle?: string | null;
    roleTitle?: string | null;
    roleFamily?: string | null;
    seniority?: string | null;
    technologies?: string[];
  };
}) {
  const [status, setStatus] = React.useState<PublicationStatus>(initialStatus);
  const [publishedAt, setPublishedAt] = React.useState(initialPublishedAt);
  const [isPublishing, setIsPublishing] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setStatus(initialStatus);
    setPublishedAt(initialPublishedAt);
  }, [initialPublishedAt, initialStatus]);

  const publish = async () => {
    const wasPaused = status === "PAUSED";
    setIsPublishing(true);
    setMessage(null);
    setError(null);
    const response = await fetch(`/api/job-analysis/${jobAnalysisId}/publish`, {
      method: "POST",
    });
    const json = (await response.json().catch(() => null)) as
      | {
          ok?: boolean;
          publicationStatus?: PublicationStatus;
          publishedAt?: string;
          message?: string;
          error?: string;
        }
      | null;
    setIsPublishing(false);

    if (!response.ok || !json?.ok) {
      setError(json?.error ?? "İlan yayınlanamadı.");
      return;
    }

    setStatus("PUBLISHED");
    setPublishedAt(json.publishedAt);
    setMessage(wasPaused ? "İlan tekrar yayına alındı." : "İlan yayınlandı.");
  };

  if (status === "PUBLISHED") {
    return (
      <Card className="border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/35 dark:bg-emerald-950/40">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base">Başvuru linki</CardTitle>
              <CardDescription>Bu linki adaylarla paylaşabilirsiniz.</CardDescription>
            </div>
            <Badge variant="success">Yayında</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="text-sm text-muted-foreground">
            {publishedAt ? (
              <span>
                Yayın tarihi:{" "}
                {new Date(publishedAt).toLocaleString("tr-TR", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            ) : null}
            {message ? (
              <span className="mt-1 flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                {message}
              </span>
            ) : null}
          </div>
          <ApplyLinkButton
            jobAnalysisId={jobAnalysisId}
            publicPath={publicJobPath}
          />
          <Link
            href={publicJobPath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 text-sm font-medium text-foreground shadow-xs transition-all hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <ExternalLink className="h-4 w-4" />
            Aday sayfasını görüntüle
          </Link>
          <UnpublishJobButton jobAnalysisId={jobAnalysisId} />
        </CardContent>
      </Card>
    );
  }

  if (status === "PAUSED") {
    return (
      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base">İlan yayından kaldırıldı</CardTitle>
              <CardDescription>
                Bu ilan şu anda yeni başvuru kabul etmiyor.
              </CardDescription>
            </div>
            <Badge variant="muted">Yayından kaldırıldı</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            onClick={publish}
            disabled={isPublishing}
            className="gap-1.5"
            data-testid="publish-job-button"
          >
            {isPublishing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Tekrar yayına al
          </Button>
          <Link
            href={`/company/jobs/${jobAnalysisId}/applications`}
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-3 text-sm font-medium text-foreground shadow-xs transition-all hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Geçmiş başvuruları gör
          </Link>
          {error ? <p className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p> : null}
          <NedaAiProcessingOverlay
            scope="scenario_work_pack"
            active={isPublishing}
            variant="page-center"
            context={aiProcessingContext}
          />
        </CardContent>
      </Card>
    );
  }

  if (status === "READY_TO_PUBLISH") {
    return (
      <Card className="border-sky-200 dark:border-sky-900/50 bg-sky-50/35 dark:bg-sky-950/40">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base">İlan yayına hazır</CardTitle>
              <CardDescription>
                İlanı yayınladığınızda aday başvuru linki aktif olur.
              </CardDescription>
            </div>
            <Badge variant="info">Yayına hazır</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            type="button"
            onClick={publish}
            disabled={isPublishing}
            className="gap-1.5"
            data-testid="publish-job-button"
          >
            {isPublishing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            İlanı yayınla
          </Button>
          <NedaAiProcessingOverlay
            scope="scenario_work_pack"
            active={isPublishing}
            variant="page-center"
            context={aiProcessingContext}
          />
          {error ? <p className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/70">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">Başvuru linki</CardTitle>
            <CardDescription>
              Başvuruya açmak için ilanı tamamlayın ve bir senaryo seçin.
            </CardDescription>
          </div>
          <Badge variant="muted">Taslak</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Yayınlamak için önce bir senaryo seçin.
        </p>
      </CardContent>
    </Card>
  );
}
