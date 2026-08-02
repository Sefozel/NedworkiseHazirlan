"use client";

import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Clock,
  Code2,
  FileCode2,
  Layers,
  Lightbulb,
  Search,
  Wrench,
} from "lucide-react";
import { useApplication } from "@/components/candidate/application-provider";
import { FlowFooter } from "@/components/candidate/flow-progress";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const MIN_CHARS = 30;

const SETUP_FACTS = [
  { icon: Layers, label: "Stack", value: "React + TypeScript" },
  { icon: Code2, label: "Veri kaynağı", value: "REST API" },
  { icon: Clock, label: "Beklenen süre", value: "~10 dk" },
];

const EVAL_POINTS = [
  "Problemi nasıl ayrıştırdığın",
  "Hatayı tekrar üretme stratejin",
  "Kalıcı çözüm önerin (geçici fix değil)",
];

export default function ScenarioPage() {
  const router = useRouter();
  const { state, update } = useApplication();
  const s = state.scenario;

  const valid = {
    problem: s.problemAnalysis.trim().length > MIN_CHARS,
    debug: s.debuggingApproach.trim().length > MIN_CHARS,
    solution: s.proposedSolution.trim().length > MIN_CHARS,
  };
  const canContinue = valid.problem && valid.debug && valid.solution;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Brief header */}
      <div>
        <Badge variant="outline" className="mb-2 gap-1.5">
          <FileCode2 className="h-3 w-3" />
          Teknik senaryo
        </Badge>
        <h1 className="text-2xl font-semibold tracking-tight">
          Ürün listeleme ekranında filtreleme hatası
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Bu adımda, gerçek bir frontend probleminde nasıl düşündüğünü görmek
          istiyoruz. Tek bir doğru cevap yok — yaklaşımın değerlendirilir.
        </p>
      </div>

      <details className="rounded-lg border border-border bg-card lg:hidden">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">
          Senaryo özeti ve kontrol listesi
        </summary>
        <div className="border-t border-border p-3">
          <ScenarioContextPanel />
        </div>
      </details>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Answer form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cevabın</CardTitle>
            <CardDescription>
              Üç ana alan zorunludur. Kod örneği opsiyoneldir ama kanıt değerini
              artırır.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
          <AnswerBlock
            icon={Search}
            num={1}
            id="problem"
            label="Problem analizi"
            hint="Bu davranışın olası kökleri ne olabilir? State, veri akışı, async timing..."
            value={s.problemAnalysis}
            onChange={(v) => update("scenario", { ...s, problemAnalysis: v })}
            valid={valid.problem}
          />
          <AnswerBlock
            icon={Wrench}
            num={2}
            id="debug"
            label="Debugging yaklaşımı"
            hint="Bu sorunu nasıl reproduce edip izini sürerdin? Hangi araçları kullanırdın?"
            value={s.debuggingApproach}
            onChange={(v) => update("scenario", { ...s, debuggingApproach: v })}
            valid={valid.debug}
          />
          <AnswerBlock
            icon={Lightbulb}
            num={3}
            id="solution"
            label="Önerdiğin çözüm"
            hint="Kalıcı çözümün ne olurdu? State modelin, request yönetimi, error handling..."
            value={s.proposedSolution}
            onChange={(v) => update("scenario", { ...s, proposedSolution: v })}
            valid={valid.solution}
          />

          <div className="space-y-2 border-t border-border pt-5">
            <Label htmlFor="snippet" className="flex items-center gap-2">
              <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
              Kod örneği
              <span className="text-xs font-normal text-muted-foreground">
                (opsiyonel)
              </span>
            </Label>
            <Textarea
              id="snippet"
              className="min-h-[140px] font-mono text-xs"
              placeholder={"useEffect(() => {\n  // ...\n}, [filter]);"}
              value={s.codeSnippet}
              onChange={(e) =>
                update("scenario", { ...s, codeSnippet: e.target.value })
              }
            />
            <p className="text-[11px] text-muted-foreground">
              Kod örneği eklemek, raporda &quot;somut kanıt&quot; olarak iletilir.
            </p>
          </div>
          </CardContent>
        </Card>

        <aside className="hidden lg:sticky lg:top-5 lg:block lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:pr-1">
          <ScenarioContextPanel />
        </aside>
      </div>

      <FlowFooter
        backHref="/apply/skills"
        nextDisabled={!canContinue}
        onNext={() => router.push("/apply/follow-up")}
        hint={
          canContinue
            ? undefined
            : `Her alan en az ${MIN_CHARS} karakter olmalı`
        }
      />
    </div>
  );
}

