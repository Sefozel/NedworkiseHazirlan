import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { FAQ, FAQ_GROUPS } from "@/lib/marketing/faq";

export const metadata: Metadata = {
  title: "Sık sorulan sorular — NEDA",
  description:
    "NEDA nasıl çalışır, adayı eler mi, veriler nasıl işlenir? İşe alım ekiplerinden en sık gelen sorular ve cevapları.",
};

export default function FaqPage() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Sık sorulanlar"
        title="Kısa cevaplar, abartısız"
        description="Aşağıdaki cevaplar ürünün bugünkü hâlini anlatır. Yol haritasındaki bir özelliği bugün varmış gibi yazmıyoruz — ilk demoda fark edilir."
      >
        <Button asChild>
          <Link href="/iletisim">Sorunuz burada yoksa yazın</Link>
        </Button>
      </PageHero>

      <section className="container max-w-3xl py-14 sm:py-16">
        <div className="space-y-12">
          {FAQ_GROUPS.map((group, index) => {
            const items = FAQ.filter((item) => item.group === group);
            if (items.length === 0) return null;

            return (
              <Reveal key={group} delay={0.04 * index}>
                <div>
                  <h2 className="font-display text-h6 tracking-tight text-foreground">
                    {group}
                  </h2>
                  <Accordion type="single" collapsible className="mt-3 w-full">
                    {items.map((item) => (
                      <AccordionItem key={item.question} value={item.question}>
                        <AccordionTrigger>{item.question}</AccordionTrigger>
                        <AccordionContent>{item.answer}</AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>
    </MarketingShell>
  );
}
