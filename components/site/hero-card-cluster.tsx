import { CheckCircle2, FileText, Sparkle, TerminalSquare } from "lucide-react";
import { FloatCard } from "@/components/motion/float-card";
import { Badge } from "@/components/ui/badge";

/**
 * Hero'nun sağındaki yüzen kart kümesi — ürünün üç çıktısını sırayla anlatır:
 * ilan → senaryo → kanıt raporu.
 *
 * Kartlar farklı `delaySec` ile süzülür; aynı fazda yüzselerdi küme tek bir
 * asansör gibi inip kalkardı. Süreler de birbirine eşit değil (6.4/7.2/6.8s)
 * — eşit olsaydı birkaç saniye sonra tekrar senkrona girerlerdi.
 *
 * İçerik ÖRNEKtir ve öyle etiketlenir. Ürün henüz pilot: uydurma müşteri
 * ismi, sahte skor ortalaması veya "1.200 firma" türü sayı BURAYA GİRMEZ.
 */
export function HeroCardCluster() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      {/* Arka plan ışıması — kümeye derinlik verir, kartların arkasında kalır. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-8 -z-10 rounded-full bg-primary/10 blur-3xl motion-safe:animate-blob"
      />

      <div className="space-y-4">
        <FloatCard delaySec={0} durationSec={6.4} tilt>
          <article className="rounded-card border border-border bg-card p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-b4-semibold uppercase tracking-wide text-muted-foreground">
                <FileText className="h-3.5 w-3.5" />
                Açık pozisyon
              </span>
              <Badge variant="muted" size="sm" shape="pill">
                Örnek
              </Badge>
            </div>
            <p className="mt-3 text-b2-semibold text-foreground">
              Frontend Geliştirici
            </p>
            <p className="mt-1 text-b3 text-muted-foreground">
              İlan metni · beklenen yetkinlikler · ekip bağlamı
            </p>
          </article>
        </FloatCard>

        <FloatCard
          delaySec={1.1}
          durationSec={7.2}
          amplitude="sm"
          tilt
          className="lg:ml-10"
        >
          <article className="rounded-card border border-primary/25 bg-card p-5 shadow-elevated">
            <span className="inline-flex items-center gap-2 text-b4-semibold uppercase tracking-wide text-primary">
              <Sparkle className="h-3.5 w-3.5" />
              NEDA senaryoyu üretti
            </span>
            <p className="mt-3 text-b3 text-foreground">
              “Ürün listesinde sayfalama bozuk. Hatanın kaynağını bul, düzelt ve
              neden bu çözümü seçtiğini yaz.”
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {["Hata ayıklama", "Durum yönetimi", "Gerekçelendirme"].map(
                (tag) => (
                  <Badge key={tag} variant="secondary" size="sm" shape="pill">
                    {tag}
                  </Badge>
                )
              )}
            </div>
          </article>
        </FloatCard>

        <FloatCard delaySec={2.2} durationSec={6.8} tilt>
          <article className="rounded-card border border-border bg-card p-5 shadow-card">
            <span className="inline-flex items-center gap-2 text-b4-semibold uppercase tracking-wide text-muted-foreground">
              <TerminalSquare className="h-3.5 w-3.5" />
              Kanıt raporu
            </span>
            <ul className="mt-3 space-y-2 text-b3">
              {[
                "Neyi kanıtladı",
                "Neyi kanıtlamadı",
                "Görüşmede doğrulanacaklar",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="text-foreground">{line}</span>
                </li>
              ))}
            </ul>
          </article>
        </FloatCard>
      </div>
    </div>
  );
}
