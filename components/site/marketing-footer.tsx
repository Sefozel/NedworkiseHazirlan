import Link from "next/link";
import { NedaLogo } from "@/components/brand/neda-logo";
import { FOOTER_NAV } from "@/components/site/nav-links";
import { nedworkUrl } from "@/lib/site-config";

/**
 * Firma yüzü altbilgisi. Bağlantı grupları `nav-links.ts`'ten gelir — header
 * ile tek kaynak.
 *
 * "Nedwork iş ortağı" burada gerçek bir LİNK: adayın geldiği yere geri dönüş
 * ve iki markanın ilişkisinin görünür kanıtı. Adres env'den okunur, sabit
 * yazılmaz (yerelde 3001, üretimde alan adı).
 */
export function MarketingFooter() {
  const partnerUrl = nedworkUrl();

  return (
    <footer className="border-t border-border bg-card">
      <div className="container py-12">
        <div className="grid gap-10 md:grid-cols-[1.3fr_repeat(3,1fr)]">
          <div>
            <NedaLogo />
            <p className="mt-4 max-w-xs text-b3 text-muted-foreground">
              NEDA, açık pozisyonu gerçek bir iş örneğine çevirir; adayın
              ürettiği çıktıyı okunabilir kanıta dönüştürür.
            </p>
            {partnerUrl ? (
              <a
                href={partnerUrl}
                className="mt-4 inline-flex text-b4 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                Nedwork iş ortağı
              </a>
            ) : (
              <p className="mt-4 text-b4 text-muted-foreground">
                Nedwork iş ortağı
              </p>
            )}
          </div>

          {FOOTER_NAV.map((group) => (
            <div key={group.title}>
              <p className="text-b4-semibold uppercase tracking-wide text-muted-foreground">
                {group.title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-b3 text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6 text-b4 text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} NEDA. Tüm hakları saklıdır.</p>
          <div className="flex flex-wrap gap-5">
            <Link href="/guven" className="hover:text-foreground">
              KVKK ve veri güvenliği
            </Link>
            <Link href="/guven#yapay-zeka" className="hover:text-foreground">
              Yapay zekâ şeffaflığı
            </Link>
            <Link href="/iletisim" className="hover:text-foreground">
              İletişim
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
