"use client";

import Link from "next/link";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, ShieldCheck } from "lucide-react";
import { useApplication } from "@/components/candidate/application-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function CompletePage() {
  const router = useRouter();
  const { state, hydrated, reset } = useApplication();
  const [submissionId, setSubmissionId] = React.useState<string | null>(null);
  const [candidateLoginEmail, setCandidateLoginEmail] = React.useState<
    string | null
  >(null);
  const [candidateAccountCreated, setCandidateAccountCreated] =
    React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [submitState, setSubmitState] = React.useState<
    "submitting" | "submitted" | "error"
  >("submitting");
  const submittedRef = React.useRef(false);
  const resettingRef = React.useRef(false);

  const normalizeOptionalUrl = React.useCallback((value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }, []);

  const clearDraftAndRestart = React.useCallback(() => {
    resettingRef.current = true;
    submittedRef.current = true;
    reset();
    setSubmissionId(null);
    setErrorMessage(null);
    setSubmitState("submitting");

    try {
      for (const storage of [window.localStorage, window.sessionStorage]) {
        const keys = Array.from({ length: storage.length }, (_, index) =>
          storage.key(index)
        ).filter(Boolean) as string[];

        for (const key of keys) {
          const normalized = key.toLowerCase();
          if (
            normalized.includes("neda") ||
            normalized.includes("application") ||
            normalized.includes("candidate") ||
            normalized.includes("draft")
          ) {
            storage.removeItem(key);
          }
        }
      }
    } catch {
      // ignore storage reset failures; provider state was already reset
    }

    router.replace("/apply/product-frontend-developer");
  }, [reset, router]);

  React.useEffect(() => {
    if (!hydrated) return;
    if (resettingRef.current) return;
    if (submittedRef.current) return;
    submittedRef.current = true;

    async function submitApplication() {
      try {
        const payload = {
          profile: {
            fullName: state.profile.fullName,
            email: state.profile.email,
            phone: state.profile.phone,
            linkedinUrl: normalizeOptionalUrl(state.profile.linkedinUrl),
            githubUrl: normalizeOptionalUrl(state.profile.githubUrl),
            experienceLevel: state.profile.experienceLevel,
          },
          selectedCoreSkillOptionIds: state.selectedCoreSkillOptionIds,
          selectedSupportingSkillOptionIds:
            state.selectedSupportingSkillOptionIds,
          scenario: {
            problemAnalysis: state.scenario.problemAnalysis,
            debuggingApproach: state.scenario.debuggingApproach,
            proposedSolution: state.scenario.proposedSolution,
            codeSnippet: state.scenario.codeSnippet.trim() || undefined,
          },
          technicalFollowUp: {
            criticalDecision:
              state.technicalFollowUp.criticalDecision.trim() || undefined,
            tradeoffChoice:
              state.technicalFollowUp.tradeoffChoice.trim() || undefined,
            reproductionPlan:
              state.technicalFollowUp.reproductionPlan.trim() || undefined,
            aiUsage: state.technicalFollowUp.aiUsage.trim() || undefined,
          },
          githubProject: {
            repositoryUrl: normalizeOptionalUrl(
              state.githubProject.repositoryUrl
            ),
            projectNote: state.githubProject.projectNote.trim() || undefined,
          },
          motivation: state.motivation,
          workStyleAnswers: state.workStyleAnswers,
        };

        const response = await fetch("/api/applications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const result = (await response.json().catch(() => null)) as {
          id?: string;
          error?: string;
          candidateAccountCreated?: boolean;
          candidateLoginEmail?: string;
        } | null;

        if (!response.ok) {
          const detail = friendlySubmissionError(response.status, result?.error);
          console.error("[Neda] Application submission failed", detail);
          setErrorMessage(detail);
          setSubmitState("error");
          return;
        }

        setSubmissionId(result?.id ?? null);
        setCandidateLoginEmail(result?.candidateLoginEmail ?? null);
        setCandidateAccountCreated(Boolean(result?.candidateAccountCreated));
        setSubmitState("submitted");
      } catch (error) {
        console.error("[Neda] Application submission request failed", error);
        setErrorMessage(DEFAULT_SUBMISSION_ERROR);
        setSubmitState("error");
      }
    }

    submitApplication();
  }, [hydrated, normalizeOptionalUrl, state]);

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardContent className="space-y-6 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold">
              {submitState === "error"
                ? "Başvuru iletilemedi"
                : "Başvurun başarıyla iletildi."}
            </h1>
            <p className="text-sm text-muted-foreground">
              {!hydrated || submitState === "submitting"
                ? "Cevapların değerlendirme kuyruğuna ekleniyor..."
                : submitState === "error"
                ? "Başvuru gönderilirken bir sorun oluştu. Taslağın tarayıcıda korunuyor; bilgileri kontrol edip tekrar deneyebilirsin."
                : `Teşekkürler${
                    state.profile.fullName ? `, ${state.profile.fullName}` : ""
                  }. Cevapların ekibin değerlendirme kuyruğuna eklendi. Geri dönüş genelde 5 iş günü içinde olur.`}
            </p>
            {submitState === "error" && errorMessage && (
              <div className="mx-auto max-w-xl rounded-md border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 p-3 text-left text-sm text-rose-900 dark:text-rose-300">
                {errorMessage}
              </div>
            )}
            {submissionId && (
              <p className="text-xs text-muted-foreground">
                Başvuru no: <span className="font-medium">{submissionId}</span>
              </p>
            )}
            {submitState === "submitted" && candidateLoginEmail && (
              <p className="mx-auto max-w-xl text-xs text-muted-foreground">
                {candidateAccountCreated
                  ? `NEDA aday hesabınız oluşturuldu. Aday paneline ${candidateLoginEmail} ve geçici şifre 123 ile giriş yapabilirsiniz.`
                  : "Aday hesabınız bu başvuruya bağlandı."}
              </p>
            )}
          </div>

          <div className="space-y-3 rounded-md border border-border bg-muted/40 p-5 text-left">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileText className="h-4 w-4" /> Başvurunun kanıt alanları
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">Profil</Badge>
              <Badge variant="secondary">
                Yetenek profili ({state.selectedCoreSkillOptionIds.length} ana ·{" "}
                {state.selectedSupportingSkillOptionIds.length} destekleyici)
              </Badge>
              <Badge variant="secondary">Senaryo cevabı</Badge>
              <Badge variant="secondary">Çözümü sahiplenme</Badge>
              <Badge variant="secondary">GitHub repo</Badge>
              <Badge variant="secondary">Motivasyon</Badge>
              <Badge variant="secondary">Çalışma tarzı</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Bu kanıtlar NEDA raporu olarak ekibin paneline iletilir. NEDA karar
              vermez, karar vericilere açıklanabilir aday kanıt raporu sunar.
            </p>
          </div>

          <div className="flex flex-col items-center gap-2 pt-2 sm:flex-row sm:justify-center">
            <Link href="/">
              <Button variant="outline">Ana sayfaya dön</Button>
            </Link>
            {submitState === "submitted" && (
              <Link href="/candidate">
                <Button className="gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Aday paneline git
                </Button>
              </Link>
            )}
            {submitState === "submitted" && (
              <Link href="/candidate/profile">
                <Button variant="outline">Profilini güçlendir</Button>
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={clearDraftAndRestart}
            className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Taslağı sıfırla
          </button>
        </CardContent>
      </Card>
    </div>
  );
}

const DEFAULT_SUBMISSION_ERROR =
  "Başvuru gönderilirken bir sorun oluştu. Lütfen bilgileri kontrol edip tekrar deneyin.";

function friendlySubmissionError(status: number, error?: string) {
  if (error && !/validation failed|invalid input|path:|zod|debug/i.test(error)) {
    return error;
  }
  if (status === 400) return DEFAULT_SUBMISSION_ERROR;
  return DEFAULT_SUBMISSION_ERROR;
}
