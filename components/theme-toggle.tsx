"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";

/**
 * Karanlık / aydınlık tema anahtarı. `dark` sınıfını <html> üzerinde açıp
 * kapatır ve tercihi localStorage'a yazar. İlk render flash'ını önlemek için
 * tema, layout'taki inline script ile sayfa boyanmadan önce uygulanır.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* yoksay */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Aydınlık temaya geç" : "Karanlık temaya geç"}
      title={dark ? "Aydınlık tema" : "Karanlık tema"}
      className={
        "no-print inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground " +
        (className ?? "")
      }
    >
      {mounted && dark ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </button>
  );
}
