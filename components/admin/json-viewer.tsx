"use client";

import * as React from "react";
import { Copy, Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { redactSecrets } from "@/lib/admin/admin-utils";

export function AdminJsonViewer({
  title,
  value,
  fileName,
  defaultExpanded = false,
}: {
  title: string;
  value: unknown;
  fileName: string;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = React.useState(defaultExpanded);
  const [query, setQuery] = React.useState("");
  const redacted = React.useMemo(() => redactSecrets(value), [value]);
  const json = React.useMemo(() => JSON.stringify(redacted ?? null, null, 2), [redacted]);
  const shown = expanded ? json : json.slice(0, 5000);
  const matches = query
    ? shown.toLocaleLowerCase("tr-TR").includes(query.toLocaleLowerCase("tr-TR"))
    : true;

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Secret alanları admin viewer içinde otomatik redakte edilir.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="JSON içinde ara"
              className="pl-8 sm:w-56"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigator.clipboard?.writeText(json)}
          >
            <Copy className="h-4 w-4" />
            Kopyala
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => downloadJson(fileName, json)}
          >
            <Download className="h-4 w-4" />
            İndir
          </Button>
        </div>
      </div>
      <div className="p-4">
        {!matches && (
          <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
            Arama metni mevcut görünümde bulunamadı. Gerekirse tüm JSON’u genişletin.
          </p>
        )}
        <pre className="max-h-[560px] overflow-auto rounded-md bg-muted/40 p-4 text-xs leading-relaxed text-foreground">
          {shown}
          {!expanded && json.length > shown.length ? "\n..." : ""}
        </pre>
        {json.length > 5000 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "Daralt" : "Tüm JSON’u göster"}
          </Button>
        )}
      </div>
    </section>
  );
}

function downloadJson(fileName: string, json: string) {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName.endsWith(".json") ? fileName : `${fileName}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