function ScenarioContextPanel() {
  return (
    <div className="space-y-4">
      <Card className="border-border/70">
        <CardContent className="grid gap-4 p-4 sm:grid-cols-3 lg:grid-cols-1">
          {SETUP_FACTS.map((f) => (
            <div key={f.label} className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                <f.icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {f.label}
                </p>
                <p className="text-sm font-medium">{f.value}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Senaryo</CardTitle>
          <CardDescription>
            Cevap yazarken bu bağlamı referans al.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed">
          <p>
            Bir SaaS panelinde ürün listeleme ekranı var. Ekranda{" "}
            <strong>ürün listesi</strong>, <strong>kategori filtresi</strong>,{" "}
            <strong>arama input&apos;u</strong>, <strong>loading state</strong> ve{" "}
            <strong>hata mesajı</strong> bulunuyor. Veriler REST API üzerinden
            geliyor.
          </p>

          <div className="overflow-hidden rounded-md border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40">
            <div className="flex items-center gap-2 border-b border-rose-200 dark:border-rose-900/50 bg-rose-100/60 dark:bg-rose-900/30 px-4 py-2 text-rose-900 dark:text-rose-300">
              <AlertCircle className="h-4 w-4" />
              <p className="text-xs font-semibold uppercase tracking-wider">
                Bildirilen sorun
              </p>
            </div>
            <ul className="space-y-1.5 px-4 py-3 text-sm text-rose-900 dark:text-rose-300">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                Kategori filtresi seçildiğinde liste bazen{" "}
                <strong>yanlış güncelleniyor</strong>.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                Bazen <strong>eski veri ekranda kalıyor</strong>.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                Bazen <strong>loading state doğru çalışmıyor</strong>.
              </li>
            </ul>
          </div>

          <div className="rounded-md border border-border bg-muted/40 p-4">
            <div className="flex items-center gap-2 text-foreground">
              <Lightbulb className="h-4 w-4 text-accent" />
              <p className="text-xs font-semibold uppercase tracking-wider">
                Bu adımda ne aranıyor
              </p>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {EVAL_POINTS.map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-foreground/60" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AnswerBlock({
  icon: Icon,
  num,
  id,
  label,
  hint,
  value,
  onChange,
  valid,
}: {
  icon: React.ComponentType<{ className?: string }>;
  num: number;
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  valid: boolean;
}) {
  const chars = value.trim().length;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label
          htmlFor={id}
          className="flex items-center gap-2 text-sm font-semibold"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-tiny-semibold text-primary-foreground">
            {num}
          </span>
          <Icon className="h-4 w-4 text-muted-foreground" />
          {label}
        </Label>
        <span
          className={cn(
            "inline-flex items-center gap-1 text-tiny tabular-nums",
            valid
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-muted-foreground"
          )}
        >
          {chars} karakter
          {valid && <Check aria-hidden className="h-3 w-3" />}
        </span>
      </div>
      <Textarea
        id={id}
        placeholder={hint}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[110px]"
      />
      {answerQualityWarning(value) && (
        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
          {answerQualityWarning(value)}
        </p>
      )}
    </div>
  );
}

function answerQualityWarning(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Boş bırakabilirsiniz; ancak bu alan değerlendirme kanıtınızı zayıflatabilir.";
  }
  const normalized = trimmed.toLocaleLowerCase("tr-TR");
  const compact = normalized.replace(/\s+/g, "");
  const hasTechnicalTerm =
    /sql|event|dashboard|funnel|metric|metrik|segment|api|db|veri|log|cache|state|request|response|test|debug|user_id|timestamp|query|sorgu|tablo|tracking/i.test(
      trimmed
    );
  const words = normalized
    .split(/\s+/)
    .filter((word) => /[a-zçğıöşü]{3,}/i.test(word));
  const looksNonsense =
    /^(?:as+d+)+a*$|^asdf\w*$|^qwerty\w*$|^123+123*$|^(?:test|deneme|bilmiyorum|yok|hayır|hayir|no|-|n\/?a)$/.test(
      normalized
    ) ||
    /^\d+$/.test(compact) ||
    /^(\w{2,5})\1{2,}$/.test(compact);
  if (looksNonsense || (trimmed.length < 30 && !hasTechnicalTerm && words.length < 5)) {
    return "Bu yanıt teknik değerlendirme için yeterli görünmüyor. Daha açıklayıcı yazabilir veya boş kabul ederek devam edebilirsiniz.";
  }
  return "";
}
