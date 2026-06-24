"use client";

import { useRouter } from "next/navigation";
import { Github } from "lucide-react";
import { useApplication } from "@/components/candidate/application-provider";
import { FlowFooter } from "@/components/candidate/flow-progress";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { WORK_STYLE_QUESTIONS } from "@/data/mock/work-style";
import { cn } from "@/lib/utils";

const SCALE = [1, 2, 3, 4, 5];

// Eski github + motivation + workstyle adımları tek sayfada birleştirildi.
// Aday başvurusunun en yorucu kısmı (arka arkaya üç tam-sayfa adımı) artık
// tek "Seni tanıyalım" ekranı; alan state'leri ve doğrulama kuralları aynen
// korunur, yalnızca akış kısalır.
export default function AboutYouPage() {
  const router = useRouter();
  const { state, update } = useApplication();

  const g = state.githubProject;
  const repositoryUrl = g.repositoryUrl.trim();
  const repositoryUrlInvalid =
    repositoryUrl.length > 0 && !isBlankOrValidGithubRepositoryUrl(repositoryUrl);

  const m = state.motivation;
  const motivationOk = m.trim().length > 80;
  const motivationWarning =
    m.trim() && m.trim().length < 80
      ? "Bu not çok kısa kalırsa motivasyon ve rol bağlamı zayıf okunabilir."
      : "";

  const answers = state.workStyleAnswers;
  const setAnswer = (id: string, value: number) => {
    update("workStyleAnswers", { ...answers, [id]: value });
  };
  const workStyleOk = WORK_STYLE_QUESTIONS.every(
    (q) => typeof answers[q.id] === "number"
  );

  const canContinue = !repositoryUrlInvalid && motivationOk && workStyleOk;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Github className="h-5 w-5" /> GitHub projesi
            <span className="text-xs font-normal text-muted-foreground">
              (opsiyonel)
            </span>
          </CardTitle>
          <CardDescription>
            Bu rolle alakalı bir GitHub deposu veya kısa proje notu
            paylaşabilirsin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="repo">Repository URL</Label>
            <Input
              id="repo"
              placeholder="https://github.com/kullaniciadi/proje"
              value={g.repositoryUrl}
              onChange={(e) =>
                update("githubProject", { ...g, repositoryUrl: e.target.value })
              }
            />
            {repositoryUrlInvalid && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                Lütfen geçerli bir GitHub repository URL’si girin veya bu alanı boş bırakın.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">
              Proje hakkında kısa not{" "}
              <span className="text-xs font-normal text-muted-foreground">
                (opsiyonel)
              </span>
            </Label>
            <Textarea
              id="note"
              placeholder="Bu projede senin sorumluluğun neydi? Hangi frontend problemini çözüyor?"
              value={g.projectNote}
              onChange={(e) =>
                update("githubProject", { ...g, projectNote: e.target.value })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Motivasyon</CardTitle>
          <CardDescription>
            Bu role neden uygun olduğunu düşünüyorsun? Benzer bir ürün ekranı,
            API entegrasyonu veya frontend probleminde nasıl sorumluluk aldığını
            kısa anlat.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            className="min-h-[180px]"
            placeholder="Örnek: Son projemde tablo + filtre + pagination ekranında race condition'ı..."
            value={m}
            onChange={(e) => update("motivation", e.target.value)}
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>En az birkaç cümle yazman önerilir.</span>
            <span>{m.trim().length} karakter</span>
          </div>
          {motivationWarning && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
              {motivationWarning}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Çalışma tarzı sinyalleri</CardTitle>
          <CardDescription>
            Doğru veya yanlış cevap yok. İki uç da profesyonel çalışma
            eğilimidir; sana en yakın davranışı seç.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-7">
          {WORK_STYLE_QUESTIONS.map((q, idx) => {
            const selected = answers[q.id];
            return (
              <div key={q.id} className="space-y-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                    {idx + 1}
                  </span>
                  <p className="text-sm font-medium">{q.question}</p>
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 pl-9">
                  <span className="text-xs text-muted-foreground">
                    {q.leftLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {SCALE.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setAnswer(q.id, v)}
                        className={cn(
                          "h-8 w-8 rounded-full border text-xs font-medium transition-colors",
                          selected === v
                            ? "border-foreground bg-foreground text-background"
                            : "border-border bg-card text-muted-foreground hover:border-foreground/50"
                        )}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <span className="text-right text-xs text-muted-foreground">
                    {q.rightLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <FlowFooter
        backHref="/apply/follow-up"
        nextDisabled={!canContinue}
        onNext={() => router.push("/apply/complete")}
        nextLabel="Başvuruyu gönder"
        hint={
          canContinue ? undefined : "GitHub opsiyonel; motivasyon ve çalışma tarzı zorunlu."
        }
      />
    </div>
  );
}

function normalizeOptionalUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function isBlankOrValidGithubRepositoryUrl(value: string) {
  const normalized = normalizeOptionalUrl(value);
  if (!normalized) return true;
  return /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/?$/i.test(
    normalized
  );
}
