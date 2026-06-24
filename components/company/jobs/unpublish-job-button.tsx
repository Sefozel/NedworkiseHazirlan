"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function UnpublishJobButton({
  jobAnalysisId,
  compact = false,
}: {
  jobAnalysisId: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const unpublish = async () => {
    const confirmed = window.confirm(
      "İlan yayından kaldırılacak. Mevcut başvurular korunur, ancak yeni aday başvurusu alınmaz. Devam etmek istiyor musunuz?"
    );
    if (!confirmed) return;

    setIsLoading(true);
    setError(null);
    const response = await fetch(`/api/job-analysis/${jobAnalysisId}/unpublish`, {
      method: "POST",
    });
    const json = (await response.json().catch(() => null)) as
      | { ok?: boolean; error?: string }
      | null;
    setIsLoading(false);
    if (!response.ok || !json?.ok) {
      setError(json?.error ?? "İlan yayından kaldırılamadı.");
      return;
    }
    router.refresh();
  };

  return (
    <div className={compact ? "inline-flex flex-col items-end gap-1" : "space-y-2"}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={unpublish}
        disabled={isLoading}
        className="border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 hover:bg-red-50 dark:bg-red-950/40 hover:text-red-800 dark:text-red-300"
      >
        {isLoading ? "Kaldırılıyor" : "Yayından kaldır"}
      </Button>
      {error ? <p className="text-xs text-red-700 dark:text-red-300">{error}</p> : null}
    </div>
  );
}

export function RepublishJobButton({
  jobAnalysisId,
  compact = false,
}: {
  jobAnalysisId: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const republish = async () => {
    setIsLoading(true);
    setError(null);
    const response = await fetch(`/api/job-analysis/${jobAnalysisId}/publish`, {
      method: "POST",
    });
    const json = (await response.json().catch(() => null)) as
      | { ok?: boolean; error?: string }
      | null;
    setIsLoading(false);
    if (!response.ok || !json?.ok) {
      setError(json?.error ?? "İlan tekrar yayına alınamadı.");
      return;
    }
    router.refresh();
  };

  return (
    <div className={compact ? "inline-flex flex-col items-end gap-1" : "space-y-2"}>
      <Button
        type="button"
        size="sm"
        onClick={republish}
        disabled={isLoading}
      >
        {isLoading ? "Açılıyor" : "Tekrar yayına al"}
      </Button>
      {error ? <p className="text-xs text-red-700 dark:text-red-300">{error}</p> : null}
    </div>
  );
}
