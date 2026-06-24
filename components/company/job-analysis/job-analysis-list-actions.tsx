"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function JobAnalysisListActions({
  jobAnalysisId,
  status,
}: {
  jobAnalysisId: string;
  status: "Taslak" | "Yayına hazır" | "Yayında" | "Yayından kaldırıldı";
}) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const canDelete = status === "Taslak" || status === "Yayına hazır";

  const deleteDraft = async () => {
    setIsDeleting(true);
    setError(null);
    const response = await fetch(`/api/job-analysis/${jobAnalysisId}`, {
      method: "DELETE",
    });
    const json = (await response.json().catch(() => null)) as
      | { ok?: boolean; error?: string }
      | null;
    setIsDeleting(false);
    if (!response.ok || !json?.ok) {
      setError(json?.error ?? "Taslak silinemedi.");
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        <Link
          href={
            status === "Taslak"
              ? `/company/job-analysis/${jobAnalysisId}`
              : `/company/jobs/${jobAnalysisId}`
          }
          className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-xs transition-colors hover:border-accent/40 hover:bg-accent/5 hover:text-accent"
        >
          {status === "Taslak"
            ? "Taslağı tamamla"
            : status === "Yayına hazır"
              ? "İlanı yayınla"
              : "Detayı gör"}
        </Link>
        {canDelete ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="inline-flex h-8 items-center rounded-full border border-red-200 dark:border-red-900/50 bg-card px-3 text-xs font-medium text-red-700 dark:text-red-300 shadow-xs transition-colors hover:bg-red-50 dark:bg-red-950/40"
          >
            Taslağı sil
          </button>
        ) : null}
      </div>
      {confirming ? (
        <div className="max-w-xs rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-3 text-left text-xs text-red-900 dark:text-red-300">
          <p className="font-medium">
            Bu taslak kalıcı olarak silinecek. Bu işlem geri alınamaz.
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-md border border-red-200 dark:border-red-900/50 bg-card px-2.5 py-1 font-medium text-red-700 dark:text-red-300"
              disabled={isDeleting}
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={deleteDraft}
              className="rounded-md bg-red-700 px-2.5 py-1 font-medium text-white"
              disabled={isDeleting}
            >
              {isDeleting ? "Siliniyor" : "Taslağı sil"}
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p className="max-w-xs text-xs text-red-700 dark:text-red-300">{error}</p> : null}
    </div>
  );
}
