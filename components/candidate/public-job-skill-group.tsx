"use client";

import { useId, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";

type PublicJobSkillGroupProps = {
  title: string;
  values: string[];
  initialLimit: number;
};

export function PublicJobSkillGroup({
  title,
  values,
  initialLimit,
}: PublicJobSkillGroupProps) {
  const contentId = useId();
  const [expanded, setExpanded] = useState(false);
  const uniqueValues = useMemo(() => unique(values), [values]);

  if (!uniqueValues.length) return null;

  const hasMore = uniqueValues.length > initialLimit;
  const visibleValues =
    expanded || !hasMore ? uniqueValues : uniqueValues.slice(0, initialLimit);
  const remaining = uniqueValues.length - visibleValues.length;

  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <div id={contentId} className="mt-2 flex flex-wrap gap-1.5">
        {visibleValues.map((value) => (
          <Badge key={value} variant="outline" size="sm">
            {value}
          </Badge>
        ))}
      </div>
      {hasMore ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded((current) => !current)}
          className="mt-2 text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {expanded ? "Daha az göster" : `+${remaining} daha`}
        </button>
      ) : null}
    </div>
  );
}

function unique(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const cleaned = value.trim();
    const key = cleaned.toLocaleLowerCase("tr-TR");
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}
