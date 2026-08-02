"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Scroll ile görünüme girince aşağıdan yumuşak beliren sarmalayıcı.
 * Bir kez tetiklenir. Nedwork'ten uyarlandı — hareket dili ortak.
 *
 * NEDA uyarlaması: Nedwork `y=26` / `amount=0.2` kullanıyor. NEDA yüzeyleri daha
 * yoğun (kart ızgaraları, tablolar); 26px kayma burada zıplama gibi duruyor ve
 * eşik yüksek olunca kısa kartlar geç tetikleniyor. `y=18` / `amount=0.15`.
 *
 * Süre ve easing Nedwork ile BİREBİR: 0.7s, cubic-bezier(0.16, 1, 0.3, 1).
 *
 * KULLANMA:
 *  - Admin/firma tablolarında ve liste satırlarında (gürültü yapar, tarama bozar)
 *  - `.print-report` / `.print-card` alt ağacında — satır içi `opacity:0` basar,
 *    viewport'a girmemiş bölüm kâğıda BOŞ çıkar. Orada CSS `animate-fade-in-up`.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 18,
  amount = 0.15,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  /** Stagger için: ardışık kardeşlerde 0.06–0.08 adımlarla artır. */
  delay?: number;
  y?: number;
  amount?: number;
  as?: "div" | "section" | "li" | "span";
}) {
  const reduce = useReducedMotion();
  const MotionTag = motion[as];

  return (
    <MotionTag
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay }}
    >
      {children}
    </MotionTag>
  );
}

export default Reveal;
