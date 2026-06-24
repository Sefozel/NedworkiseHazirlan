"use client";

import * as React from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ApplyLinkButton({
  jobAnalysisId,
  publicApplyPath,
  publicPath,
  label = "İlan linkini kopyala",
  errorLabel = "İlan linki kopyalanamadı",
  disabled,
  disabledTitle,
}: {
  jobAnalysisId: string;
  publicApplyPath?: string;
  publicPath?: string;
  label?: string;
  errorLabel?: string;
  disabled?: boolean;
  disabledTitle?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState(false);

  const copyLink = async () => {
    try {
      const origin = window.location.origin;
      const url = `${origin}${publicPath ?? publicApplyPath ?? `/jobs/${jobAnalysisId}`}`;
      await navigator.clipboard.writeText(url);
      setError(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
      setError(true);
      window.setTimeout(() => setError(false), 2600);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-1.5"
      onClick={copyLink}
      disabled={disabled}
      title={
        disabled
          ? disabledTitle ?? "İlan linkini oluşturmak için ilanı yayınlayın."
          : label
      }
    >
      <Copy className="h-4 w-4" />
      {error
        ? errorLabel
        : copied
          ? "Kopyalandı"
          : label}
    </Button>
  );
}
