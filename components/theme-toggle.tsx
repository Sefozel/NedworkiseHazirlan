"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Aydınlık / karanlık tema anahtarı. `dark` sınıfını <html> üzerinde açıp
 * kapatır, tercihi `localStorage.theme`'e yazar. İlk boyamadan önce temayı
 * `app/layout.tsx`'teki satır içi script uygular (FOUC koruması) — bu bileşen
 * yalnız değiştirmekten sorumlu.
 *
 * ⚠ Sunucuda hangi temanın açık olduğu BİLİNMEZ (tema `localStorage`'da,
 * çerezde değil). Bu yüzden bağlanana kadar ikon ve etiket nötr tutulur;
 * `mounted` beklenmezse React hidrasyon uyuşmazlığı verir ve düğme ilk
 * tıklamada yanlış yöne gider.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const label = !mounted
    ? "Temayı değiştir"
    : dark
      ? "Aydınlık temaya geç"
      : "Karanlık temaya geç";

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* özel sekmede localStorage kapalı olabilir — tema yine de değişsin */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "no-print inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className
      )}
    >
      {mounted && dark ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </button>
  );
}
