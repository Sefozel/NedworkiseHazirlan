import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * NEDA marka kilidi.
 *
 * Karar (kullanıcı, 2026-07-30): NEDA ayrı bir marka olarak görünür, Nedwork'e
 * "iş ortağı" olarak bağlanır. Sürekliliği tasarım sistemi taşır (aynı font,
 * aynı radius, aynı kart reçetesi, aynı hareket dili); ayrımı bu işaret yapar.
 *
 * İşaret: yuvarlatılmış kare çerçeve (tezgah) + yükselen iki parçalı çizgi +
 * tepede tek nokta. Metafor ölçüm/sinyal: NEDA adayı iş örneğiyle ölçer.
 * Tümü `currentColor` — tek renkli bağlamlarda da, marka renginde de çalışır.
 *
 * Bu bileşen `<Sparkles/>` ikonunun marka yerine kullanıldığı 4 kabuğun
 * yerini alır (o bir yer tutucuydu, marka değil).
 */

export function NedaMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6", className)}
    >
      <rect
        x="2.75"
        y="2.75"
        width="18.5"
        height="18.5"
        rx="5.75"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M7 15.5 L10.75 11 L13.75 13.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16.75" cy="8.75" r="1.9" fill="currentColor" />
    </svg>
  );
}

export function NedaLogo({
  variant = "full",
  partner = "none",
  partnerHref,
  className,
  markClassName,
}: {
  /** `mark` yalnız işareti basar (favicon/avatar/dar alan). */
  variant?: "full" | "mark";
  /**
   * Nedwork bağı. `link` yalnız ADAY yüzeylerinde kullanılır — aday nereden
   * geldiğini görsün ve geri dönebilsin. Firma/admin panelinde `text` yeter.
   */
  partner?: "none" | "text" | "link";
  partnerHref?: string;
  className?: string;
  markClassName?: string;
}) {
  if (variant === "mark") {
    return <NedaMark className={cn("text-primary", markClassName)} />;
  }

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <NedaMark className={cn("h-6 w-6 shrink-0 text-primary", markClassName)} />
      <span className="inline-flex items-baseline gap-2">
        <span className="font-display text-h8 font-semibold tracking-tight text-foreground">
          NEDA
        </span>
        {partner !== "none" && (
          <PartnerNote partner={partner} partnerHref={partnerHref} />
        )}
      </span>
    </span>
  );
}

function PartnerNote({
  partner,
  partnerHref,
}: {
  partner: "text" | "link";
  partnerHref?: string;
}) {
  // Dar ekranda gizlenir: marka işareti ve adı her zaman görünür kalsın,
  // bağ notu yer açmak için düşsün.
  const className =
    "hidden text-b4 text-muted-foreground sm:inline whitespace-nowrap";

  if (partner === "link" && partnerHref) {
    return (
      <Link
        href={partnerHref}
        className={cn(className, "underline-offset-4 hover:text-foreground hover:underline")}
      >
        Nedwork iş ortağı
      </Link>
    );
  }

  return <span className={className}>Nedwork iş ortağı</span>;
}
