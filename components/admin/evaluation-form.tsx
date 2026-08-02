"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Bot,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Gauge,
  Github,
  HelpCircle,
  Mail,
  MessageSquareText,
  Save,
  Sparkles,
  Wand2,
  Clipboard,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ReportSection } from "@/components/company/report/report-section";
import { SegmentBadge, ConfidenceBadge } from "@/components/admin/segment-badge";
import { SKILL_AREAS } from "@/data/mock/skill-areas";
import { ROLE } from "@/data/mock/role";
import { WORK_STYLE_QUESTIONS } from "@/data/mock/work-style";
import { runFreshDraftEvaluation } from "@/lib/evaluation/run-draft-evaluation";
import { cn } from "@/lib/utils";
import { formatInitials, skillAreaScoreValue } from "@/lib/report";
import type {
  CandidateApplication,
  Evaluation,
  EvaluationSource,
  EvidenceConfidence,
  LevelFit,
  ScenarioTemplate,
  SkillArea,
  SkillAreaEvaluation,
  TechnicalFollowUpAnswers,
} from "@/types";

export function EvaluationForm({
  candidateId,
  candidate,
  initial,
  scenarioTemplate,
  initialRubricDebugJson,
  evaluatedRank,
}: {
  candidateId: string;
  candidate: CandidateApplication;
  initial: Evaluation;
  scenarioTemplate: ScenarioTemplate;
  initialRubricDebugJson?: string | null;
  evaluatedRank?: number;
}) {
  const router = useRouter();
  const [state, setState] = React.useState<Evaluation>(() =>
    normalizeEvaluation(initial)
  );
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [saveState, setSaveState] = React.useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [rubricDebugJson, setRubricDebugJson] = React.useState<string>(
    initialRubricDebugJson ?? ""
  );
  const [isRubricDebugOpen, setIsRubricDebugOpen] = React.useState(
    Boolean(initialRubricDebugJson)
  );
  const [copyState, setCopyState] = React.useState<"idle" | "copied" | "error">(
    "idle"
  );
  const isDynamicScenarioApplication =
    candidate.applicationSource === "READY_SCENARIO_PACKAGE";

  const setField = <K extends keyof Evaluation>(key: K, value: Evaluation[K]) =>
    setState((prev) => ({ ...prev, [key]: value }));

  const setScoreBreakdown = (
    key: keyof Evaluation["scoreBreakdown"],
    value: number | null | undefined
  ) =>
    setState((prev) => ({
      ...prev,
      scoreBreakdown: {
        ...prev.scoreBreakdown,
        [key]: value,
      },
    }));

  const setSkillArea = (
    key: SkillArea,
    patch: Partial<SkillAreaEvaluation>
  ) =>
    setState((prev) => ({
      ...prev,
      skillAreaScores: {
        ...prev.skillAreaScores,
        [key]: {
          ...normalizeSkillAreaScore(prev.skillAreaScores[key]),
          ...patch,
        },
      },
    }));

  const setList = (
    key:
      | "strengths"
      | "risks"
      | "interviewQuestions"
      | "seniorityInterviewCheckpoints"
      | "miniVerificationQuestions",
    idx: number,
    value: string
  ) =>
    setState((prev) => {
      const list = [...prev[key]];
      list[idx] = value;
      return { ...prev, [key]: list };
    });

  const addItem = (
    key:
      | "strengths"
      | "risks"
      | "interviewQuestions"
      | "seniorityInterviewCheckpoints"
      | "miniVerificationQuestions"
  ) =>
    setState((prev) => ({ ...prev, [key]: [...prev[key], ""] }));

  const removeItem = (
    key:
      | "strengths"
      | "risks"
      | "interviewQuestions"
      | "seniorityInterviewCheckpoints"
      | "miniVerificationQuestions",
    idx: number
  ) =>
    setState((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, i) => i !== idx),
    }));

  const applyDraftEvaluation = () => {
    if (isDynamicScenarioApplication) {
      setErrorMessage(
        "Bu paket soru-bazlı evaluator çalıştırılmadan generic taslak motoruyla puanlanamaz. Paketi v3 evaluator ile yeniden oluşturun."
      );
      setSaveState("error");
      return;
    }
    const draft = runFreshDraftEvaluation(candidate, { evaluatedRank });
    setState(draft.evaluation);
    setRubricDebugJson(JSON.stringify(draft.debugJson, null, 2));
    setIsRubricDebugOpen(true);
    setCopyState("idle");
    setSaveState("idle");
    setErrorMessage(null);
  };

  const copyRubricDebugJson = async () => {
    if (!rubricDebugJson) return;
    try {
      await navigator.clipboard.writeText(rubricDebugJson);
      setCopyState("copied");
      setTimeout(() => setCopyState("idle"), 1600);
    } catch {
      setCopyState("error");
    }
  };

  const payload = React.useMemo(
    () => ({
      ...state,
      summary: state.summary.trim(),
      strengths: cleanList(state.strengths),
      risks: cleanList(state.risks),
      interviewQuestions: cleanList(state.interviewQuestions),
      nedaCandidateCommentShort: state.nedaCandidateCommentShort.trim(),
      nedaCandidateCommentDetailed:
        state.nedaCandidateCommentDetailed.trim(),
      targetRoleLevel: cleanOptional(state.targetRoleLevel),
      estimatedCandidateLevel: cleanOptional(state.estimatedCandidateLevel),
      levelFit: state.levelFit,
      seniorityExplanation: state.seniorityExplanation.trim(),
      seniorityInterviewCheckpoints: cleanList(
        state.seniorityInterviewCheckpoints
      ),
      aiUsageDeclared: cleanOptional(state.aiUsageDeclared),
      aiUsageExplanation: cleanOptional(state.aiUsageExplanation),
      ownershipConfidence: state.ownershipConfidence,
      ownershipSummary: cleanOptional(state.ownershipSummary),
      miniVerificationReason: state.miniVerificationReason.trim(),
      miniVerificationQuestions: cleanList(state.miniVerificationQuestions),
      miniVerificationNote: cleanOptional(state.miniVerificationNote),
      evaluationConfigVersion: cleanOptional(state.evaluationConfigVersion),
      assessmentPromptVersion: cleanOptional(state.assessmentPromptVersion),
      reportPromptVersion: cleanOptional(state.reportPromptVersion),
      modelName: cleanOptional(state.modelName),
      rubricDebugJson: cleanOptional(rubricDebugJson),
      englishEvaluation: state.englishEvaluation,
      skillAreaScores: Object.fromEntries(
        SKILL_AREAS.map((area) => [
          area.key,
          normalizeSkillAreaScore(state.skillAreaScores[area.key]),
        ])
      ),
    }),
    [rubricDebugJson, state]
  );

  const saveEvaluation = async () => {
    setSaveState("saving");
    const response = await fetch(
      `/api/admin/candidates/${candidateId}/evaluation`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      setErrorMessage(result?.error ?? "Kaydetme başarısız oldu");
      setSaveState("error");
      return;
    }

    setSaveState("saved");
    setErrorMessage(null);
    router.refresh();
    setTimeout(() => setSaveState("idle"), 1800);
  };

  return (
    <div className="space-y-6">
      <Card className="sticky top-0 z-20 overflow-hidden border-border/70 shadow-sm">
        <CardHeader className="border-b border-border bg-gradient-to-br from-muted/40 via-white to-white pb-4">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3 w-3 text-accent" />
                01 · Karar özeti
                <span aria-hidden>·</span>
                <span>Admin düzenleme</span>
              </div>
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-foreground text-base font-semibold text-background">
                  {formatInitials(candidate.fullName)}
                </div>
                <div className="min-w-0 space-y-1">
                  <h1 className="text-2xl font-semibold tracking-tight">
                    {candidate.fullName}
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {candidate.experienceLevel} ·{" "}
                    <span className="text-foreground">{ROLE.title}</span>{" "}
                    başvurusu
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                    <a
                      href={`mailto:${candidate.email}`}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      {candidate.email}
                    </a>
                    {candidate.githubUrl && (
                      <a
                        href={candidate.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        <Github className="h-3.5 w-3.5" />
                        GitHub
                      </a>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SegmentBadge segment={state.segment} />
                <ConfidenceBadge confidence={state.evidenceConfidence} />
                <Badge variant="outline">
                  Overall fit · {state.overallFit}/100
                </Badge>
                <Badge variant="secondary">{state.evaluationSource}</Badge>
              </div>
            </div>

            <div className="grid w-full gap-3 lg:max-w-2xl">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Segment</Label>
                  <Select
                    value={state.segment}
                    onChange={(e) =>
                      setField(
                        "segment",
                        e.target.value as Evaluation["segment"]
                      )
                    }
                  >
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Overall fit</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={state.overallFit}
                    onChange={(e) =>
                      setField("overallFit", Number(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Değerlendirme güveni</Label>
                  <Select
                    value={state.evidenceConfidence}
                    onChange={(e) =>
                      setField(
                        "evidenceConfidence",
                        e.target.value as Evaluation["evidenceConfidence"]
                      )
                    }
                  >
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Kaynak</Label>
                  <Select
                    value={state.evaluationSource}
                    onChange={(e) =>
                      setField(
                        "evaluationSource",
                        e.target.value as EvaluationSource
                      )
                    }
                  >
                    <option value="MANUAL">MANUAL</option>
                    <option value="DRAFT_HELPER">DRAFT_HELPER</option>
                    <option value="RUBRIC_DRAFT">RUBRIC_DRAFT</option>
                    <option value="AI_DRAFT">AI_DRAFT</option>
                    <option value="ADMIN_EDITED">ADMIN_EDITED</option>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={applyDraftEvaluation}
                  disabled={isDynamicScenarioApplication}
                  className="gap-2"
                >
                  <Wand2 className="h-4 w-4" />
                  Taslak değerlendirme oluştur
                </Button>
                <Button
                  type="button"
                  disabled={saveState === "saving"}
                  onClick={saveEvaluation}
                  className="gap-2"
                >
                  <Save className="h-4 w-4" />
                  {saveState === "saving"
                    ? "Kaydediliyor..."
                    : "Değerlendirmeyi kaydet"}
                </Button>
                <Link
                  href={`/company/candidate/${candidate.id}`}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-input bg-card px-4 py-2 text-sm font-medium text-foreground shadow-sm hover:bg-muted"
                >
                  <ExternalLink className="h-4 w-4" />
                  Şirket raporunu gör
                </Link>
              </div>
              {(saveState === "saved" || saveState === "error") && (
                <p
                  className={cn(
                    "text-right text-xs",
                    saveState === "saved"
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-rose-700 dark:text-rose-300"
                  )}
                >
                  {saveState === "saved"
                    ? "Değişiklik kaydedildi"
                    : errorMessage ?? "Kaydetme başarısız oldu"}
                </p>
              )}
              {isDynamicScenarioApplication && (
                <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
                  Bu başvuruda generic taslak puanlama kapalıdır. Otomatik
                  değerlendirme yalnız ilgili cevap bölümünün v3 rubric ve
                  candidate-visible kanıt sözleşmesiyle çalıştırılabilir.
                  Sözleşme kullanılamıyorsa senaryo paketini yeniden oluşturun.
                </p>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      <Card className="border-sky-200 dark:border-sky-900/50 bg-sky-50/35 dark:bg-sky-950/40 shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300">
              <MessageSquareText className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300/80">
                <span>02</span>
                <span className="h-px w-4 bg-sky-200" />
                <span>Bölüm</span>
              </div>
              <CardTitle className="mt-0.5 text-base">
                NEDA’nın Aday Yorumu
              </CardTitle>
              <CardDescription>
                Şirket raporunda karar özetinin hemen altında görünür.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Kısa yorum</Label>
            <Textarea
              value={state.nedaCandidateCommentShort}
              onChange={(e) =>
                setField("nedaCandidateCommentShort", e.target.value)
              }
              className="min-h-[76px] bg-card/85"
            />
          </div>
          <div className="space-y-2">
            <Label>Detaylı yorum</Label>
            <Textarea
              value={state.nedaCandidateCommentDetailed}
              onChange={(e) =>
                setField("nedaCandidateCommentDetailed", e.target.value)
              }
              className="min-h-[130px] bg-card/85"
            />
          </div>
        </CardContent>
      </Card>

      <ReportSection
        num="03"
        icon={BadgeCheck}
        title="Seviye Sinyali"
        description="Rol seviyesi ile aday sinyalinin karşılaştırması."
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Hedef rol seviyesi</Label>
              <Input
                value={state.targetRoleLevel ?? ""}
                onChange={(e) => setField("targetRoleLevel", e.target.value)}
                placeholder="Junior"
              />
              <p className="text-[11px] text-muted-foreground">
                Bu alan rol adı değil, seviye bilgisidir. Pilot varsayılanı:
                Junior.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Tahmini aday seviyesi</Label>
              <Input
                value={state.estimatedCandidateLevel ?? ""}
                onChange={(e) =>
                  setField("estimatedCandidateLevel", e.target.value)
                }
                placeholder="Junior / Junior+"
              />
            </div>
            <div className="space-y-2">
              <Label>Seviye uyumu</Label>
              <Select
                value={state.levelFit ?? ""}
                onChange={(e) =>
                  setField(
                    "levelFit",
                    (e.target.value || undefined) as LevelFit | undefined
                  )
                }
              >
                <option value="">Seçilmedi</option>
                <option value="MATCH">MATCH</option>
                <option value="PARTIAL_MATCH">PARTIAL_MATCH</option>
                <option value="OVERQUALIFIED_RISK">OVERQUALIFIED_RISK</option>
                <option value="UNDERQUALIFIED_RISK">UNDERQUALIFIED_RISK</option>
                <option value="NEEDS_VERIFICATION">NEEDS_VERIFICATION</option>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Seviye açıklaması</Label>
            <Textarea
              value={state.seniorityExplanation}
              onChange={(e) =>
                setField("seniorityExplanation", e.target.value)
              }
              className="min-h-[100px]"
            />
          </div>
          <ListEditor
            title="Seviye mülakat kontrol noktaları"
            values={state.seniorityInterviewCheckpoints}
            onChange={(i, v) =>
              setList("seniorityInterviewCheckpoints", i, v)
            }
            onAdd={() => addItem("seniorityInterviewCheckpoints")}
            onRemove={(i) => removeItem("seniorityInterviewCheckpoints", i)}
            tone="default"
          />
        </div>
      </ReportSection>

      <ReportSection
        num="04"
        icon={CheckCircle2}
        iconTone="success"
        title="Neden önerildi?"
        description="Adayın bu role uygunluğunu destekleyen gözlemler."
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Özet</Label>
            <Textarea
              value={state.summary}
              onChange={(e) => setField("summary", e.target.value)}
              className="min-h-[110px]"
            />
          </div>
          <ListEditor
            title="Güçlü yanlar"
            values={state.strengths}
            onChange={(i, v) => setList("strengths", i, v)}
            onAdd={() => addItem("strengths")}
            onRemove={(i) => removeItem("strengths", i)}
            tone="success"
          />
        </div>
      </ReportSection>

      <ReportSection
        num="05"
        icon={AlertTriangle}
        iconTone="warning"
        title="Riskler"
        description="Karar öncesi dikkat edilmesi gereken belirsizlikler."
      >
        <ListEditor
          title="Risk maddeleri"
          values={state.risks}
          onChange={(i, v) => setList("risks", i, v)}
          onAdd={() => addItem("risks")}
          onRemove={(i) => removeItem("risks", i)}
          tone="warning"
        />
      </ReportSection>

      <ReportSection
        num="06"
        icon={HelpCircle}
        iconTone="info"
        title="Mülakatta doğrulanacak noktalar"
        description="Görüşmede özellikle açılması gereken sorular."
      >
        <ListEditor
          title="Mülakat soruları"
          values={state.interviewQuestions}
          onChange={(i, v) => setList("interviewQuestions", i, v)}
          onAdd={() => addItem("interviewQuestions")}
          onRemove={(i) => removeItem("interviewQuestions", i)}
          tone="info"
        />
      </ReportSection>

      <ReportSection
        num="07"
        icon={HelpCircle}
        iconTone="info"
        title="Mini Doğrulama"
        description="5 dakikalık kısa doğrulama önerisi ve durum takibi."
      >
        <div className="space-y-4">
          <div className="rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/40 p-3 text-xs leading-relaxed text-sky-950 dark:text-sky-200">
            Mini doğrulama, AI kullanımını yakalamak için değil; adayın yazılı
            cevabı kendi cümleleriyle açıklayıp açıklayamadığını görmek için
            kullanılır.
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="flex items-center gap-2 rounded-md border border-border bg-card p-3 text-sm">
              <input
                type="checkbox"
                checked={state.miniVerificationRequired}
                onChange={(e) =>
                  setField("miniVerificationRequired", e.target.checked)
                }
                className="h-4 w-4 accent-foreground"
              />
              Mini doğrulama gerekli mi?
            </label>
            <div className="space-y-2">
              <Label>Öncelik</Label>
              <Select
                value={state.miniVerificationPriority}
                onChange={(e) =>
                  setField(
                    "miniVerificationPriority",
                    e.target.value as Evaluation["miniVerificationPriority"]
                  )
                }
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Durum</Label>
              <Select
                value={state.miniVerificationStatus}
                onChange={(e) =>
                  setField(
                    "miniVerificationStatus",
                    e.target.value as Evaluation["miniVerificationStatus"]
                  )
                }
              >
                <option value="NOT_INVITED">NOT_INVITED</option>
                <option value="INVITED">INVITED</option>
                <option value="COMPLETED">COMPLETED</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
            <div className="space-y-2">
              <Label>Neden</Label>
              <Textarea
                value={state.miniVerificationReason}
                onChange={(e) =>
                  setField("miniVerificationReason", e.target.value)
                }
                className="min-h-[96px]"
              />
            </div>
            <div className="space-y-2">
              <Label>Sonuç</Label>
              <Select
                value={state.miniVerificationResult}
                onChange={(e) =>
                  setField(
                    "miniVerificationResult",
                    e.target.value as Evaluation["miniVerificationResult"]
                  )
                }
              >
                <option value="NOT_ASSESSED">NOT_ASSESSED</option>
                <option value="PASSED">PASSED</option>
                <option value="PARTIAL">PARTIAL</option>
                <option value="FAILED">FAILED</option>
              </Select>
            </div>
          </div>

          <ListEditor
            title="Önerilen 5 dakikalık sorular"
            values={state.miniVerificationQuestions}
            onChange={(i, v) => setList("miniVerificationQuestions", i, v)}
            onAdd={() => addItem("miniVerificationQuestions")}
            onRemove={(i) => removeItem("miniVerificationQuestions", i)}
            tone="info"
          />

          <div className="space-y-2">
            <Label>Değerlendirici notu</Label>
            <Textarea
              value={state.miniVerificationNote ?? ""}
              onChange={(e) =>
                setField("miniVerificationNote", e.target.value)
              }
              className="min-h-[90px]"
            />
          </div>
        </div>
      </ReportSection>

      <ReportSection
        num="08"
        icon={Gauge}
        title="Skor Dağılımı"
        description="Overall fit’in alt bileşenleri."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ScoreInput
            label="Teknik senaryo"
            value={state.scoreBreakdown.technicalScenarioScore}
            onChange={(value) =>
              setScoreBreakdown("technicalScenarioScore", value)
            }
          />
          <ScoreInput
            label="Yetenek tutarlılığı"
            value={state.scoreBreakdown.skillConsistencyScore}
            onChange={(value) =>
              setScoreBreakdown("skillConsistencyScore", value)
            }
          />
          <ScoreInput
            label="GitHub kanıtı"
            value={state.scoreBreakdown.githubEvidenceScore}
            onChange={(value) =>
              setScoreBreakdown("githubEvidenceScore", value)
            }
          />
          <ScoreInput
            label="Motivasyon"
            value={state.scoreBreakdown.motivationScore}
            onChange={(value) => setScoreBreakdown("motivationScore", value)}
          />
          <ScoreInput
            label="Çalışma tarzı"
            value={state.scoreBreakdown.workStyleScore}
            onChange={(value) => setScoreBreakdown("workStyleScore", value)}
          />
          <ScoreInput
            label="Ownership"
            value={state.scoreBreakdown.ownershipScore}
            onChange={(value) =>
              setScoreBreakdown("ownershipScore", value ?? null)
            }
            optional
          />
        </div>
      </ReportSection>

      <ReportSection
        num="09"
        icon={BarChart3}
        title="Yetenek alanı skorları"
        description="8 alan için skor, güven ve kanıt notu."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          {SKILL_AREAS.map((area) => {
            const detail = normalizeSkillAreaScore(
              state.skillAreaScores[area.key]
            );
            const v = skillAreaScoreValue(detail);
            return (
              <div
                key={area.key}
                className="rounded-md border border-border bg-card p-4"
              >
                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">{area.label}</span>
                  <span className="font-semibold tabular-nums">{v}/100</span>
                </div>
                <Progress
                  value={v}
                  tone={
                    v >= 80
                      ? "success"
                      : v >= 60
                      ? "default"
                      : v >= 40
                      ? "warning"
                      : "danger"
                  }
                />
                <div className="mt-3 grid gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={v}
                    onChange={(e) =>
                      setSkillArea(area.key, {
                        score: Number(e.target.value),
                      })
                    }
                    className="w-full accent-foreground"
                  />
                  <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Güven</Label>
                      <Select
                        value={detail.confidence}
                        onChange={(e) =>
                          setSkillArea(area.key, {
                            confidence: e.target.value as EvidenceConfidence,
                          })
                        }
                      >
                        <option value="HIGH">HIGH</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="LOW">LOW</option>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Kanıt notu</Label>
                      <Textarea
                        value={detail.evidenceNote}
                        onChange={(e) =>
                          setSkillArea(area.key, {
                            evidenceNote: e.target.value,
                          })
                        }
                        className="min-h-[72px]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </ReportSection>

      <section className="rounded-lg border border-border bg-zinc-950 text-zinc-100">
        <button
          type="button"
          onClick={() => setIsRubricDebugOpen((open) => !open)}
          className="flex w-full cursor-pointer items-center gap-3 px-6 py-4 text-left"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-zinc-800 text-zinc-100">
            <FileCheck2 className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">
              Rubrik Debug JSON
            </span>
            <span className="mt-0.5 block text-xs font-normal text-zinc-400">
              Rubrik motorunun alt puanları, uygulanan sınırlar ve final
              hesaplaması.
            </span>
          </span>
          <span className="ml-auto text-xs text-zinc-400">
            {isRubricDebugOpen ? "Kapat" : "Aç"}
          </span>
        </button>
        {isRubricDebugOpen && (
          <div className="space-y-3 border-t border-zinc-800 px-6 py-5">
            {rubricDebugJson ? (
              <>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={copyRubricDebugJson}
                    className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
                  >
                    <Clipboard className="h-4 w-4" />
                    {copyState === "copied" ? "Kopyalandı" : "JSON’u kopyala"}
                  </Button>
                </div>
                {copyState === "error" && (
                  <p className="text-xs text-amber-300">
                    Tarayıcı kopyalama izni vermedi. JSON metnini manuel
                    seçebilirsin.
                  </p>
                )}
                <pre className="max-h-[560px] overflow-auto rounded-md border border-zinc-800 bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-100">
                  <code>{rubricDebugJson}</code>
                </pre>
              </>
            ) : (
              <p className="rounded-md border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-300">
                Bu değerlendirme için kayıtlı rubrik debug JSON bulunmuyor.
                Yeni taslak oluşturup kaydederseniz burada görünecek.
              </p>
            )}
          </div>
        )}
      </section>

      <details className="rounded-lg border border-dashed border-border bg-muted/10">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-6 py-4 text-sm font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-muted text-foreground">
            <Bot className="h-4 w-4" />
          </span>
            <span className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
              10 · Bölüm
            </span>
            Çözümü Sahiplenme / AI Kullanımı
          </span>
          <span className="ml-auto text-xs font-normal text-muted-foreground">
            Admin-only · aç/kapat
          </span>
        </summary>
        <div className="space-y-4 border-t border-border px-6 py-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Ownership güveni</Label>
              <Select
                value={state.ownershipConfidence ?? ""}
                onChange={(e) =>
                  setField(
                    "ownershipConfidence",
                    (e.target.value || undefined) as
                      | EvidenceConfidence
                      | undefined
                  )
                }
              >
                <option value="">Seçilmedi</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>AI usage declaration</Label>
              <Input
                value={state.aiUsageDeclared ?? ""}
                onChange={(e) => setField("aiUsageDeclared", e.target.value)}
                placeholder="Örn. Belirtilmedi / Kullandı / Kullanmadı"
              />
            </div>
            <label className="flex items-center gap-2 rounded-md border border-border bg-card p-3 text-sm">
              <input
                type="checkbox"
                checked={state.showAiUsageToCompany}
                onChange={(e) =>
                  setField("showAiUsageToCompany", e.target.checked)
                }
                className="h-4 w-4 accent-foreground"
              />
              Şirket raporunda AI kullanımını göster
            </label>
          </div>
          <div className="space-y-2">
            <Label>AI usage notes</Label>
            <Textarea
              value={state.aiUsageExplanation ?? ""}
              onChange={(e) => setField("aiUsageExplanation", e.target.value)}
              className="min-h-[90px]"
            />
          </div>
          <div className="space-y-2">
            <Label>Ownership özeti</Label>
            <Textarea
              value={state.ownershipSummary ?? ""}
              onChange={(e) => setField("ownershipSummary", e.target.value)}
              className="min-h-[90px]"
            />
          </div>
        </div>
      </details>

      <details className="rounded-lg border border-border bg-muted/10">
        <summary className="cursor-pointer px-6 py-4 text-sm font-semibold">
          Değerlendirme Metadata
        </summary>
        <div className="grid gap-4 border-t border-border px-6 py-5 sm:grid-cols-2">
          <MetadataInput
            label="Evaluation config version"
            value={state.evaluationConfigVersion}
            onChange={(value) => setField("evaluationConfigVersion", value)}
          />
          <MetadataInput
            label="Assessment prompt version"
            value={state.assessmentPromptVersion}
            onChange={(value) => setField("assessmentPromptVersion", value)}
          />
          <MetadataInput
            label="Report prompt version"
            value={state.reportPromptVersion}
            onChange={(value) => setField("reportPromptVersion", value)}
          />
          <MetadataInput
            label="Model name"
            value={state.modelName}
            onChange={(value) => setField("modelName", value)}
          />
        </div>
      </details>

      <ReportSection
        num="11"
        icon={FileCheck2}
        title="Kanıt kaynakları / ham cevaplar"
        description="Başvuru kanıtları. Teknik senaryo görevi aday cevaplarından önce gösterilir."
        compact
      >
        <div className="space-y-3 text-sm">
          <EvidenceDisclosure title="Profile">
            <div className="grid gap-3 sm:grid-cols-2">
              <Info label="Ad Soyad" value={candidate.fullName} />
              <Info label="E-posta" value={candidate.email} />
              <Info
                label="Rol"
                value={
                  candidate.scenarioPackage?.jobAnalysis?.jobTitle ?? ROLE.title
                }
              />
              {candidate.scenarioPackage?.jobAnalysis?.companyName && (
                <Info
                  label="Firma"
                  value={candidate.scenarioPackage.jobAnalysis.companyName}
                />
              )}
              <Info label="Deneyim seviyesi" value={candidate.experienceLevel} />
              <Info label="LinkedIn" value={candidate.linkedinUrl ?? "—"} />
              <Info label="GitHub" value={candidate.githubUrl ?? "—"} />
            </div>
          </EvidenceDisclosure>

          {candidate.applicationSource === "READY_SCENARIO_PACKAGE" && (
            <EvidenceDisclosure title="Dinamik senaryo paketi" defaultOpen>
              <div className="grid gap-3 sm:grid-cols-2">
                <Info
                  label="Senaryo"
                  value={candidate.scenarioPackage?.title ?? "—"}
                />
                <Info
                  label="Senaryo tipi"
                  value={candidate.scenarioPackage?.scenarioType ?? "—"}
                />
                <Info
                  label="Mod"
                  value={
                    candidate.scenarioPackage?.scenarioMode ===
                    "SENIOR_REVIEW_SIMULATION"
                      ? "Senior Review Simulation"
                      : "Standart senaryo"
                  }
                />
                <Info
                  label="Rubrik profili"
                  value={candidate.scenarioPackage?.rubricProfile ?? "—"}
                />
                <Info
                  label="Kaynak"
                  value="Adaya Hazır Senaryo Paketi"
                />
              </div>
              {candidate.scenarioPackage?.problemContext && (
                <p className="mt-3 rounded-md border border-border bg-muted/30 p-3 text-sm leading-relaxed text-muted-foreground">
                  {candidate.scenarioPackage.problemContext}
                </p>
              )}
            </EvidenceDisclosure>
          )}

          <EvidenceDisclosure
            title="Test Edilen Yetenekler"
            count={candidate.selectedSkills.length}
          >
            <div className="flex flex-wrap gap-1.5">
              {candidate.selectedSkills.map((skill) => (
                <Badge key={skill} variant="secondary" className="text-[11px]">
                  {skill}
                </Badge>
              ))}
            </div>
          </EvidenceDisclosure>

          <EvidenceDisclosure
            title="Destekleyici Yetenekler"
            count={candidate.supportingSkills.length}
          >
            {candidate.supportingSkills.length > 0 ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {candidate.supportingSkills.map((skill) => (
                    <Badge key={skill} variant="outline" className="text-[11px]">
                      {skill}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Destekleyici yetenekler profil bağlamıdır; rubrik skorunu
                  doğrudan artırmaz.
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Destekleyici yetenek belirtilmedi.
              </p>
            )}
          </EvidenceDisclosure>

          <EvidenceDisclosure
            title="Technical scenario task / original question"
            defaultOpen
          >
            {candidate.applicationSource === "READY_SCENARIO_PACKAGE" ? (
              <DynamicScenarioTask candidate={candidate} />
            ) : (
              <ScenarioTask template={scenarioTemplate} />
            )}
          </EvidenceDisclosure>

          {candidate.dynamicScenarioAnswers &&
            candidate.dynamicScenarioAnswers.length > 0 && (
              <EvidenceDisclosure
                title="Dinamik senaryo cevapları"
                count={candidate.dynamicScenarioAnswers.length}
              >
                <div className="space-y-3">
                  {candidate.dynamicScenarioAnswers.map((answer) => (
                    <FollowUpEvidence
                      key={answer.label}
                      label={answer.label}
                      value={answer.value}
                    />
                  ))}
                </div>
              </EvidenceDisclosure>
            )}

          <EvidenceDisclosure title="Problem analysis">
            <EvidenceText value={candidate.scenario.problemAnalysis} />
          </EvidenceDisclosure>

          <EvidenceDisclosure title="Debugging approach">
            <EvidenceText value={candidate.scenario.debuggingApproach} />
          </EvidenceDisclosure>

          <EvidenceDisclosure title="Proposed solution">
            <EvidenceText value={candidate.scenario.proposedSolution} />
          </EvidenceDisclosure>

          <EvidenceDisclosure title="Code snippet">
            {candidate.scenario.codeSnippet ? (
              <pre className="overflow-x-auto rounded-md border border-border bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-100">
                <code>{candidate.scenario.codeSnippet}</code>
              </pre>
            ) : (
              <p className="text-xs text-muted-foreground">
                Kod örneği girilmedi.
              </p>
            )}
          </EvidenceDisclosure>

          <EvidenceDisclosure title="Çözümü Sahiplenme / Follow-up Cevapları">
            {candidate.dynamicFollowUpAnswers &&
            candidate.dynamicFollowUpAnswers.length > 0 ? (
              <div className="space-y-3">
                {candidate.dynamicFollowUpAnswers.map((answer) => (
                  <FollowUpEvidence
                    key={answer.question}
                    label={answer.question}
                    value={answer.answer}
                  />
                ))}
              </div>
            ) : hasAnyFollowUpAnswer(candidate.technicalFollowUp) ? (
              <div className="space-y-3">
                <FollowUpEvidence
                  label="Kritik teknik karar"
                  value={candidate.technicalFollowUp.criticalDecision}
                />
                <FollowUpEvidence
                  label="Production ortamında zayıf kalabileceği durum"
                  value={candidate.technicalFollowUp.tradeoffChoice}
                />
                <FollowUpEvidence
                  label="Gerçek projede test/reproduce planı"
                  value={candidate.technicalFollowUp.reproductionPlan}
                />
                <FollowUpEvidence
                  label="AI kullanımı beyanı"
                  value={candidate.technicalFollowUp.aiUsage}
                />
              </div>
            ) : (
              <p className="rounded-md border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
                Follow-up cevapları henüz alınmadı.
              </p>
            )}
          </EvidenceDisclosure>

          <EvidenceDisclosure title="GitHub project">
            {!/github\.com\/neda\/internal-project-evidence/i.test(
              candidate.githubProject.repoUrl
            ) ? (
              <a
                href={candidate.githubProject.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 break-all font-medium text-accent hover:underline"
              >
                <Github className="h-4 w-4 shrink-0" />
                <span className="break-all">{candidate.githubProject.repoUrl}</span>
              </a>
            ) : (
              <p className="text-sm font-medium text-foreground">
                Public repo paylaşılmadı; proje/teknik karar notu kullanıldı.
              </p>
            )}
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
              {candidate.githubProject.note || "Proje notu girilmedi."}
            </p>
          </EvidenceDisclosure>

          <EvidenceDisclosure title="Motivation answer">
            <EvidenceText value={candidate.motivation} />
          </EvidenceDisclosure>

          <EvidenceDisclosure title="Work style answers">
            <div className="space-y-3">
              {WORK_STYLE_QUESTIONS.map((question) => (
                <WorkStyleEvidence
                  key={question.id}
                  question={question}
                  value={candidate.workStyleAnswers[question.id]}
                />
              ))}
            </div>
          </EvidenceDisclosure>
        </div>
      </ReportSection>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 break-words text-foreground">{value}</p>
    </div>
  );
}

function EvidenceDisclosure({
  title,
  count,
  defaultOpen = false,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-md border border-border bg-card"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-foreground">
        <span className="flex items-center gap-2">
          {title}
          {typeof count === "number" && (
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              {count}
            </span>
          )}
        </span>
        <span className="text-xs text-muted-foreground">Aç/kapat</span>
      </summary>
      <div className="border-t border-border px-4 py-3">{children}</div>
    </details>
  );
}

function ScenarioTask({ template }: { template: ScenarioTemplate }) {
  return (
    <div className="space-y-4 text-xs leading-relaxed text-foreground/90">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Senaryo
        </p>
        <p className="mt-1 text-sm font-semibold text-foreground">
          {template.title}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Info label="Stack" value={template.stack} />
        <Info label="Data source" value={template.dataSource} />
        <Info label="Expected time" value={template.expectedTime} />
      </div>
      {template.description && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Scenario description
          </p>
          <p className="mt-1">{template.description}</p>
        </div>
      )}
      <NumberedList title="Reported problems" items={template.reportedProblems} />
      <NumberedList
        title="Expected from candidate"
        items={template.expectedFromCandidate}
      />
    </div>
  );
}

function DynamicScenarioTask({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const scenario = candidate.scenarioPackage;
  return (
    <div className="space-y-4 text-xs leading-relaxed text-foreground/90">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Senaryo paketi
        </p>
        <p className="mt-1 text-sm font-semibold text-foreground">
          {scenario?.title ?? "Dinamik senaryo paketi"}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Info
          label="Firma"
          value={scenario?.jobAnalysis?.companyName ?? "—"}
        />
        <Info
          label="Senaryo tipi"
          value={scenario?.scenarioType ?? "—"}
        />
        <Info
          label="Süre"
          value={
            scenario?.estimatedDurationMinutes
              ? `${scenario.estimatedDurationMinutes} dk`
              : "—"
          }
        />
      </div>
      {scenario?.companyContext && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Firma / senaryo bağlamı
          </p>
          <p className="mt-1">{scenario.companyContext}</p>
        </div>
      )}
      {scenario?.problemContext && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Problem bağlamı
          </p>
          <p className="mt-1">{scenario.problemContext}</p>
        </div>
      )}
      {scenario?.scenarioMode === "SENIOR_REVIEW_SIMULATION" &&
        scenario.seniorReviewCase && (
          <div className="rounded-md border border-amber-100 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/40 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
              İncelenen Junior/Mid çözüm
            </p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {scenario.seniorReviewCase.caseTitle}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {scenario.seniorReviewCase.juniorOrMidSolution.summary}
            </p>
            <div className="mt-3 space-y-2">
              {scenario.seniorReviewCase.juniorOrMidSolution.answerSections.map(
                (section) => (
                  <FollowUpEvidence
                    key={section.label}
                    label={section.label}
                    value={section.value}
                  />
                )
              )}
            </div>
          </div>
        )}
      {scenario?.reportedProblems && scenario.reportedProblems.length > 0 && (
        <NumberedList
          title="Reported problems"
          items={scenario.reportedProblems}
        />
      )}
      {scenario?.candidateTask && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Candidate task
          </p>
          <p className="mt-1">{scenario.candidateTask}</p>
        </div>
      )}
    </div>
  );
}

function NumberedList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <ol className="mt-1 space-y-1">
        {items.map((item, index) => (
          <li key={index} className="flex gap-2">
            <span className="text-muted-foreground">{index + 1}.</span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EvidenceText({ value }: { value?: string }) {
  return (
    <p className="whitespace-pre-line text-xs leading-relaxed text-foreground/90">
      {value || "Bu alan boş bırakıldı."}
    </p>
  );
}

function FollowUpEvidence({
  label,
  value,
}: {
  label: string;
  value?: string;
}) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <EvidenceText value={value} />
    </div>
  );
}

function WorkStyleEvidence({
  question,
  value,
}: {
  question: (typeof WORK_STYLE_QUESTIONS)[number];
  value?: number;
}) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3">
      <p className="text-xs text-muted-foreground">{question.question}</p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="max-w-[40%] text-xs text-muted-foreground">
          {question.leftLabel}
        </span>
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <span
              key={n}
              className={cn(
                "h-6 w-6 rounded-full border text-center text-[11px] font-semibold leading-6",
                n === value
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground"
              )}
            >
              {n}
            </span>
          ))}
        </div>
        <span className="max-w-[40%] text-right text-xs text-muted-foreground">
          {question.rightLabel}
        </span>
      </div>
    </div>
  );
}

function normalizeSkillAreaScore(
  value: SkillAreaEvaluation | number | undefined
): SkillAreaEvaluation {
  if (typeof value === "number") {
    return { score: value, confidence: "LOW", evidenceNote: "" };
  }

  return {
    score: value?.score ?? 0,
    confidence: value?.confidence ?? "LOW",
    evidenceNote: value?.evidenceNote ?? "",
  };
}

function normalizeEvaluation(evaluation: Evaluation): Evaluation {
  return {
    ...evaluation,
    strengths: evaluation.strengths.length ? evaluation.strengths : [""],
    risks: evaluation.risks.length ? evaluation.risks : [""],
    interviewQuestions: evaluation.interviewQuestions.length
      ? evaluation.interviewQuestions
      : [""],
    nedaCandidateCommentShort: evaluation.nedaCandidateCommentShort ?? "",
    nedaCandidateCommentDetailed:
      evaluation.nedaCandidateCommentDetailed ?? "",
    targetRoleLevel: normalizePilotTargetRoleLevel(evaluation.targetRoleLevel),
    estimatedCandidateLevel: normalizeEstimatedCandidateLevel(
      evaluation.estimatedCandidateLevel
    ),
    levelFit: evaluation.levelFit,
    seniorityExplanation: evaluation.seniorityExplanation ?? "",
    seniorityInterviewCheckpoints:
      evaluation.seniorityInterviewCheckpoints?.length
        ? evaluation.seniorityInterviewCheckpoints
        : [""],
    scoreBreakdown: evaluation.scoreBreakdown ?? {},
    englishEvaluation: evaluation.englishEvaluation,
    ownershipConfidence: evaluation.ownershipConfidence,
    aiUsageDeclared: evaluation.aiUsageDeclared,
    aiUsageExplanation: evaluation.aiUsageExplanation,
    ownershipSummary: evaluation.ownershipSummary,
    showAiUsageToCompany: evaluation.showAiUsageToCompany ?? false,
    miniVerificationRequired: evaluation.miniVerificationRequired ?? false,
    miniVerificationPriority: evaluation.miniVerificationPriority ?? "LOW",
    miniVerificationReason: evaluation.miniVerificationReason ?? "",
    miniVerificationQuestions: evaluation.miniVerificationQuestions?.length
      ? evaluation.miniVerificationQuestions
      : [""],
    miniVerificationStatus:
      evaluation.miniVerificationStatus ?? "NOT_INVITED",
    miniVerificationResult:
      evaluation.miniVerificationResult ?? "NOT_ASSESSED",
    miniVerificationNote: evaluation.miniVerificationNote,
    evaluationSource: evaluation.evaluationSource ?? "MANUAL",
    evaluationConfigVersion: evaluation.evaluationConfigVersion,
    assessmentPromptVersion: evaluation.assessmentPromptVersion,
    reportPromptVersion: evaluation.reportPromptVersion,
    modelName: evaluation.modelName,
    skillAreaScores: Object.fromEntries(
      SKILL_AREAS.map((area) => [
        area.key,
        normalizeSkillAreaScore(evaluation.skillAreaScores[area.key]),
      ])
    ) as Record<SkillArea, SkillAreaEvaluation>,
  };
}

function cleanList(values: string[]) {
  return values.map((value) => value.trim()).filter(Boolean);
}

function cleanOptional(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function normalizePilotTargetRoleLevel(value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed || /product frontend developer/i.test(trimmed)) return "Junior";
  return trimmed;
}

function normalizeEstimatedCandidateLevel(value: string | undefined) {
  const trimmed = value?.trim();
  if (trimmed === "Junior") return "Junior / Junior+";
  return trimmed;
}

function hasAnyFollowUpAnswer(followUp: TechnicalFollowUpAnswers) {
  return [
    followUp.criticalDecision,
    followUp.tradeoffChoice,
    followUp.reproductionPlan,
    followUp.aiUsage,
  ].some((answer) => Boolean(answer?.trim()));
}

function ListEditor({
  title,
  values,
  onChange,
  onAdd,
  onRemove,
  tone = "default",
}: {
  title: string;
  values: string[];
  onChange: (i: number, v: string) => void;
  onAdd: () => void;
  onRemove: (i: number) => void;
  tone?: "default" | "success" | "warning" | "info";
}) {
  const toneClass = {
    default: "border-border bg-card",
    success: "border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/40",
    warning: "border-amber-100 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/40",
    info: "border-sky-100 dark:border-sky-900/50 bg-sky-50/50 dark:bg-sky-950/40",
  }[tone];

  return (
    <div className="space-y-2">
      <Label>{title}</Label>
      <div className="space-y-2">
        {values.map((v, i) => (
          <div
            key={i}
            className={cn(
              "flex items-start gap-2 rounded-md border p-3",
              toneClass
            )}
          >
            <Textarea
              value={v}
              onChange={(e) => onChange(i, e.target.value)}
              className="min-h-[60px] bg-card/90"
            />
            <button
              type="button"
              onClick={() => onRemove(i)}
              className="mt-1 shrink-0 text-xs text-muted-foreground hover:text-rose-700 dark:text-rose-300"
            >
              Sil
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="text-xs font-medium text-accent hover:underline"
      >
        + Madde ekle
      </button>
    </div>
  );
}

function ScoreInput({
  label,
  value,
  onChange,
  optional = false,
}: {
  label: string;
  value?: number | null;
  onChange: (value: number | undefined) => void;
  optional?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        type="number"
        min={0}
        max={100}
        value={value ?? ""}
        placeholder={optional ? "Opsiyonel" : "0-100"}
        onChange={(e) =>
          onChange(e.target.value === "" ? undefined : Number(e.target.value))
        }
      />
    </div>
  );
}

function MetadataInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: string;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
      />
    </div>
  );
}
