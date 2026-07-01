import Link from "next/link";
import { BarChart3, CircleDot, Database } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { DistributionItem } from "@/lib/admin/admin-utils";

export function AdminMetricCard({
  label,
  value,
  detail,
  href,
}: {
  label: string;
  value: number | string;
  detail?: string;
  href?: string;
}) {
  const body = (
    <Card className={cn(href && "transition-colors hover:border-foreground/30")}>
      <CardContent className="p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
        {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function AdminBarChart({
  title,
  items,
  emptyLabel = "Bu metrik için henüz yeterli veri yok.",
}: {
  title: string;
  items: DistributionItem[];
  emptyLabel?: string;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const max = Math.max(...items.map((item) => item.value), 0);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <EmptyState
            icon={Database}
            title={emptyLabel}
            className="border-0 bg-muted/20 py-8"
          />
        ) : (
          <div className="space-y-3" aria-label={`${title} bar chart`}>
            {items.map((item) => (
              <div key={item.label}>
                <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                  <span className="truncate text-muted-foreground">{item.label}</span>
                  <span className="font-medium text-foreground">{item.value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${max ? Math.max(6, (item.value / max) * 100) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminDistributionList({
  title,
  items,
}: {
  title: string;
  items: DistributionItem[];
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CircleDot className="h-4 w-4 text-muted-foreground" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <EmptyState
            icon={Database}
            title="Bu metrik için henüz yeterli veri yok."
            className="border-0 bg-muted/20 py-8"
          />
        ) : (
          <div className="space-y-2" aria-label={`${title} distribution`}>
            {items.map((item, index) => {
              const percentage = total ? Math.round((item.value / total) * 100) : 0;
              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-md border border-border/60 px-3 py-2 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-full",
                        chartDotClass(index)
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="ml-3 shrink-0 text-xs text-muted-foreground">
                    {item.value} · %{percentage}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function chartDotClass(index: number) {
  const classes = [
    "bg-sky-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
    "bg-violet-500",
    "bg-cyan-500",
  ];
  return classes[index % classes.length];
}
