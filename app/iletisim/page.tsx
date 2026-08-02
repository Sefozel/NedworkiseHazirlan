import type { Metadata } from "next";
import { CalendarClock, FileText, MessagesSquare } from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { DemoRequestForm } from "@/components/site/demo-request-form";
import { Reveal } from "@/components/motion/reveal";
import { Card } from "@/components/ui/card";
import { contactEmail } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Demo talep edin — NEDA",
  description:
    "Kendi ilanınızla kısa bir demo kuralım: NEDA'nın o rol için ürettiği senaryoyu ve raporun nasıl okunduğunu birlikte gözden geçirelim.",
};

const AGENDA = [
  {
    icon: FileText,
    title: "İlanınızı getirin",
    desc: "Gerçek bir açık pozisyonun metniyle çalışıyoruz; hazır bir örnek üzerinden değil.",
  },
  {
    icon: MessagesSquare,
    title: "Senaryoyu birlikte okuyalım",
    desc: "NEDA'nın o rol için ürettiği iş örneğini ekranda görürsünüz, eksik bulduğunuz yeri orada düzeltiriz.",
  },
  {
    icon: CalendarClock,
    title: "30 dakika",
    desc: "Görüşme kısa. Sonunda ürünün işinize yarayıp yaramayacağına dair net bir fikriniz olur.",
  },
];

export default function ContactPage() {
  const email = contactEmail();

  return (
    <MarketingShell>
      <PageHero
        eyebrow="Demo"
        title="Kendi ilanınızla görelim"
        description="Genel bir ürün turu yerine, sizin açık pozisyonunuz üzerinden ilerliyoruz. Formu doldurun, aynı gün dönüş yapalım."
      />

      <section className="container py-14 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <Reveal>
            <div>
              <h2 className="font-display text-h5 tracking-tight text-foreground">
                Demo talebi
              </h2>
              <p className="mt-2 text-b3 text-muted-foreground">
                Yıldızlı alanlar olmadan da yazabilirsiniz; en azından firma ve
                iletişim bilgisi yeterli.
              </p>
              <div className="mt-8">
                <DemoRequestForm to={email} />
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <aside className="space-y-4">
              <p className="text-b4-semibold uppercase tracking-wide text-muted-foreground">
                Görüşmede ne oluyor?
              </p>
              {AGENDA.map((item) => (
                <Card
                  key={item.title}
                  className="rounded-card border-border/80 p-5"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <item.icon className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-b2-semibold text-foreground">
                    {item.title}
                  </p>
                  <p className="mt-1.5 text-b3 text-muted-foreground">
                    {item.desc}
                  </p>
                </Card>
              ))}
            </aside>
          </Reveal>
        </div>
      </section>
    </MarketingShell>
  );
}
