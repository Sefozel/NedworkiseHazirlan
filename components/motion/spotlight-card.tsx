"use client";

import type { CSSProperties, PointerEvent, ReactNode } from "react";
import { useRef } from "react";

import { cn } from "@/lib/utils";

/**
 * İmleci takip eden yumuşak ışık + hover'da hafif kalkma.
 * Işık konumu `--mx/--my` CSS değişkenlerine yazılır, radial-gradient okur.
 *
 * NEDA uyarlaması: Nedwork burada `color-mix(in srgb, var(--primary) 18%,
 * transparent)` kullanıyor, çünkü onun token'ı düz hex ve Tailwind o biçimde
 * alpha üretemiyor. NEDA'nın token'ı HSL üçlüsü olduğu için `hsl(var(--primary)
 * / 0.18)` doğrudan çalışıyor — color-mix'e gerek yok. (color-mix'ten kaçınmak
 * ayrıca yazdırma motorlarında doğrulanmamış bir bağımlılığı da eler.)
 *
 * Yalnız ince işaretçide (fare) ışığı izler; dokunmatikte sessizdir.
 * Kalkma `motion-safe:` ile korunur → prefers-reduced-motion'da kapanır.
 *
 * KULLANIM SINIRI: "giriş kartı" niteliğindeki az sayıda yüzeyde (≤6). Liste
 * satırında veya tablo hücresinde kullanma — imleç gezerken sayfa titrer.
 */
export function SpotlightCard({
  children,
  className,
  radius = 320,
  style,
}: {
  children: ReactNode;
  className?: string;
  /** Işık yarıçapı (px). */
  radius?: number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia("(pointer:fine)").matches) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    el.style.setProperty("--my", `${event.clientY - rect.top}px`);
    el.style.setProperty("--spot", "1");
  };

  const onLeave = () => {
    ref.current?.style.setProperty("--spot", "0");
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={cn(
        "group/spot relative overflow-hidden transition-transform duration-300 motion-safe:hover:-translate-y-1",
        className
      )}
      style={{ ["--spot" as string]: "0", ...style }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: "var(--spot)",
          background: `radial-gradient(${radius}px circle at var(--mx, 50%) var(--my, 50%), hsl(var(--primary) / 0.18), transparent 60%)`,
        }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

export default SpotlightCard;
