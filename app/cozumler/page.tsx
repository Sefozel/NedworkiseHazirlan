import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Layers3,
  Rocket,
  Target,
  Users,
} from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { roleBeltItems } from "@/lib/marketing/role-belt";

export const metadata: Metadata = {
  title: "Çözümler — NEDA",
  description:
    "Rol ailelerine, işe alım ihtiyacına ve ekip büyüklüğüne göre NEDA'nın devreye girdiği yerler.",
};

const NEEDS = [
  {
    icon: Target,
    title: "Teknik ön eleme yükünü azaltmak",
    desc: "Kıdemli mühendislerin ön görüşmede harcadığı saatleri, iş örneğinin okunabilir çıktısıyla değiştirin.",
    fit: "Başvuru sayısı ekibin görüşme kapasitesini aşan pozisyonlar",
  },
  {
    icon: Users,
    title: "Aynı ölçütle karşılaştırmak",
    desc: "Her adaya farklı derinlikte soru sorulan mülakat, sonunda ilk izlenimi ölçer. Ortak bir iş örneği bunu kapatır.",
    fit: "Birden fazla görüşmecinin paralel ilerlediği süreçler",
  },
  {
    icon: Rocket,
    title: "Kıdem seviyesini doğrulamak",
    desc: "Unvan ve yıl, yetkinliğin zayıf göstergesi. Senaryonun zorluğu beklenen davranışa göre ayarlanır.",
    fit: "Orta/kıdemli ilanlarda seviye belirsizliği",
  },
  {
    icon: Layers3,
    title: "Deneyimi az adaya şans vermek",
    desc: "CV taraması, geçmişi zayıf ama işi yapabilen adayı ilk elemede kaybeder. İş örneği bu adayı görünür kılar.",
    fit: "Yeni mezun ve kariyer değiştiren havuzları",
  },
];

const TEAM_SIZES = [
  {
    icon: Rocket,
    title: "Büyüyen ekipler",
    desc: "İşe alım için ayrı bir ekibi olmayan, her görüşmeyi kurucunun ya da takım liderinin yaptığı yapılar. Değer, zamanın geri kazanılmasında.",
  },
  {
    icon: Building2,
    title: "Kurumsal işe alım",
    desc: "Çok görüşmeci, çok pozisyon, tutarlılık ihtiyacı. Değer, kararın belgelenebilir ve karşılaştırılabilir olmasında.",
  },
];

export default function SolutionsPage() {
  const roles = roleBeltItems();

  return (
    <MarketingShell>
      <PageHero
        eyebrow="Çözümler"
        title="NEDA'nın devreye girdiği yer"
        description="NEDA bir işe alım sürecini baştan kurmaz. Ön eleme ile teknik mülakat arasındaki boşluğa girer — en pahalı saatlerin harcandığı yere."
      >
        <Button asChild className="gap-2">
          <Link href="/iletisim">
            İhtiyacınızı konuşalım <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </PageHero>

      {/* ── İhtiyaca göre ─────────────────────────────────────────────────── */}
      <section className="container py-14 sm:py-20">
        <Reveal>
          <div className="max-w-2xl">
            <h2 className="font-display text-h4 tracking-tight text-foreground">
              İşe alım ihtiyacına göre
            </h2>
            <p className="mt-3 text-b2 text-muted-foreground">
              Aynı ürün, farklı dertlere farklı biçimde yarıyor. Kendi
              durumunuza en yakın satırı seçin; demoyu ona göre kuruyoruz.
            </p>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {NEEDS.map((need, index) => (
            <Reveal key={need.title} delay={0.05 * index}>
              <SpotlightCard className="h-full rounded-card">
                <Card className="h-full rounded-card border-border/80 p-6 transition-colors duration-300 hover:border-primary/30">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <need.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-b1-semibold text-foreground">
                    {need.title}
                  </h3>
                  <p className="mt-2 text-b3 text-muted-foreground">
                    {need.desc}
                  </p>
                  <p className="mt-4 border-t border-border pt-3 text-b4 text-muted-foreground">
                    <span className="text-b4-semibold text-foreground">
                      En çok işe yaradığı yer:{" "}
                    </span>
                    {need.fit}
                  </p>
                </Card>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Rol ailelerine göre ───────────────────────────────────────────── */}
      <section className="border-y border-border bg-card">
        <div className="container py-14 sm:py-20">
          <Reveal>
            <div className="max-w-2xl">
              <h2 className="font-display text-h4 tracking-tight text-foreground">
                Rol ailelerine göre
              </h2>
              <p className="mt-3 text-b2 text-muted-foreground">
                Aşağıdakiler NEDA&apos;nın bugün senaryo üretebildiği roller.
                Listede olmayan bir rol için kütüphaneyi birlikte kalibre
                ediyoruz — pilot aşamanın işi tam olarak bu.
              </p>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((role, index) => (
              <Reveal key={role.id} delay={0.03 * (index % 6)}>
                <div className="flex h-full items-start justify-between gap-3 rounded-card border border-border bg-background p-5 transition-all duration-300 motion-safe:hover:-translate-y-0.5 hover:shadow-card">
                  <div>
                    <p className="text-b2-semibold text-foreground">
                      {role.label}
                    </p>
                    <p className="mt-1 text-b4 text-muted-foreground">
                      {role.family}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <div className="mt-8 flex flex-wrap items-center gap-3 rounded-card border border-dashed border-border p-5">
              <Badge variant="info" shape="pill">
                Pilot
              </Badge>
              <p className="text-b3 text-muted-foreground">
                Rol kütüphanesi genişliyor. Aradığınız rol burada yoksa
                ilanınızı gönderin, senaryoyu birlikte kuralım.
              </p>
              <Button asChild variant="outline" size="sm" className="ml-auto">
                <Link href="/iletisim">İlanı gönder</Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Ekip büyüklüğüne göre ─────────────────────────────────────────── */}
      <section className="container py-14 sm:py-20">
        <Reveal>
          <h2 className="font-display text-h4 tracking-tight text-foreground">
            Ekip büyüklüğüne göre
          </h2>
        </Reveal>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {TEAM_SIZES.map((item, index) => (
            <Reveal key={item.title} delay={0.06 * index}>
              <Card
                interactive
                className="h-full rounded-card border-border/80 p-6"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-muted text-foreground">
                  <item.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-b1-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-b3 text-muted-foreground">
                  {item.desc}
                </p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
