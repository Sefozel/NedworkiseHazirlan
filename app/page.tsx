import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bug,
  ClipboardList,
  FileCode2,
  GitBranch,
  Layers,
  MessageSquare,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { MarketingShell } from "@/components/site/marketing-shell";
import { HeroCardCluster } from "@/components/site/hero-card-cluster";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";
import { Marquee } from "@/components/motion/marquee";
import { roleBeltItems } from "@/lib/marketing/role-belt";
import { GUIDES } from "@/lib/marketing/guides";
import { HOME_FAQ } from "@/lib/marketing/faq";

/*
 * NEDA ana sayfası — firma (B2B) yüzü.
 *
 * Marka anlatısı 2026-07-31'de düzeltildi: sayfa eskiden "NEDWORK çatı markası ·
 * İşeHazır ana ürün · NEDA motor" hiyerarşisini anlatıyordu. Kullanıcının
 * kararı bunun tersi: **NEDA ayrı bir markadır**, Nedwork'e "iş ortağı" olarak
 * bağlanır. Ziyaretçiye üç katmanlı bir marka ağacı değil, tek bir ürün vaadi
 * gösterilir.
 *
 * Hareket katmanı üç teknik kullanır ve ayrımı bilinçli:
 *  - Hero: CSS `animate-fade-in-up` + kademeli gecikme. Scroll beklemez, JS
 *    gerektirmez, yazdırmada güvenli.
 *  - Alt bölümler: <Reveal> (scroll ile).
 *  - Rol şeridi: <Marquee> (sonsuz döngü) — kataloğun genişliğini tek bakışta
 *    gösteren tek öğe; ızgaraya dizilseydi 10 satır yer kaplardı.
 *
 * Hepsi `motion-safe:` / `useReducedMotion` korumalı.
 *
 * ⚠ DÜRÜSTLÜK KURALI (Nedwork ile ortak): ürün pilot aşamada. Sahte müşteri
 * logosu, uydurma referans, "1.200 firma" türü sayı bu sayfaya GİRMEZ. Şeritte
 * gerçek rol taksonomisi (`lib/marketing/role-belt.ts`) yazar.
 */

export const metadata: Metadata = {
  title: "NEDA — Adayı CV'den değil, işten tanıyın",
  description:
    "NEDA açık pozisyonunuzu gerçek bir iş örneğine çevirir. Aday çözer, NEDA çıktıyı okunabilir kanıta dönüştürür; siz görüşmede neyi doğrulayacağınızı bilirsiniz.",
};

const EVALUATION_AXES = [
  {
    icon: Layers,
    title: "Rol bazlı teknik senaryo",
    desc: "İlan metnindeki bağlamdan, rolün gerçek iş problemine yakın kısa bir görev üretir.",
  },
  {
    icon: FileCode2,
    title: "Yazılı teknik kanıt",
    desc: "Adayın neyi anladığını, neyi kanıtladığını ve neyin açık kaldığını ayrı ayrı gösterir.",
  },
  {
    icon: Workflow,
    title: "İşe hazırlık sinyali",
    desc: "Adayın rolde karşılaşacağı problem diline ve ekip beklentisine yakınlığını ölçer.",
  },
  {
    icon: Bug,
    title: "Görüşme doğrulama planı",
    desc: "Mülakatta hangi noktaların netleştirilmesi gerektiğini soru soru çıkarır.",
  },
  {
    icon: GitBranch,
    title: "Proje ve çıktı kanıtı",
    desc: "Adayın sunduğu repo, proje notu veya teknik çıktı sinyalini ayrı bir eksende tutar.",
  },
  {
    icon: MessageSquare,
    title: "İletişim ve İngilizce rol uyumu",
    desc: "Rol gerektiriyorsa kısa teknik İngilizce iletişim sinyalini ayrıca raporlar.",
  },
];

const STEPS = [
  {
    icon: ClipboardList,
    title: "İlanı tanımlayın",
    desc: "Açık pozisyonun metnini girin. NEDA rolü, seviyeyi ve beklenen yetkinlikleri çıkarır.",
  },
  {
    icon: Sparkles,
    title: "Senaryo üretilsin",
    desc: "Rolün gerçek işine yakın, kısa ve tek oturumda çözülebilen bir iş örneği hazırlanır.",
  },
  {
    icon: ScanSearch,
    title: "Aday çözsün",
    desc: "Aday problemi çözer ve gerekçesini yazar. Ezberlenmiş soru havuzu yok, iş var.",
  },
  {
    icon: ShieldCheck,
    title: "Kanıtı okuyun",
    desc: "Rapor kimin ne kanıtladığını ve görüşmede neyin doğrulanacağını açık açık söyler.",
  },
];

