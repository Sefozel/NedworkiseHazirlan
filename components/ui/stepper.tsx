import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepStatus = "completed" | "active" | "waiting";

export type StepItem = {
  title: string;
  /** Optional one-line helper under the title. */
  hint?: string;
  status: StepStatus;
};

/**
 * Bağlı (connector çizgili) yatay stepper.
 * Numaralı daireler + tamamlananlarda tik. Mobilde dikey akışa düşer.
 */
export function Stepper({
  steps,
  className,
}: {
  steps: StepItem[];
  className?: string;
}) {
  return (
    <ol
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-0",
        className
      )}
    >
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const done = step.status === "completed";
        const active = step.status === "active";
        return (
          <li
            key={step.title}
            className="flex flex-1 items-start gap-3 sm:flex-col sm:items-stretch sm:gap-0"
          >
            <div className="flex items-center sm:w-full">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                  done
                    ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/400 text-white"
                    : active
                      ? "border-accent bg-accent text-accent-foreground shadow-focus"
                      : "border-border bg-card text-muted-foreground"
                )}
                aria-current={active ? "step" : undefined}
              >
                {done ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              {!isLast && (
                <span
                  className={cn(
                    "mx-3 hidden h-px flex-1 sm:block",
                    done ? "bg-emerald-300" : "bg-border"
                  )}
                />
              )}
            </div>
            <div className="min-w-0 pb-0 sm:mt-2 sm:pr-6">
              <p
                className={cn(
                  "text-sm font-semibold leading-tight",
                  active || done ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {step.title}
              </p>
              {step.hint && (
                <p className="mt-0.5 text-xs leading-tight text-muted-foreground">
                  {step.hint}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
