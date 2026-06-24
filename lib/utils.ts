import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Tailwind class adlarını birleştirir + conflict'leri merge eder.
 * UI bileşenlerinde className composition için kullanın.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * @deprecated `formatInitials` artık `@/lib/report` modülünde.
 * Yeni kod orayı kullanmalı. Bu re-export geçiş süresince kalır.
 */
export { formatInitials } from "@/lib/report";
