import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Clock3,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { NedaLogo } from "@/components/brand/neda-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { nedworkUrl } from "@/lib/site-config";
import {
  DynamicScenarioApplication,
  ScenarioPackageUnavailableState,
} from "@/components/candidate/dynamic-scenario-application";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  buildCandidateApplyInitialProfile,
  type CandidateApplyInitialProfile,
} from "@/lib/candidate-apply-session";
import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import {
  buildCandidateScenarioPackageDto,
  isCandidateScenarioPackageProjectionError,
} from "@/lib/candidate-scenario-package";
import { getPublicJobApplyState } from "@/lib/public-jobs";
import { getReadyScenarioPackageById } from "@/lib/scenario-packages-db";
import { cookies } from "next/headers";
import {
  NEDWORK_HANDOFF_COOKIE,
  verifyNedworkApplyToken,
} from "@/lib/nedwork-bridge";

export const dynamic = "force-dynamic";

export default async function PublicJobApplyPage({
  params,
}: {
  params: { jobAnalysisId: string };
}) {
  const applyState = await getPublicJobApplyState(params.jobAnalysisId);
  if (!applyState) notFound();
  if (applyState.state === "PAUSED") {
    return <ClosedJobState />;
  }

  const job = applyState.job;
  if (!job?.scenarioPackage) notFound();

  const scenarioPackage = await getReadyScenarioPackageById(job.scenarioPackage.id);
  if (!scenarioPackage) notFound();
  const session = await getSessionUser();
  const candidateSession =
    session?.user.role === "CANDIDATE" ? session : null;
  let initialProfile: CandidateApplyInitialProfile | undefined = candidateSession
    ? buildCandidateApplyInitialProfile(candidateSession)
    : undefined;
  if (!initialProfile) {
    const handoff = cookies().get(NEDWORK_HANDOFF_COOKIE)?.value;
    const claims = handoff ? verifyNedworkApplyToken(handoff) : null;
    if (claims?.jobAnalysisId === params.jobAnalysisId) {
      initialProfile = {
        fullName: [claims.name, claims.surname].filter(Boolean).join(" ").trim(),
        email: claims.email,
        phone: claims.phone ?? "",
      };
    }
  }

  let candidateScenarioPackage = null;
  try {
    candidateScenarioPackage = buildCandidateScenarioPackageDto(scenarioPackage);
  } catch (error) {
    if (!isCandidateScenarioPackageProjectionError(error)) throw error;
  }

  const partnerHref = nedworkUrl() ?? undefined;

  return (
    <div data-density="reading" className="app-canvas min-h-screen">
      {/*
       * Adayın Nedwork'ten düştüğü İLK ekran burası — projenin çıkış noktası.
       * Başlık üç soruyu aynı anda cevaplamak zorunda: "neredeyim", "hangi
       * pozisyon", "buradan nasıl çıkarım". Marka bağı `link`: aday geldiği
       * yere dönebilsin (env yoksa düz metne düşer, bozuk href basılmaz).
       */}
      <header className="no-print sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <NedaLogo
                partner={partnerHref ? "link" : "text"}
                partnerHref={partnerHref}
              />
              <Link
                href="/jobs"
                className="inline-flex items-center gap-1.5 text-b4 text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Açık ilanlara dön
              </Link>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant="outline" shape="pill" className="gap-1.5">
                <BriefcaseBusiness className="h-3.5 w-3.5" />
                {scenarioPackage.jobAnalysis.companyName}
              </Badge>
              <span className="text-b3-medium text-foreground">
                {scenarioPackage.jobAnalysis.jobTitle}
              </span>
              <span className="text-b3 text-muted-foreground">
                {scenarioPackage.jobAnalysis.roleFamily} ·{" "}
                {scenarioPackage.jobAnalysis.seniority}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <HeaderAccountLink session={session} />
          </div>
        </div>
      </header>

      {/*
       * Beklenti şeridi. Rehberdeki terk oranı analizinin doğrudan uygulaması:
       * aday ne kadar süreceğini ve neyin ölçüldüğünü bilmeden başlamak
       * istemiyor. Üç cümle, formdan önce.
       */}
      <div className="border-b border-border bg-muted/40">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-b4 text-muted-foreground sm:px-6">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="h-3.5 w-3.5" />
            Tek oturumda tamamlanır
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Ezber soru yok; rolün gerçek işine benzeyen bir görev
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Değerlendirme yazılı gerekçeyle yapılır
          </span>
        </div>
      </div>

      {/* `container` yerine kendi genişliği: bu ekran ürünün çalışma yüzeyi,
          1440'lık bir monitörde metni orta şeride sıkıştırmak yerine 1600'e
          kadar açılıyor (tasarım sistemi §4'teki `work` genişliği bu yüzey için
          bilinçli olarak aşılıyor — aday hem senaryoyu hem materyali yan yana
          görmek zorunda). */}
      <main className="mx-auto w-full max-w-[1600px] px-4 py-6 pb-16 sm:px-6">
        {candidateScenarioPackage ? (
          <DynamicScenarioApplication
            scenarioPackage={candidateScenarioPackage}
            initialProfile={initialProfile}
          />
        ) : (
          <ScenarioPackageUnavailableState />
        )}
      </main>
    </div>
  );
}

function HeaderAccountLink({ session }: { session: SessionUser | null }) {
  if (session?.user.role === "CANDIDATE") {
    return (
      <Link
        href="/candidate"
        className="rounded-md px-3 py-1.5 text-b3-medium text-foreground transition-colors hover:bg-muted"
      >
        {session.user.name?.trim() || "Aday paneli"}
      </Link>
    );
  }

  return (
    <Link
      href="/auth/login"
      className="rounded-md px-3 py-1.5 text-b3 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      Aday hesabına giriş
    </Link>
  );
}

/**
 * İlan başvuruya kapalıyken gösterilir. Çıkmaz sokak bırakmıyoruz: aday buraya
 * çoğu zaman Nedwork'teki bir bağlantıdan gelir, elinde tek bir "kapalı" cümlesi
 * kalırsa geri dönecek yeri olmaz.
 */
function ClosedJobState() {
  return (
    <div className="app-canvas flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-card border border-border bg-card p-8 text-center shadow-card">
        <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <BriefcaseBusiness className="h-5 w-5" />
        </span>
        <h1 className="mt-5 font-display text-h6 text-foreground">
          Bu ilan şu anda yeni başvuru kabul etmiyor
        </h1>
        <p className="mt-2 text-b3 text-muted-foreground">
          İlan tekrar açılırsa bu bağlantı üzerinden başvurabilirsiniz.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href="/jobs">Diğer açık ilanlar</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
