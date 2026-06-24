"use client";

import * as React from "react";
import { Check, Copy, Printer, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReportActions({
  shareTitle,
  printTitle,
}: {
  shareTitle: string;
  printTitle: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const [shareFailed, setShareFailed] = React.useState(false);
  const [supportsShare, setSupportsShare] = React.useState(false);

  React.useEffect(() => {
    setSupportsShare(Boolean(navigator.share));
  }, []);

  async function handleShare() {
    const url = window.location.href;
    setShareFailed(false);
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url });
        return;
      }

      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareFailed(true);
      window.setTimeout(() => setShareFailed(false), 2200);
    }
  }

  function handlePrint() {
    const previousTitle = document.title;
    document.title = printTitle;
    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restoreTitle);
    };

    window.addEventListener("afterprint", restoreTitle);
    window.print();
    window.setTimeout(restoreTitle, 1000);
  }

  return (
    <div className="no-print flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={handleShare}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" />
        ) : supportsShare ? (
          <Share2 className="h-3.5 w-3.5" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
        {shareFailed ? "Kopyalanamadı" : copied ? "Link kopyalandı" : "Paylaş"}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={handlePrint}
      >
        <Printer className="h-3.5 w-3.5" />
        Yazdır
      </Button>
    </div>
  );
}
