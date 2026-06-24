import type * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Tutarlı "Detay göster / gizle" açılır bloğu (native <details> tabanlı, JS'siz).
 * Progressive disclosure için ürün genelinde tek görünüm.
 */
export function Disclosure({
  title,
  defaultOpen = false,
  openLabel = "Gizle",
  closedLabel = "Detay göster",
  icon: Icon,
  children,
  className,
}: {
  title: React.ReactNode;
  defaultOpen?: boolean;
  openLabel?: string;
  closedLabel?: string;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details
      open={defaultOpen}
      className={cn(
        "group rounded-lg border border-border bg-card transition-colors open:shadow-xs",
        className
      )}
    >
      <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-foreground hover:text-accent">
        <span className="inline-flex items-center gap-2">
          {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
          {title}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <span className="group-open:hidden">{closedLabel}</span>
          <span className="hidden group-open:inline">{openLabel}</span>
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="border-t border-border p-4 text-sm">{children}</div>
    </details>
  );
}
