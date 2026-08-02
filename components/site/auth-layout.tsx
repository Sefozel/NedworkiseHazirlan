import type { ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { NedaLogo } from "@/components/brand/neda-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { nedworkUrl } from "@/lib/site-config";

/**
 * Giriş ve kayıt ekranlarının ortak düzeni.
 *
 * Üç sayfa da aynı "ortada yüzen kart" desenindeydi; boş bir tuvalin
 * ortasındaki form, ziyaretçiye ürünün ne olduğuna dair hiçbir şey söylemiyor
 * ve kayıt akışında en yüksek terk oranını veren yer tam burası. Sağdaki
 * sabit-koyu panel formu bağlamıyla birlikte tutuyor.
 *
 * ⚠ Sağ panel `lg` altında GİZLENİR — telefonda değer önerisi formu ekranın
 * altına iter. Orada yalnız marka + form kalır.
 *
 * Panel sabit koyu: tema token'ı (bg-card/slate) KULLANILMAZ, dark modda
 * invert olup paneli kaybeder ([[code-gotchas]] #3b).
 */
export function AuthLayout({
  title,
  description,
  children,
  error,
  footer,
  panelTitle,
  panelPoints,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  /** Server action'dan `?error=` ile dönen mesaj. */
  error?: string;
  footer?: ReactNode;
  panelTitle: string;
  panelPoints: string[];
}) {
  const partnerHref = nedworkUrl() ?? undefined;

  return (
    <div className="app-canvas grid min-h-screen lg:grid-cols-[1fr_minmax(420px,44%)]">
      {/* Form sütunu */}
      <div className="flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="NEDA ana sayfa">
            <NedaLogo />
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">
            <h1 className="font-display text-h4 tracking-tight text-foreground">
              {title}
            </h1>
            {description ? (
              <p className="mt-2 text-b3 text-muted-foreground">{description}</p>
            ) : null}

            {error ? (
              <Alert variant="danger" className="mt-6">
                <AlertDescription className="text-b3">{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="mt-7">{children}</div>

            {footer ? (
              <div className="mt-6 text-b3 text-muted-foreground">{footer}</div>
            ) : null}
          </div>
        </div>

        <p className="text-b4 text-muted-foreground">
          <Link href="/guven" className="hover:text-foreground">
            KVKK ve veri güvenliği
          </Link>
        </p>
      </div>

      {/* Marka paneli */}
      <aside className="relative isolate hidden overflow-hidden bg-neda-950 px-10 py-12 lg:flex lg:flex-col lg:justify-center">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(620px_380px_at_80%_0%,#3b2fd9_0%,transparent_62%)]" />
          <div className="absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-bridge-500/20 blur-3xl motion-safe:animate-float" />
        </div>

        <div className="max-w-md">
          <p className="font-display text-h5 text-neda-50">{panelTitle}</p>
          <ul className="mt-8 space-y-4">
            {panelPoints.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neda-50/10 text-neda-100">
                  <Check className="h-3 w-3" />
                </span>
                <span className="text-b3 text-neda-200">{point}</span>
              </li>
            ))}
          </ul>

          {partnerHref ? (
            <a
              href={partnerHref}
              target="_blank"
              rel="noreferrer"
              className="mt-10 inline-flex text-b4 text-neda-200 underline-offset-4 hover:text-neda-50 hover:underline"
            >
              Nedwork iş ortağı
            </a>
          ) : (
            <p className="mt-10 text-b4 text-neda-200">Nedwork iş ortağı</p>
          )}
        </div>
      </aside>
    </div>
  );
}
