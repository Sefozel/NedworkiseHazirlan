import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardList,
  FileSearch,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const metadata: Metadata = {
  title: "Nasıl çalışır — NEDA",
  description:
    "İlandan kanıt raporuna: NEDA'nın senaryo üretimi, aday oturumu ve değerlendirme akışının adım adım anlatımı.",
};

const FLOW = [
  {
    icon: ClipboardList,
    step: "01",
    title: "İlanı tanımlayın",
    lead: "Açık pozisyonun metnini girersiniz.",
    detail:
      "NEDA metni okur; rolü, seviyeyi, teknoloji yığınını ve beklenen yetkinlikleri çıkarır. Belirsiz kalan noktaları size sorar — tahmin etmek yerine sormak, senaryonun role yakınlığını belirleyen ilk karardır.",
    output: "Rol analizi + yetkinlik listesi",
  },
  {
    icon: Sparkles,
    step: "02",
    title: "Senaryo üretilir",
    lead: "Rolün gerçek işine yakın bir iş örneği hazırlanır.",
    detail:
      "Hazır soru bankasından seçim yapılmaz. Senaryo sizin bağlamınızdan doğar: hangi ekranın bozuk olduğu, hangi raporun yanlış hesaplandığı, hangi müşteri talebinin belirsiz olduğu. Yayımlamadan önce görür ve düzenlersiniz.",
    output: "Onayınıza sunulan senaryo taslağı",
  },
  {
    icon: UserCheck,
    step: "03",
    title: "Aday çözer",
    lead: "Tek oturumda biten bir görev.",
    detail:
      "Aday problemi çözer ve neden o yolu seçtiğini kısaca yazar. Gerekçe istemek bilinçli: çıktının kendisi kadar, adayın kararını savunabilmesi de sinyaldir.",
    output: "Aday çıktısı + gerekçe metni",
  },
  {
    icon: ScanSearch,
    step: "04",
    title: "Değerlendirme yapılır",
    lead: "Çıktı, önceden yazılmış ölçüte göre okunur.",
    detail:
      "Ölçüt cevaplar görülmeden hazırlanır; sonradan yazılan ölçüt ilk beğenilen adaya göre şekillenir. Her yetkinlik alanı ayrı puanlanır ve her puanın yanında yazılı gerekçe durur.",
    output: "Yetkinlik alanı puanları + gerekçeler",
  },
  {
    icon: FileSearch,
    step: "05",
    title: "Raporu okursunuz",
    lead: "Üç başlık: kanıtlanan, kanıtlanmayan, doğrulanacak.",
    detail:
      "Rapor bir sıralama listesi değil, mülakat gündemidir. Kanıtlanmış maddeleri bir daha sormazsınız; açık kalan maddeler doğrudan soruya çevrilmiş hâlde gelir.",
    output: "Kanıt raporu + mülakat soruları",
  },
];

export default function HowItWorksPage() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Nasıl çalışır"
        title="İlandan kanıta, beş adımda"
        description="NEDA aday havuzunu sıralamaz. Rolün iş probleminden başlar, adayın ürettiği çıktıyı okur ve görüşmeye somut bir gündemle girmenizi sağlar."
      >
        <Button asChild className="gap-2">
          <Link href="/iletisim">
            Kendi ilanınızla deneyin <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/ornek-rapor">Örnek raporu gör</Link>
        </Button>
      </PageHero>

      <section className="container py-14 sm:py-20">
        <ol className="relative space-y-6">
          {/* Dikey bağlantı çizgisi yalnız geniş ekranda: dar ekranda kartlar
              alt alta zaten sıralı okunuyor, çizgi gürültü oluyor. */}
          <div
            aria-hidden
            className="absolute left-[27px] top-4 hidden h-[calc(100%-2rem)] w-px bg-border lg:block"
          />

          {FLOW.map((item, index) => (
            <Reveal key={item.step} delay={0.05 * index} as="li">
              <div className="relative flex flex-col gap-5 lg:flex-row lg:gap-8">
                <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-card border border-border bg-card text-primary shadow-card">
                  <item.icon className="h-6 w-6" />
                </div>

                <Card
                  interactive
                  className="flex-1 rounded-card border-border/80 p-6"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-b4-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Adım {item.step}
                    </span>
                    <Badge variant="muted" size="sm" shape="pill">
                      Çıktı: {item.output}
                    </Badge>
                  </div>
                  <h2 className="mt-3 text-h6 text-foreground">{item.title}</h2>
                  <p className="mt-2 text-b2-medium text-foreground">
                    {item.lead}
                  </p>
                  <p className="mt-2 text-b3 text-muted-foreground">
                    {item.detail}
                  </p>
                </Card>
              </div>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="border-t border-border bg-card">
        <div className="container grid gap-8 py-14 sm:py-16 lg:grid-cols-2">
          <Reveal>
            <div>
              <h2 className="font-display text-h4 tracking-tight text-foreground">
                NEDA neyi yapmaz?
              </h2>
              <p className="mt-3 text-b2 text-muted-foreground">
                Bir aracın sınırını bilmek, yeteneğini bilmek kadar önemli.
                Aşağıdakiler yol haritası maddesi değil, bilinçli tasarım
                kararları.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.06}>
            <div className="space-y-4">
              <Alert variant="default">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <AlertTitle>Otomatik ret üretmez</AlertTitle>
                <AlertDescription className="text-b3">
                  Rapor kimseyi elemez. Kararı işe alım ekibi verir; sistem
                  yalnızca kanıtı ve açık kalan noktaları yazar.
                </AlertDescription>
              </Alert>
              <Alert variant="default">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <AlertTitle>Tek bir uyum yüzdesi vermez</AlertTitle>
                <AlertDescription className="text-b3">
                  “%87 uyumlu” gibi bir rakam bir kararı taşıyamaz ve itiraz
                  edilemez. Puanlar yetkinlik alanı bazında ve gerekçeli durur.
                </AlertDescription>
              </Alert>
              <Alert variant="default">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <AlertTitle>Kişilik profili çıkarmaz</AlertTitle>
                <AlertDescription className="text-b3">
                  Ölçtüğümüz şey işin çıktısı. Kişilik envanteri veya davranış
                  tahmini üretmiyoruz.
                </AlertDescription>
              </Alert>
            </div>
          </Reveal>
        </div>
      </section>
    </MarketingShell>
  );
}
