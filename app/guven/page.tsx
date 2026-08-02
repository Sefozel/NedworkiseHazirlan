import type { Metadata } from "next";
import Link from "next/link";
import { Brain, Database, Lock, ScrollText, UserCheck } from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const metadata: Metadata = {
  title: "Güven ve şeffaflık — NEDA",
  description:
    "Aday verileri nasıl işleniyor, yapay zekâ nerede devrede, karar kimde? NEDA'nın veri ve şeffaflık duruşu.",
};

/*
 * ⚠ Bu sayfa hukuki metin DEĞİLDİR ve öyle görünmemeli.
 *
 * Aydınlatma metni, açık rıza metni ve veri işleme sözleşmesi firmaya özeldir;
 * kurulumda birlikte hazırlanır. Buradaki iş, alıcıya "hangi soruları
 * soracağını" ve bizim duruşumuzu göstermek. Sayfaya "KVKK'ya tam uyumluyuz"
 * türü kapsayıcı bir taahhüt YAZILMAZ — o cümle denetlenemez ve satın alma
 * ekibinin hukuk sorularını kapatmaz, erteler.
 */

const SECTIONS = [
  {
    id: "veri",
    icon: Database,
    title: "Hangi veriyi işliyoruz",
    body: [
      "Değerlendirme için gereken asgari veri: adayın kimlik bilgisi (ad, iletişim), başvurduğu pozisyon ve senaryoya verdiği yanıtlar. Bunların dışında kalan alanları sormuyoruz.",
      "Doğum tarihi, medeni hâl, fotoğraf gibi çoğu rolde karara katkısı olmayan alanlar hem önyargı riskini artırır hem saklama yükü doğurur. Başvuru formundaki her alanın bir karşılığı olmalı.",
    ],
  },
  {
    id: "saklama",
    icon: ScrollText,
    title: "Ne kadar saklıyoruz",
    body: [
      "Saklama süresi kurulum sırasında firmayla birlikte belirlenir ve yazılı hâle gelir. Süre belirlenmeden toplanan veri, fiilen süresiz saklanır — bunu kabul etmiyoruz.",
      "Pozisyona özel veri ile aday havuzunda tutulacak veri ayrı sürelere tabidir; havuzda tutma adayın ayrıca onayıyla olur.",
    ],
  },
  {
    id: "yapay-zeka",
    icon: Brain,
    title: "Yapay zekâ nerede devrede",
    body: [
      "İki yerde: senaryonun üretilmesinde ve adayın çıktısının ön değerlendirmesinde. Her ikisi de adaya açıkça bildirilir; dipnotta değil, akışın içinde.",
      "Model çıktısı doğrudan sonuç değildir. Her puanın yanında yazılı bir gerekçe üretilir ve bu gerekçe firmanın gözden geçirmesi içindir. Gerekçesini gösteremediğimiz bir puanı rapora koymuyoruz.",
    ],
  },
  {
    id: "karar",
    icon: UserCheck,
    title: "Kararı kim veriyor",
    body: [
      "İşe alım kararını her zaman firma verir. NEDA otomatik ret üretmez, aday havuzunu kendiliğinden daraltmaz ve bir adayı süreçten çıkarmaz.",
      "Bu bir ürün kısıtı değil, tasarım kararı: yalnızca otomatik bir işlemenin sonucuna dayanarak birinin elenmesi, hem hukuken hassas hem de pratikte yanlış.",
    ],
  },
  {
    id: "guvenlik",
    icon: Lock,
    title: "Erişim ve güvenlik",
    body: [
      "Bir pozisyonun aday verilerine yalnızca o pozisyonda yetkilendirilmiş firma kullanıcıları erişir. Firma hesapları birbirinin verisini görmez.",
      "Ürün pilot aşamada; güvenlik tarafında bağımsız denetim veya sertifikasyon (ISO 27001 vb.) süreci henüz tamamlanmadı. Bunu şimdi söylüyoruz ki satın alma tarafında sürpriz olmasın.",
    ],
  },
];

export default function TrustPage() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Güven ve şeffaflık"
        title="Veriyi, yapay zekâyı ve kararı nasıl konumlandırıyoruz"
        description="Aşağıdakiler pazarlama cümlesi değil, kurulum görüşmesinde hukuk ekibinizin soracağı soruların cevapları."
      />

      <section className="container max-w-3xl py-14 sm:py-16">
        <Reveal>
          <Alert variant="warning">
            <AlertTitle>Bu sayfa hukuki metin değildir</AlertTitle>
            <AlertDescription className="text-b3">
              Aydınlatma metni, açık rıza metni ve veri işleme sözleşmesi
              firmaya özel hazırlanır. Burada ürünün duruşu ve varsayılan
              davranışı anlatılıyor.
            </AlertDescription>
          </Alert>
        </Reveal>

        <div className="mt-12 space-y-12">
          {SECTIONS.map((section, index) => (
            <Reveal key={section.id} delay={0.04 * index}>
              {/* scroll-mt: sticky başlık yüksekliği kadar — çapa ile gelindiğinde
                  bölüm başlığı navigasyonun altında kalmasın. */}
              <section id={section.id} className="scroll-mt-24">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <section.icon className="h-5 w-5" />
                  </span>
                  <h2 className="font-display text-h6 tracking-tight text-foreground">
                    {section.title}
                  </h2>
                </div>
                <div className="mt-4 space-y-4">
                  {section.body.map((paragraph) => (
                    <p
                      key={paragraph.slice(0, 40)}
                      className="text-b2 text-muted-foreground"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <Card className="mt-14 rounded-card border-border/80 p-6">
            <h2 className="text-b1-semibold text-foreground">
              Hukuk ekibinizin ek sorusu mu var?
            </h2>
            <p className="mt-2 text-b3 text-muted-foreground">
              Veri işleme akışını ve saklama sürelerini yazılı olarak
              paylaşıyoruz. Sorularınızı gönderin, kurulum görüşmesinden önce
              cevaplayalım.
            </p>
            <Button asChild className="mt-5">
              <Link href="/iletisim">Soru gönderin</Link>
            </Button>
          </Card>
        </Reveal>
      </section>
    </MarketingShell>
  );
}
