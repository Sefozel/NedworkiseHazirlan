"use client";

import type { CSSProperties, PointerEvent, ReactNode } from "react";
import { useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Yüzen kart sarmalayıcı — kart yerinde yavaşça süzülür (`animate-float`).
 *
 * İki katman kullanılır ve bu BİLİNÇLİ: dış katman süzülme animasyonunu,
 * iç katman hover/tilt dönüşümünü taşır. Tek elemana ikisini birden verirsek
 * `transform` çakışır — hover anında kart animasyonun o karedeki konumuna
 * zıplar. Ayrı katman = iki hareket birbirini bozmaz.
 *
 * `delay` kümedeki kartların senkron sallanmasını kırar; aynı fazda yüzen üç
 * kart "asansör" gibi görünüyor.
 */
export function FloatCard({
  children,
  className,
  amplitude = "md",
  delaySec = 0,
  durationSec,
  tilt = false,
  style,
}: {
  children: ReactNode;
  className?: string;
  /** `sm` = 10px, `md` = 16px süzülme mesafesi. */
  amplitude?: "sm" | "md";
  delaySec?: number;
  durationSec?: number;
  /** İmleçle 3B eğilme. Yoğun veri kartlarında KAPALI bırak — gürültü yapar. */
  tilt?: boolean;
  style?: CSSProperties;
}) {
  const inner = useRef<HTMLDivElement>(null);

  const canTilt = () =>
    tilt &&
    typeof window !== "undefined" &&
    window.matchMedia("(pointer:fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = inner.current;
    if (!el || !canTilt()) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1000px) rotateY(${px * 10}deg) rotateX(${
      -py * 10
    }deg) translateY(-6px)`;
  };

  const onLeave = () => {
    if (inner.current) inner.current.style.transform = "";
  };

  return (
    <div
      className={cn(
        amplitude === "sm"
          ? "motion-safe:animate-float-sm"
          : "motion-safe:animate-float",
        className
      )}
      style={{
        animationDelay: `${delaySec}s`,
        ...(durationSec ? { animationDuration: `${durationSec}s` } : null),
        ...style,
      }}
    >
      <div
        ref={inner}
        onPointerMove={tilt ? onMove : undefined}
        onPointerLeave={tilt ? onLeave : undefined}
        style={{
          transition: "transform .25s cubic-bezier(.2,.7,.2,1)",
          transformStyle: "preserve-3d",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default FloatCard;
