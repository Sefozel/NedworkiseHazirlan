import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { MarketingShell } from "@/components/site/marketing-shell";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GUIDES, guideBySlug } from "@/lib/marketing/guides";

type Params = { params: { slug: string } };

/** Statik üretim: içerik kod içinde, çalışma zamanında değişmiyor. */
export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export function generateMetadata({ params }: Params): Metadata {
  const guide = guideBySlug(params.slug);
  if (!guide) return { title: "Rehber — NEDA" };
  return {
    title: `${guide.title} — NEDA işveren rehberi`,
    description: guide.excerpt,
  };
}

const dateFormatter = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default function GuidePage({ params }: Params) {
  const guide = guideBySlug(params.slug);
  if (!guide) notFound();

  const related = GUIDES.filter((item) => item.slug !== guide.slug).slice(0, 2);

  return (
    <MarketingShell>
      <article>
        <header className="border-b border-border">
          <div className="container max-w-3xl py-12 sm:py-16">
            <Link
              href="/rehber"
              className="inline-flex items-center gap-1.5 text-b3 text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              İşveren rehberi
            </Link>

            <Badge variant="muted" shape="pill" className="mt-6">
              {guide.category}
            </Badge>

            <h1 className="mt-4 text-balance font-display text-h3 tracking-tight text-foreground">
              {guide.title}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-b4 text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {guide.readingMinutes} dk okuma
              </span>
              <time dateTime={guide.updated}>
                Güncellendi: {dateFormatter.format(new Date(guide.updated))}
              </time>
            </div>
          </div>
        </header>

        <div className="container max-w-3xl py-12 sm:py-14">
          <p className="text-b1 text-foreground">{guide.intro}</p>

          <div className="mt-12 space-y-12">
            {guide.sections.map((section, index) => (
              <Reveal key={section.heading} delay={0.03 * index}>
                <section>
                  <h2 className="font-display text-h6 tracking-tight text-foreground">
                    {section.heading}
                  </h2>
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
                  {section.list ? (
                    <ul className="mt-5 space-y-2.5 rounded-card border border-border bg-card p-5">
                      {section.list.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                          <span className="text-b3 text-foreground">{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <aside className="mt-14 rounded-card border border-primary/25 bg-primary/[0.04] p-6">
              <h2 className="text-b1-semibold text-foreground">
                Uygulanabilir çıktı
              </h2>
              <ul className="mt-4 space-y-3">
                {guide.takeaways.map((takeaway) => (
                  <li key={takeaway} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span className="text-b3 text-foreground">{takeaway}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </Reveal>
        </div>
      </article>

      <section className="border-t border-border bg-card">
        <div className="container py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-h6 tracking-tight text-foreground">
              Devamı
            </h2>
            <Button asChild variant="outline" size="sm">
              <Link href="/rehber">Tüm rehberler</Link>
            </Button>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {related.map((item) => (
              <Card
                key={item.slug}
                interactive
                className="group relative rounded-card border-border/80 p-6"
              >
                <Badge variant="muted" size="sm" shape="pill">
                  {item.category}
                </Badge>
                <h3 className="mt-3 text-b1-semibold text-foreground">
                  <Link
                    href={`/rehber/${item.slug}`}
                    className="after:absolute after:inset-0"
                  >
                    {item.title}
                  </Link>
                </h3>
                <p className="mt-2 text-b3 text-muted-foreground">
                  {item.excerpt}
                </p>
                <ArrowRight className="mt-4 h-4 w-4 text-primary transition-transform duration-300 ease-brand group-hover:translate-x-1" />
              </Card>
            ))}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
