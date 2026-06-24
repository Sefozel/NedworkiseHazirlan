import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Ürün genelinde tutarlı durum etiketleri.
 * Tek bir kelime hazinesi: "Adaya hazır", "Taslak", "Doğrulama gerekli" vb.
 * Renk ve nokta tonu otomatik eşlenir.
 */
export type StatusTone =
  | "ready"
  | "draft"
  | "review"
  | "active"
  | "waiting"
  | "done"
  | "warning"
  | "danger"
  | "neutral";

const TONE_VARIANT: Record<
  StatusTone,
  "success" | "warning" | "danger" | "info" | "muted" | "secondary"
> = {
  ready: "success",
  done: "success",
  active: "info",
  review: "warning",
  draft: "muted",
  waiting: "muted",
  warning: "warning",
  danger: "danger",
  neutral: "secondary",
};

export function StatusBadge({
  tone,
  children,
  dot = true,
  size = "md",
  className,
}: {
  tone: StatusTone;
  children: React.ReactNode;
  dot?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <Badge
      variant={TONE_VARIANT[tone]}
      shape="pill"
      size={size}
      dot={dot}
      className={cn("font-medium", className)}
    >
      {children}
    </Badge>
  );
}
