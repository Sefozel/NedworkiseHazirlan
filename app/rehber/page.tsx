import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GUIDES, GUIDE_CATEGORIES } from "@/lib/marketing/guides";

export const metadata: Metadata = {
  title: "İşveren rehberi — NEDA",
  description:
    "İşe alım ekipleri için uygulanabilir notlar: iş örneği tasarımı, mülakat gündemi, KVKK ve aday deneyimi.",
};

/**
 * Rehber merkezi. Hedef kitle FİRMA — aday değil (bkz. lib/marketing/guides.ts).
 * Kategori filtresi bilinçli olarak JS'siz: yazı sayısı iki haneli kalacak,
 * bir istemci bileşeni ve state'i bu sayfa için ağır kaçar. Kategoriler
 * gruplanmış başlıklar olarak veriliyor, aranan yazı tek ekranda görünüyor.
 */
export default function GuidesPage() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="İşveren rehberi"
        title="İşe alım ekipleri için uygulanabilir notlar"
        description="Her yazı bir karar veya kontrol listesi bırakır: iş örneğini nasıl kurarsınız, raporu mülakata nasıl çevirirsiniz, yapay zekâ girdiğinde uyum tarafında neye bakarsınız."
      />

      <section className="container py-14 sm:py-16">
        <div className="flex flex-wrap gap-2">
          {GUIDE_CATEGORIES.map((category) => (
            <Badge key={category} variant="secondary" shape="pill">
              {category}
            </Badge>
          ))}
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {GUIDES.map((guide, index) => (
            <Reveal key={guide.slug} delay={0.05 * (index % 3)}>
              <Card
                interactive
                className="group relative h-full rounded-card border-border/80 p-6"
              >
                <Badge variant="muted" size="sm" shape="pill">
                  {guide.category}
                </Badge>
                <h2 className="mt-4 text-b1-semibold text-foreground">
                  {/* Kartın tamamı tıklanabilir: after:inset-0 bağlantıyı kartın
                      üstüne yayar, ama odak halkası yine başlıkta kalır. */}
                  <Link
                    href={`/rehber/${guide.slug}`}
                    className="after:absolute after:inset-0"
                  >
                    {guide.title}
                  </Link>
                </h2>
                <p className="mt-2 text-b3 text-muted-foreground">
                  {guide.excerpt}
                </p>
                <div className="mt-5 flex items-center justify-between text-b4 text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    {guide.readingMinutes} dk okuma
                  </span>
                  <ArrowRight className="h-4 w-4 text-primary transition-transform duration-300 ease-brand group-hover:translate-x-1" />
                </div>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
