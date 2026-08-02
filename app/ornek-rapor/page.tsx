import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleHelp, MinusCircle, ShieldCheck } from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const metadata: Metadata = {
  title: "Örnek değerlendirme raporu — NEDA",
  description:
    "NEDA raporu neye benzer? Yetkinlik alanı puanları, gerekçeler ve mülakatta doğrulanacak sorular üzerinden bir örnek.",
};

/*
 * ⚠ Sayfadaki tüm veri TEMSİLİDİR ve sayfada bu açıkça yazar.
 *
 * Gerçek bir adayın raporu — anonimleştirilmiş olsa bile — pazarlama sayfasında
 * gösterilmez. Buradaki örnek, raporun YAPISINI anlatmak için kurgulandı:
 * eksenler, gerekçe biçimi ve mülakat sorularının nasıl türetildiği.
 */

const AREAS = [
  {
    name: "Problemi tanımlama",
    score: 82,
    tone: "success" as const,
    note: "Hatanın kaynağını doğru katmanda aradı; belirtiden nedene giden yolu yazılı olarak kurdu.",
  },
  {
    name: "Çözümün doğruluğu",
    score: 74,
    tone: "success" as const,
    note: "Sayfalama hatasını giderdi. Sınır durumunu (son sayfa boş dönerse) ele almadı.",
  },
  {
    name: "Gerekçelendirme",
    score: 68,
    tone: "warning" as const,
    note: "Seçimini açıkladı ancak alternatifi neden elediğini yazmadı; karar gerekçesi tek yönlü.",
  },
  {
    name: "Kod okunabilirliği",
    score: 71,
    tone: "warning" as const,
    note: "İsimlendirme tutarlı. Tek bir fonksiyonda üç sorumluluk toplanmış.",
  },
  {
    name: "Ölçeklenme farkındalığı",
    score: 38,
    tone: "danger" as const,
    note: "Veri büyüdüğünde davranışa dair hiçbir değerlendirme yok; senaryo bunu doğrudan sormamıştı.",
  },
];

const PROVEN = [
  "Belirtiden nedene giden hata ayıklama yolunu yazılı gösterdi.",
  "Durum yönetimindeki hatayı doğru katmanda düzeltti.",
  "Değişikliğin etkisini kendi kontrol adımıyla doğruladı.",
];

const NOT_PROVEN = [
  "Sınır durumlarının ele alınışı (boş sonuç, son sayfa).",
  "Veri hacmi büyüdüğünde çözümün davranışı.",
  "Alternatif çözümü eleme gerekçesi.",
];

const INTERVIEW_QUESTIONS = [
  "Bu çözümü aynı ekranda on kat veriyle çalıştırman istense ilk neyi değiştirirdin, neden?",
  "Son sayfada sonuç boş dönerse kullanıcı ne görmeli? Bunu nerede ele alırdın?",
  "Aynı hatayı çözmenin başka bir yolu var mıydı? Onu neden seçmedin?",
];

export default function SampleReportPage() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Örnek rapor"
        title="Rapor neye benziyor?"
        description="Tek bir uyum yüzdesi yerine ayrıştırılmış eksenler, her puanın yanında gerekçe ve doğrudan mülakata taşınabilir sorular."
      >
        <Button asChild className="gap-2">
          <Link href="/iletisim">
            Kendi ilanınızla görün <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </PageHero>

      <section className="container max-w-4xl py-14 sm:py-16">
        <Reveal>
          <Alert variant="info">
            <AlertTitle>Bu rapor temsilidir</AlertTitle>
            <AlertDescription className="text-b3">
              Gerçek bir adayın verisi değildir. Amaç raporun yapısını
              göstermek: hangi eksenler var, gerekçe nasıl yazılır, mülakat
              soruları nereden türer.
            </AlertDescription>
          </Alert>
        </Reveal>

        <Reveal delay={0.05}>
          <Card className="mt-8 rounded-card border-border/80 p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
              <div>
                <p className="text-b4-semibold uppercase tracking-wide text-muted-foreground">
                  Pozisyon
                </p>
                <p className="mt-1 text-h6 text-foreground">
                  Frontend Geliştirici
                </p>
                <p className="mt-1 text-b3 text-muted-foreground">
                  Senaryo: ürün listesinde sayfalama hatası
                </p>
              </div>
              <Badge variant="muted" shape="pill">
                Temsili aday
              </Badge>
            </div>

            {/* Yetkinlik eksenleri */}
            <div className="mt-6 space-y-5">
              <p className="text-b4-semibold uppercase tracking-wide text-muted-foreground">
                Yetkinlik alanları
              </p>
              {AREAS.map((area) => (
                <div key={area.name}>
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-b3-medium text-foreground">
                      {area.name}
                    </p>
                    <span className="text-b3-semibold tabular-nums text-foreground">
                      {area.score}
                    </span>
                  </div>
                  <Progress
                    value={area.score}
                    tone={area.tone}
                    className="mt-2"
                    aria-label={`${area.name} puanı`}
                  />
                  <p className="mt-2 text-b4 text-muted-foreground">
                    {area.note}
                  </p>
                </div>
              ))}
            </div>

            {/* Üç başlık */}
            <div className="mt-8 grid gap-4 border-t border-border pt-6 md:grid-cols-3">
              <ReportColumn
                icon={<ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                title="Kanıtlandı"
                items={PROVEN}
              />
              <ReportColumn
                icon={<MinusCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
                title="Kanıtlanmadı"
                items={NOT_PROVEN}
              />
              <ReportColumn
                icon={<CircleHelp className="h-4 w-4 text-primary" />}
                title="Mülakatta doğrulayın"
                items={INTERVIEW_QUESTIONS}
              />
            </div>
          </Card>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="mt-10 rounded-card border border-border bg-card p-6">
            <h2 className="text-b1-semibold text-foreground">
              Raporu nasıl okumalı?
            </h2>
            <ul className="mt-4 space-y-3 text-b3 text-muted-foreground">
              <li>
                <span className="text-foreground">Düşük puan ret değildir.</span>{" "}
                Yukarıdaki örnekte ölçeklenme puanı düşük, çünkü senaryo bunu
                doğrudan sormamıştı — bu bir eksiklik değil, bir bilinmezlik.
              </li>
              <li>
                <span className="text-foreground">
                  Gerekçe okunmadan puana bakmayın.
                </span>{" "}
                Aynı 70 puan, bir eksende &ldquo;iyi ama eksik&rdquo;, başka bir
                eksende &ldquo;yeterli ama riskli&rdquo; anlamına gelebilir.
              </li>
              <li>
                <span className="text-foreground">
                  Soruları olduğu gibi kullanın.
                </span>{" "}
                Üçüncü sütun mülakat gündeminizdir; oradaki maddeleri tüm
                adaylara aynı yapıda sormak karşılaştırılabilirliği sağlar.
              </li>
            </ul>
            <Button asChild variant="outline" className="mt-6">
              <Link href="/rehber/rapordan-mulakat-sorusu-cikarmak">
                Rehber: rapordan mülakat sorusu çıkarmak
              </Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </MarketingShell>
  );
}

function ReportColumn({
  icon,
  title,
  items,
}: {
  icon: React.ReactNode;
  title: string;
  items: string[];
}) {
  return (
    <div>
      <p className="flex items-center gap-2 text-b3-semibold text-foreground">
        {icon}
        {title}
      </p>
      <ul className="mt-3 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
            <span className="text-b4 text-muted-foreground">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
