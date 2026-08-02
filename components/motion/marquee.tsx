"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Sonsuz yatay kayan şerit ("dönen kemer").
 *
 * children İKİ KEZ basılır; şerit `-50%` ötelenince ikinci kopya birincinin
 * yerine oturur → dikişsiz döngü (`animate-marquee-x`). Hover'da durur, iki
 * kenar maskeyle solar, `prefers-reduced-motion` açıkken hiç kaymaz.
 *
 * Nedwork'ün `Marquee`'siyle aynı mekanizma, üç fark:
 *  - **Boşluk px olarak alınır.** Nedwork'te `gapClass` ile grup-içi boşluk ve
 *    trailing `pr-3` AYRI yazılıyor; ikisi ayrışırsa döngü noktasında görünür
 *    bir sıçrama oluşuyor. Tek sayı ikisini birden sürüyor, tuzak kapanıyor.
 *  - `reverse` — iki şerit ters yönde akınca hareket okunur hale geliyor;
 *    tek şerit durağan bir yüzeyde "kayan yazı" gibi duruyor.
 *  - reduced-motion'da şerit durur ama `overflow-x-auto` ile elle kaydırılır;
 *    içerik erişilmez olmaz.
 */
export function Marquee({
  children,
  className,
  durationSec = 28,
  gapPx = 12,
  reverse = false,
  fade = true,
}: {
  children: ReactNode;
  className?: string;
  durationSec?: number;
  /** Öğeler arası boşluk (px). Trailing boşlukla otomatik eşitlenir. */
  gapPx?: number;
  /** Ters yön — iki şeridi üst üste koyarken ikincisinde kullan. */
  reverse?: boolean;
  /** Kenar solması. Şerit renkli bir bandın içindeyse kapatılabilir. */
  fade?: boolean;
}) {
  const maskStyle = fade
    ? {
        WebkitMaskImage:
          "linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)",
        maskImage:
          "linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)",
      }
    : undefined;

  const groupStyle = { gap: `${gapPx}px`, paddingRight: `${gapPx}px` };

  return (
    <div
      className={cn(
        "group relative overflow-hidden motion-reduce:overflow-x-auto",
        className
      )}
      style={maskStyle}
    >
      <div
        className={cn(
          "flex w-max motion-safe:animate-marquee-x group-hover:[animation-play-state:paused]",
          reverse && "[animation-direction:reverse]"
        )}
        style={{ animationDuration: `${durationSec}s` }}
      >
        <div className="flex shrink-0 items-center" style={groupStyle}>
          {children}
        </div>
        <div className="flex shrink-0 items-center" style={groupStyle} aria-hidden>
          {children}
        </div>
      </div>
    </div>
  );
}

export default Marquee;
