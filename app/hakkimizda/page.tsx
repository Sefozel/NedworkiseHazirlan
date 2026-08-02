import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { nedworkUrl } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Hakkımızda — NEDA",
  description:
    "NEDA neden var, neye inanıyoruz ve Nedwork ile ilişkimiz ne? Kısa ve abartısız.",
};

const PRINCIPLES = [
  {
    title: "Kanıt, tahminden önce gelir",
    body: "Bir adayın geçmişi neyi yapabileceğinin zayıf göstergesidir. İşin kendisini küçük ölçekte yaptırmak, en kısa yoldan en dürüst sinyali verir.",
  },
  {
    title: "Karar insanındır",
    body: "Sistem eleme yapmaz. Rapor neyin kanıtlandığını ve neyin açık kaldığını söyler; işe alma kararını veren de sorumluluğunu taşıyan da ekiptir.",
  },
  {
    title: "Açıklanamayan puan, puan değildir",
    body: "Her ölçümün yanında gerekçesi durur. Adaya gerekçesini söyleyemeyeceğimiz bir sonucu firmaya da göstermiyoruz.",
  },
  {
    title: "Aday da müşteridir",
    body: "Değerlendirme adayın saatini harcar. Süresi belli, işle ilgisi kurulmuş ve karşılığında geri bildirim dönen bir süreç kurmayı standart sayıyoruz.",
  },
];

export default function AboutPage() {
  const partnerUrl = nedworkUrl();

  return (
    <MarketingShell>
      <PageHero
        eyebrow="Hakkımızda"
        title="İşe alımda ölçtüğümüz şey işin kendisi olsun"
        description="NEDA, açık bir pozisyonu gerçek bir iş örneğine çeviren ve adayın ürettiği çıktıyı okunabilir kanıta dönüştüren bir değerlendirme ürünü."
      />

      <section className="container max-w-3xl py-14 sm:py-16">
        <Reveal>
          <div className="space-y-5 text-b2 text-muted-foreground">
            <p>
              İşe alım süreçlerinin çoğu, adayı iki yerden tanır: CV&apos;den ve
              mülakattaki ilk izlenimden. İkisi de ucuz, ikisi de yanıltıcı. Bu
              yüzden en pahalı saatler — kıdemli çalışanların görüşme saatleri —
              yanlış adayları elemekle geçiyor.
            </p>
            <p>
              NEDA bu boşluğa giriyor. İlan metninden rolün gerçek işine yakın
              kısa bir problem üretiyor, adayın çözümünü ve gerekçesini
              okuyor, sonucu &ldquo;ne kanıtlandı, ne kanıtlanmadı, görüşmede ne
              doğrulanmalı&rdquo; başlıklarıyla yazıyor.
            </p>
            <p>
              Ürün <strong className="text-foreground">pilot aşamada</strong> ve
              seçili firmalarla birlikte geliştiriliyor. Rol kütüphanesini ve
              değerlendirme ölçütlerini bu firmalarla kalibre ediyoruz; bunu
              gizlemiyoruz, çünkü pilot aşamanın değeri tam da bu ortak kurulum.
            </p>
          </div>
        </Reveal>
      </section>

      <section className="border-y border-border bg-card">
        <div className="container py-14 sm:py-16">
          <Reveal>
            <h2 className="font-display text-h4 tracking-tight text-foreground">
              Neye göre karar veriyoruz
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {PRINCIPLES.map((principle, index) => (
              <Reveal key={principle.title} delay={0.05 * index}>
                <Card
                  interactive
                  className="h-full rounded-card border-border/80 p-6"
                >
                  <h3 className="text-b1-semibold text-foreground">
                    {principle.title}
                  </h3>
                  <p className="mt-2 text-b3 text-muted-foreground">
                    {principle.body}
                  </p>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="container max-w-3xl py-14 sm:py-16">
        <Reveal>
          <h2 className="font-display text-h5 tracking-tight text-foreground">
            Nedwork ile ilişkimiz
          </h2>
          <div className="mt-4 space-y-4 text-b2 text-muted-foreground">
            <p>
              NEDA firma tarafında durur: ilanı senaryoya çevirir, çıktıyı
              kanıta dönüştürür.{" "}
              {partnerUrl ? (
                <a
                  href={partnerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground underline underline-offset-4 hover:text-primary"
                >
                  Nedwork
                </a>
              ) : (
                <span className="text-foreground">Nedwork</span>
              )}{" "}
              ise aday tarafında: iş olanakları, profil ve başvuru akışı orada
              yaşar.
            </p>
            <p>
              İki ürün iş ortağıdır ve aynı tasarım dilini paylaşır — aday
              Nedwork&apos;te &ldquo;Başvur&rdquo;a bastığında NEDA&apos;nın
              değerlendirme ekranına geçtiğini fark eder, ama başka bir siteye
              düşmüş gibi hissetmez. Süreklilik tasarımın işi, ayrım markanın.
            </p>
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild className="gap-2">
              <Link href="/iletisim">
                Demo talep et <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/guven">Güven ve şeffaflık</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </MarketingShell>
  );
}
