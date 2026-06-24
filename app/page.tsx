import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  GitBranch,
  Layers,
  Bug,
  FileCode2,
  MessageSquare,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SiteHeader } from "@/components/candidate/site-header";
import { ROLE } from "@/data/mock/role";
import { getSessionUser } from "@/lib/auth/session";
import { roleHomePath } from "@/lib/auth/types";

const EVALUATION_AXES = [
  {
    icon: Layers,
    title: "Rol bazlı teknik senaryo",
    desc: "Firma bağlamından gerçek iş problemine yakın kısa değerlendirme üretir.",
  },
  {
    icon: FileCode2,
    title: "Yazılı teknik kanıt",
    desc: "Adayın neyi anladığını, neyi kanıtladığını ve neyin açık kaldığını gösterir.",
  },
  {
    icon: Workflow,
    title: "İşe hazırlık sinyali",
    desc: "Adayın rolde karşılaşacağı problem diline ve ekip beklentisine yakınlığını ölçer.",
  },
  {
    icon: Bug,
    title: "Görüşme doğrulama planı",
    desc: "Firma için hangi noktaların mülakatta netleştirilmesi gerektiğini çıkarır.",
  },
  {
    icon: GitBranch,
    title: "Proje ve çıktı kanıtı",
    desc: "Adayın sunduğu repo, proje notu veya teknik çıktı sinyalini ayrı tutar.",
  },
  {
    icon: MessageSquare,
    title: "İletişim ve English Role Fit",
    desc: "Rol gerektiriyorsa kısa teknik İngilizce iletişim sinyalini ayrıca raporlar.",
  },
];

export default async function LandingPage() {
  const session = await getSessionUser();
  const panelHref = session ? roleHomePath(session.user.role ?? "") : null;

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <section className="container py-16 sm:py-20">
        <div className="grid items-start gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <Badge variant="outline" className="mb-4 gap-1.5">
              <ShieldCheck className="h-3 w-3" />
              NEDWORK çatı markası · İşeHazır ana ürün
            </Badge>
            <h1 className="text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              NEDWORK İşeHazır
              <span className="block text-accent">
                Adayı sadece seçmez, işe hazırlar.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
              Firmaların adayları rol bazlı değerlendirmesini ve işe hazır hale
              getirmesini sağlayan NEDA destekli platform.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              NEDWORK büyük vizyonu temsil eder. İşeHazır, firmalara sunulan
              ana üründür. NEDA ise bu ürünün içinde çalışan AI değerlendirme
              motorudur: rol bağlamını teknik senaryoya çevirir, aday cevabını
              kanıt düzeyinde okur ve görüşmede neyin doğrulanması gerektiğini
              açıklar.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/auth/register/company">
                <Button size="lg" className="gap-2">
                  Firma hesabı oluştur <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/auth/login">
                <Button size="lg" variant="outline">
                  Giriş yap
                </Button>
              </Link>
              <Link href="/jobs">
                <Button size="lg" variant="outline">
                  Açık ilanları gör
                </Button>
              </Link>
              {panelHref ? (
                <Link href={panelHref}>
                  <Button size="lg" variant="secondary">
                    Panele git
                  </Button>
                </Link>
              ) : null}
              <span className="text-sm text-muted-foreground">
                Rol bazlı değerlendirme · işe hazırlık raporu · NEDA motoru
              </span>
            </div>

            <div className="mt-10 flex flex-wrap gap-2">
              {ROLE.stack.map((s) => (
                <Badge key={s} variant="secondary" className="text-xs">
                  {s}
                </Badge>
              ))}
            </div>
          </div>

          <Card className="border-border/80">
            <CardContent className="space-y-5 p-6">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Ürün vaadi
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    İşeHazır, adayları yalnızca sıralamak yerine role hazır
                    olup olmadıklarını açıklanabilir teknik kanıtlarla gösterir.
                    NEDA karar vermez; karar vericilere net doğrulama zemini
                    sağlar.
                  </p>
                </div>
              </div>
              <div className="rounded-md border border-border bg-muted/40 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  İşeHazır ne üretir?
                </p>
                <ul className="mt-3 space-y-2 text-sm">
                  {[
                    "Firma rol bağlamından teknik senaryo",
                    "Adayın yazılı teknik kanıt raporu",
                    "İngilizce Rol Uyumu gibi ek rol sinyalleri",
                    "Mülakatta doğrulanacak net sorular",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-xs text-muted-foreground">
                NEDA, İşeHazır ürününün AI değerlendirme motoru olarak çalışır.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-t border-border bg-card">
        <div className="container py-14">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight">
              Seçimden işe hazırlığa uzanan değerlendirme akışı
            </h2>
            <p className="mt-2 text-muted-foreground">
              İşeHazır, aday başvurusunu klasik CV skoru gibi okumaz. Rolün
              iş probleminden başlayarak teknik kanıt, iletişim sinyali ve
              görüşme doğrulama planını birlikte üretir.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EVALUATION_AXES.map((axis) => (
              <Card key={axis.title} className="border-border/80">
                <CardContent className="p-5">
                  <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-muted text-foreground">
                    <axis.icon className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold">{axis.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {axis.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="container py-12">
          <div className="flex flex-col items-start justify-between gap-6 rounded-lg border border-border bg-card p-8 sm:flex-row sm:items-center">
            <div>
              <p className="text-lg font-semibold">
                NEDWORK İşeHazır, aday değerlendirmesini işe hazırlık kararına bağlar.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                NEDA destekli motor, firmaya “aday neyi kanıtladı, neyi
                kanıtlamadı, görüşmede neyi doğrulamalısın?” cevabını verir.
              </p>
            </div>
            <Link href="/auth/register/company">
              <Button size="lg" className="gap-2">
                İşeHazır’ı kullanmaya başla <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8">
        <div className="container flex flex-col items-start justify-between gap-3 text-xs text-muted-foreground sm:flex-row">
          <p>NEDWORK İşeHazır · NEDA destekli pilot platform.</p>
          <div className="flex gap-4">
            <Link href="/jobs" className="hover:text-foreground">
              Açık ilanlar
            </Link>
            <Link href="/auth/login" className="hover:text-foreground">
              Giriş yap
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
