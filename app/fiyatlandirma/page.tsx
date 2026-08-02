import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Info } from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const metadata: Metadata = {
  title: "Fiyatlandırma — NEDA",
  description:
    "NEDA pilot aşamada; paketler kullanım hacmine göre görüşmeyle belirleniyor. Neyin dahil olduğu ve neye göre fiyatlandığı burada.",
};

/*
 * ⚠ Bu sayfada RAKAM YOK ve bu bilinçli.
 *
 * Ürün pilot aşamada, fiyat modeli sabitlenmedi. Uydurulmuş bir "₺X/ay"
 * yayımlamak ilk demoda düzeltilmek zorunda kalınacak bir taahhüt yaratır ve
 * güveni tam da satın alma konuşmasının başında bozar. Bunun yerine sayfa
 * PAKETİN KAPSAMINI ve FİYATIN NEYE GÖRE değiştiğini anlatıyor.
 *
 * Fiyat modeli sabitlendiğinde: `TIERS[].price` alanı ekleyip kart başlığının
 * altına basmak yeterli — düzenin geri kalanı hazır.
 */

const TIERS = [
  {
    name: "Pilot",
    tagline: "Tek pozisyonla başlayın",
    description:
      "Bir açık pozisyon üzerinde uçtan uca deneyin: senaryo üretimi, aday oturumu ve kanıt raporu.",
    features: [
      "1 aktif pozisyon",
      "Rol kütüphanesinden senaryo üretimi",
      "Senaryo taslağını onaylama ve düzenleme",
      "Kanıt raporu + mülakat soruları",
      "Kurulum görüşmesi ve kalibrasyon",
    ],
    cta: "Pilot başlat",
    highlighted: false,
  },
  {
    name: "Takım",
    tagline: "Sürekli işe alım yapan ekipler",
    description:
      "Aynı anda birden fazla pozisyon, ortak değerlendirme ölçütü ve adaylar arası karşılaştırma.",
    features: [
      "Çoklu aktif pozisyon",
      "Pozisyon bazlı değerlendirme planı",
      "Adaylar arası karşılaştırmalı görünüm",
      "Ekip içi rol ve yetki ayrımı",
      "Rol kütüphanesi genişletme talepleri",
    ],
    cta: "Teklif isteyin",
    highlighted: true,
  },
  {
    name: "Kurumsal",
    tagline: "Çok görüşmeci, çok birim",
    description:
      "Uyum ve denetlenebilirlik gereksinimi olan yapılar için özel kurulum ve veri politikası.",
    features: [
      "Özel saklama süresi ve silme politikası",
      "Aydınlatma metinlerinin kurum diline uyarlanması",
      "Değerlendirme ölçütlerinin birimlere göre ayrılması",
      "Süreç dokümantasyonu desteği",
      "Öncelikli destek",
    ],
    cta: "Görüşme planlayın",
    highlighted: false,
  },
];

const PRICING_FAQ = [
  {
    question: "Fiyat neye göre belirleniyor?",
    answer:
      "İki değişken var: aynı anda açık tutulan pozisyon sayısı ve değerlendirmeye alınan aday hacmi. Rol kütüphanesine yeni bir rol eklenmesi gerekiyorsa bu kurulum aşamasında ayrıca konuşulur.",
  },
  {
    question: "Aday başına mı, pozisyon başına mı ödüyoruz?",
    answer:
      "Pilot aşamada iki model de masada; hangisinin sizin akışınıza oturduğunu kurulum görüşmesinde belirliyoruz. Sürekli işe alım yapan ekiplerde pozisyon bazlı, dalgalı hacimde aday bazlı model daha öngörülebilir oluyor.",
  },
  {
    question: "Deneme süresi var mı?",
    answer:
      "Pilot paketi zaten bunun için var: tek bir gerçek pozisyonla uçtan uca çalıştırıyoruz. Sonucu gördükten sonra devam kararı veriyorsunuz.",
  },
  {
    question: "Sözleşme süresi ne kadar?",
    answer:
      "Pilot için süre taahhüdü aranmıyor. Takım ve Kurumsal paketlerde dönemsel bir sözleşme kuruluyor; detayı görüşmede netleştiriyoruz.",
  },
];

export default function PricingPage() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Fiyatlandırma"
        title="Önce işe yaradığını görün, sonra konuşalım"
        description="NEDA pilot aşamada. Fiyatı ilan sayınıza ve aday hacminize göre birlikte belirliyoruz — hazır bir liste yayımlayıp sonra istisna yazmaktansa böylesi dürüst."
      >
        <Button asChild className="gap-2">
          <Link href="/iletisim">
            Teklif isteyin <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </PageHero>

      <section className="container py-14 sm:py-20">
        <div className="grid gap-5 lg:grid-cols-3">
          {TIERS.map((tier, index) => (
            <Reveal key={tier.name} delay={0.06 * index}>
              <Card
                className={
                  tier.highlighted
                    ? "relative flex h-full flex-col rounded-card border-primary/40 p-7 shadow-elevated"
                    : "relative flex h-full flex-col rounded-card border-border/80 p-7"
                }
              >
                {tier.highlighted ? (
                  <Badge
                    shape="pill"
                    className="absolute -top-3 left-7"
                    size="sm"
                  >
                    En çok tercih edilen kurgu
                  </Badge>
                ) : null}

                <h2 className="text-h6 text-foreground">{tier.name}</h2>
                <p className="mt-1 text-b3-medium text-primary">
                  {tier.tagline}
                </p>
                <p className="mt-4 text-b3 text-muted-foreground">
                  {tier.description}
                </p>

                <ul className="mt-6 flex-1 space-y-3">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="text-b3 text-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  asChild
                  className="mt-7"
                  variant={tier.highlighted ? "default" : "outline"}
                >
                  <Link href="/iletisim">{tier.cta}</Link>
                </Button>
              </Card>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <Alert variant="info" className="mt-8">
            <Info className="h-4 w-4" />
            <AlertTitle>Neden burada rakam yok?</AlertTitle>
            <AlertDescription className="text-b3">
              Fiyat modeli pilot firmalarla birlikte oturuyor. Bugün bir liste
              yayımlayıp yarın istisna yazmaktansa, ilk görüşmede size gerçek ve
              bağlayıcı bir rakam vermeyi tercih ediyoruz.
            </AlertDescription>
          </Alert>
        </Reveal>
      </section>

      <section className="border-t border-border bg-card">
        <div className="container max-w-3xl py-14 sm:py-16">
          <Reveal>
            <h2 className="font-display text-h4 tracking-tight text-foreground">
              Fiyatlandırma soruları
            </h2>
          </Reveal>
          <Reveal delay={0.06}>
            <Accordion type="single" collapsible className="mt-6 w-full">
              {PRICING_FAQ.map((item) => (
                <AccordionItem key={item.question} value={item.question}>
                  <AccordionTrigger>{item.question}</AccordionTrigger>
                  <AccordionContent>{item.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </div>
      </section>
    </MarketingShell>
  );
}
