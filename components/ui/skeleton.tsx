import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Yükleme iskeleti. `motion-safe:` ile sarılı — `prefers-reduced-motion`
 * açıkken nabız durur, kutu görünür kalır (tasarım sistemi §5).
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        "motion-safe:animate-pulse rounded-md bg-muted",
        className
      )}
      {...props}
    />
  );
}