export default function LandingPage() {
  const roles = roleBeltItems();
  const featuredGuides = GUIDES.slice(0, 3);

  return (
    <MarketingShell>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-40 -z-10 h-[420px] bg-[radial-gradient(680px_320px_at_50%_0%,hsl(var(--primary)/0.14),transparent_70%)]"
        />
        <div className="container grid items-center gap-14 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div>
            <Badge
              variant="outline"
              shape="pill"
              className="mb-5 gap-1.5 motion-safe:animate-fade-in-up"
            >
              <ShieldCheck className="h-3 w-3" />
              İş örneğine dayalı aday değerlendirme
            </Badge>

            {/* Gecikme SATIR İÇİ veriliyor: Tailwind'in `animate-*` utility'si
                `animation` KISAYOLUNU basar, o da animation-delay'i sıfırlar →
                ayrı bir [animation-delay:…] sınıfı sessizce ezilir. */}
            <h1
              style={{ animationDelay: "80ms" }}
              className="text-balance font-display text-4xl font-semibold tracking-tight text-foreground motion-safe:animate-fade-in-up sm:text-5xl lg:text-h1"
            >
              Adayı CV&apos;den değil,
              <span className="block text-primary">işten tanıyın.</span>
            </h1>

            <p
              style={{ animationDelay: "170ms" }}
              className="mt-6 max-w-xl text-b1 text-muted-foreground motion-safe:animate-fade-in-up"
            >
              NEDA açık pozisyonunuzu gerçek bir iş örneğine çevirir. Aday
              problemi çözer, NEDA çıktıyı okunabilir kanıta dönüştürür — kim
              işi yapabiliyor, görüşmeden önce görürsünüz.
            </p>

            <div
              style={{ animationDelay: "260ms" }}
              className="mt-8 flex flex-wrap items-center gap-3 motion-safe:animate-fade-in-up"
            >
              <Button asChild size="lg" className="gap-2">
                <Link href="/iletisim">
                  Demo talep et <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/nasil-calisir">Nasıl çalışır</Link>
              </Button>
            </div>

            <dl
              style={{ animationDelay: "340ms" }}
              className="mt-10 grid max-w-lg grid-cols-1 gap-5 border-t border-border pt-6 motion-safe:animate-fade-in-up sm:grid-cols-3"
            >
              {[
                ["Tek oturum", "Aday senaryoyu bir oturumda bitirir"],
                ["Açıklanabilir", "Her puanın arkasında yazılı gerekçe var"],
                ["Karar sizin", "NEDA eler değil, kanıt sunar"],
              ].map(([term, detail]) => (
                <div key={term}>
                  <dt className="text-b3-semibold text-foreground">{term}</dt>
                  <dd className="mt-1 text-b4 text-muted-foreground">
                    {detail}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div
            style={{ animationDelay: "220ms" }}
            className="motion-safe:animate-fade-in-up"
          >
            <HeroCardCluster />
          </div>
        </div>
      </section>

      {/* ── Rol şeridi (sonsuz kemer) ────────────────────────────────────── */}
      <section
        aria-labelledby="rol-seridi"
        className="relative isolate overflow-hidden border-y border-border bg-neda-950 py-10"
      >
        {/* Sabit koyu bant: burada tema token'ı (bg-card/bg-muted) KULLANILMAZ,
            dark modda invert olup bandı kaybederler. Renk marka rampasından
            geliyor, iki temada da aynı. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(700px_260px_at_50%_-40%,#3b2fd9_0%,transparent_65%)] opacity-70" />
        </div>

        <div className="container mb-6">
          <p
            id="rol-seridi"
            className="text-b4-semibold uppercase tracking-[0.14em] text-neda-200"
          >
            NEDA&apos;nın senaryo ürettiği roller
          </p>
        </div>

        <Marquee durationSec={34} gapPx={12} fade>
          {roles.map((role) => (
            <span
              key={role.id}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-neda-400/20 bg-neda-50/[0.07] px-4 py-2.5 text-b3-medium text-neda-50 backdrop-blur"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-bridge-400" />
              {role.label}
            </span>
          ))}
        </Marquee>

        <Marquee
          durationSec={44}
          gapPx={12}
          reverse
          fade
          className="mt-3 opacity-70"
        >
          {roles.map((role) => (
            <span
              key={`${role.id}-family`}
              className="inline-flex items-center whitespace-nowrap rounded-xl border border-neda-400/10 px-4 py-2 text-b4 text-neda-200"
            >
              {role.family}
            </span>
          ))}
        </Marquee>
      </section>

      {/* ── Nasıl çalışır ────────────────────────────────────────────────── */}
      <section className="container py-16 sm:py-20">
        <Reveal>
          <div className="max-w-2xl">
            <h2 className="font-display text-h4 tracking-tight text-foreground">
              Dört adımda ilandan kanıta
            </h2>
            <p className="mt-3 text-b2 text-muted-foreground">
              NEDA aday havuzunu sıralamaz. Rolün iş probleminden başlar, adayın
              ürettiği çıktıyı okur ve görüşmeye somut bir gündemle girmenizi
              sağlar.
            </p>
          </div>
        </Reveal>

        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <Reveal key={step.title} delay={0.07 * index} as="li">
              <Card
                interactive
                className="h-full rounded-card border-border/80 p-6"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <step.icon className="h-5 w-5" />
                </span>
                <p className="mt-4 text-b4-semibold uppercase tracking-wide text-muted-foreground">
                  Adım {index + 1}
                </p>
                <p className="mt-1 text-b1-semibold text-foreground">
                  {step.title}
                </p>
                <p className="mt-2 text-b3 text-muted-foreground">
                  {step.desc}
                </p>
              </Card>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* ── Değerlendirme eksenleri ──────────────────────────────────────── */}
      <section className="border-y border-border bg-card">
        <div className="container py-16 sm:py-20">
          <Reveal>
            <div className="max-w-2xl">
              <h2 className="font-display text-h4 tracking-tight text-foreground">
                Raporun okuduğu altı eksen
              </h2>
              <p className="mt-3 text-b2 text-muted-foreground">
                Tek bir uyum yüzdesi bir kararı taşıyamaz. NEDA sinyali
                ayrıştırır: teknik kanıt, iletişim ve doğrulanması gerekenler
                ayrı ayrı durur.
              </p>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EVALUATION_AXES.map((axis, index) => (
              <Reveal key={axis.title} delay={0.06 * index}>
                <SpotlightCard className="h-full rounded-card">
                  <Card className="h-full rounded-card border-border/80 transition-colors duration-300 hover:border-primary/30">
                    <CardContent className="p-6">
                      <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-md bg-muted text-foreground transition-colors duration-300 group-hover/spot:bg-primary/10 group-hover/spot:text-primary">
                        <axis.icon className="h-5 w-5" />
                      </div>
                      <p className="text-b2-semibold text-foreground">
                        {axis.title}
                      </p>
                      <p className="mt-2 text-b3 text-muted-foreground">
                        {axis.desc}
                      </p>
                    </CardContent>
                  </Card>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── İşveren rehberi ──────────────────────────────────────────────── */}
      <section className="container py-16 sm:py-20">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-h4 tracking-tight text-foreground">
                İşveren rehberi
              </h2>
              <p className="mt-3 text-b2 text-muted-foreground">
                İşe alım ekipleri için uygulanabilir notlar: iş örneği nasıl
                yazılır, yapay zekâ destekli değerlendirmede KVKK nasıl işler,
                mülakat neyi doğrulamalı.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/rehber">Tüm rehberler</Link>
            </Button>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {featuredGuides.map((guide, index) => (
            <Reveal key={guide.slug} delay={0.06 * index}>
              <Card
                interactive
                className="group h-full rounded-card border-border/80 p-6"
              >
                <Badge variant="muted" size="sm" shape="pill">
                  {guide.category}
                </Badge>
                <h3 className="mt-4 text-b1-semibold text-foreground">
                  <Link href={`/rehber/${guide.slug}`} className="after:absolute after:inset-0">
                    {guide.title}
                  </Link>
                </h3>
                <p className="mt-2 text-b3 text-muted-foreground">
                  {guide.excerpt}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-b3-medium text-primary">
                  Oku
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-brand group-hover:translate-x-1" />
                </span>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── SSS ──────────────────────────────────────────────────────────── */}
      <section className="border-t border-border bg-card">
        <div className="container grid gap-10 py-16 sm:py-20 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <div>
              <h2 className="font-display text-h4 tracking-tight text-foreground">
                Sık sorulanlar
              </h2>
              <p className="mt-3 text-b2 text-muted-foreground">
                Aklınıza takılan başka bir şey varsa yazın; aynı gün dönüş
                yapıyoruz.
              </p>
              <Button asChild variant="outline" className="mt-6">
                <Link href="/sss">Tüm sorular</Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <Accordion type="single" collapsible className="w-full">
              {HOME_FAQ.map((item) => (
                <AccordionItem key={item.question} value={item.question}>
                  <AccordionTrigger>{item.question}</AccordionTrigger>
                  <AccordionContent>{item.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </div>
      </section>

      {/* ── Kapanış çağrısı ──────────────────────────────────────────────── */}
      <section className="container py-16 sm:py-20">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-card border border-border bg-neda-950 p-8 sm:p-12">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(520px_240px_at_15%_0%,#3b2fd9_0%,transparent_65%)]"
            />
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <p className="font-display text-h5 text-neda-50">
                  Bir sonraki pozisyonu iş örneğiyle açın.
                </p>
                <p className="mt-3 text-b2 text-neda-200">
                  Kendi ilanınızla kısa bir demo kuralım: NEDA&apos;nın o rol
                  için ürettiği senaryoyu ve raporun nasıl okunduğunu birlikte
                  gözden geçirelim.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" variant="accent" className="gap-2">
                  <Link href="/iletisim">
                    Demo talep et <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-neda-400/30 bg-neda-50/10 text-neda-50 hover:bg-neda-50/20 hover:text-neda-50"
                >
                  <Link href="/auth/register/company">Firma hesabı oluştur</Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </MarketingShell>
  );
}
