import type * as React from "react";
import { FileCheck2, Github } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ReportSection } from "@/components/company/report/report-section";
import type { CandidateApplication, ScenarioTemplate } from "@/types";

/** Bölüm 04 — "Kanıt kaynakları". Raporun dayandığı somut girdiler. */
export function EvidenceSourcesSection({
  candidate,
}: {
  candidate: CandidateApplication;
}) {
  const c = candidate;
  const hasPublicRepo = !isInternalProjectEvidenceUrl(c.githubProject.repoUrl);
  return (
    <ReportSection
      num="04"
      icon={FileCheck2}
      title="Kanıt kaynakları"
      description="Raporun dayandığı somut girdiler."
      compact
    >
      <div className="space-y-4 text-sm">
        <EvidenceBlock
          label="Test edilen yetenekler"
          count={c.selectedSkills.length}
        >
          <div className="flex flex-wrap gap-1.5">
            {c.selectedSkills.map((s) => (
              <Badge key={s} variant="secondary" className="text-[11px]">
                {s}
              </Badge>
            ))}
          </div>
        </EvidenceBlock>

        <EvidenceBlock
          label="Destekleyici yetenekler"
          count={c.supportingSkills.length}
        >
          {c.supportingSkills.length > 0 ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {c.supportingSkills.map((s) => (
                  <Badge key={s} variant="outline" className="text-[11px]">
                    {s}
                  </Badge>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Destekleyici yetenekler adayın profilini tamamlıyor; bu modülde
                doğrudan test edilmedi.
              </p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              Destekleyici yetenek belirtilmedi.
            </p>
          )}
        </EvidenceBlock>

        <EvidenceBlock
          label={
            c.scenarioPackage?.scenarioMode === "SENIOR_REVIEW_SIMULATION"
              ? "GitHub / proje / teknik karar kanıtı"
              : "GitHub kanıtı"
          }
        >
          {hasPublicRepo ? (
            <a
              href={c.githubProject.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 break-all text-sm font-medium text-accent hover:underline"
            >
              <Github className="h-4 w-4 shrink-0" />
              <span className="break-all">{c.githubProject.repoUrl}</span>
            </a>
          ) : (
            <p className="text-sm font-medium text-foreground">
              Public repo paylaşılmadı; proje/teknik karar notu kullanıldı.
            </p>
          )}
          {c.githubProject.note && (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {c.githubProject.note}
            </p>
          )}
        </EvidenceBlock>

        <EvidenceBlock label="Motivasyon (aday cevabı)">
          <p className="whitespace-pre-line text-xs leading-relaxed text-foreground/90">
            {c.motivation}
          </p>
        </EvidenceBlock>
      </div>
    </ReportSection>
  );
}

export function RawEvidenceSection({
  candidate,
  scenarioTemplate,
}: {
  candidate: CandidateApplication;
  scenarioTemplate: ScenarioTemplate;
}) {
  const c = candidate;

  return (
    <ReportSection
      num="11"
      icon={FileCheck2}
      title="Kanıt kaynakları / ham cevaplar"
      description="Adayın başvuru sırasında verdiği ham kanıtlar."
      compact
    >
      <div className="space-y-3 text-sm">
        <EvidenceDisclosure title="Test edilen yetenekler" count={c.selectedSkills.length}>
          <div className="flex flex-wrap gap-1.5">
            {c.selectedSkills.map((s) => (
              <Badge key={s} variant="secondary" className="text-[11px]">
                {s}
              </Badge>
            ))}
          </div>
        </EvidenceDisclosure>

        <EvidenceDisclosure
          title="Destekleyici yetenekler"
          count={c.supportingSkills.length}
        >
          {c.supportingSkills.length > 0 ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {c.supportingSkills.map((s) => (
                  <Badge key={s} variant="outline" className="text-[11px]">
                    {s}
                  </Badge>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Bu yetenekler profil bağlamıdır; teknik senaryo rubriğinde
                doğrudan test edilmiş kabul edilmez.
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Destekleyici yetenek belirtilmedi.
            </p>
          )}
        </EvidenceDisclosure>

        <EvidenceDisclosure title="GitHub / proje kanıtı">
          {!isInternalProjectEvidenceUrl(c.githubProject.repoUrl) ? (
            <a
              href={c.githubProject.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 break-all text-sm font-medium text-accent hover:underline"
            >
              <Github className="h-4 w-4 shrink-0" />
              <span className="break-all">{c.githubProject.repoUrl}</span>
            </a>
          ) : (
            <p className="text-sm font-medium text-foreground">
              Public repo paylaşılmadı.
            </p>
          )}
          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
            {c.githubProject.note || "Proje notu girilmedi."}
          </p>
        </EvidenceDisclosure>

        <EvidenceDisclosure title="Motivasyon cevabı">
          <p className="whitespace-pre-line text-xs leading-relaxed text-foreground/90">
            {c.motivation || "Motivasyon cevabı girilmedi."}
          </p>
        </EvidenceDisclosure>

        <EvidenceDisclosure title="Teknik senaryo görevi">
          {c.applicationSource === "READY_SCENARIO_PACKAGE" &&
          c.scenarioPackage ? (
            <DynamicScenarioTask candidate={c} />
          ) : (
            <ScenarioTask template={scenarioTemplate} />
          )}
        </EvidenceDisclosure>

        {c.applicationSource === "READY_SCENARIO_PACKAGE" &&
        c.dynamicScenarioAnswers?.length ? (
          <EvidenceDisclosure
            title="Dinamik senaryo cevapları"
            count={c.dynamicScenarioAnswers.length}
          >
            <div className="space-y-3">
              {c.dynamicScenarioAnswers.map((answer) => (
                <EvidenceBlock key={answer.label} label={answer.label}>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-foreground/90">
                    {answer.value || "Cevap girilmedi."}
                  </p>
                </EvidenceBlock>
              ))}
            </div>
          </EvidenceDisclosure>
        ) : (
          <>
            <EvidenceDisclosure title="Teknik senaryo: problem analizi">
              <p className="whitespace-pre-line text-xs leading-relaxed text-foreground/90">
                {c.scenario.problemAnalysis || "Problem analizi girilmedi."}
              </p>
            </EvidenceDisclosure>

            <EvidenceDisclosure title="Teknik senaryo: debugging yaklaşımı">
              <p className="whitespace-pre-line text-xs leading-relaxed text-foreground/90">
                {c.scenario.debuggingApproach || "Debugging yaklaşımı girilmedi."}
              </p>
            </EvidenceDisclosure>

            <EvidenceDisclosure title="Teknik senaryo: önerilen çözüm">
              <p className="whitespace-pre-line text-xs leading-relaxed text-foreground/90">
                {c.scenario.proposedSolution || "Önerilen çözüm girilmedi."}
              </p>
            </EvidenceDisclosure>

            <EvidenceDisclosure title="Kod örneği">
              {c.scenario.codeSnippet ? (
                <pre className="overflow-x-auto rounded-md border border-border bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-100">
                  <code>{c.scenario.codeSnippet}</code>
                </pre>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Kod örneği girilmedi.
                </p>
              )}
            </EvidenceDisclosure>
          </>
        )}

        {c.applicationSource === "READY_SCENARIO_PACKAGE" &&
        c.dynamicFollowUpAnswers?.length ? (
          <EvidenceDisclosure
            title="Dinamik follow-up cevapları"
            count={c.dynamicFollowUpAnswers.length}
          >
            <div className="space-y-3">
              {c.dynamicFollowUpAnswers
                .filter((answer) => !/ai|yapay/i.test(answer.question))
                .map((answer) => (
                  <EvidenceBlock key={answer.question} label={answer.question}>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-foreground/90">
                      {answer.answer || "Cevap girilmedi."}
                    </p>
                  </EvidenceBlock>
                ))}
            </div>
          </EvidenceDisclosure>
        ) : null}

        <EvidenceDisclosure title="Çözümü sahiplenme sinyali">
          <div className="rounded-md border border-border bg-muted/30 p-3">
            <p className="text-xs leading-relaxed text-foreground/90">
              {hasOwnershipFollowUp(c)
                ? "Aday follow-up sorularına cevap verdi. Çözümü sahiplenme yorumu rapordaki “Çözümü Sahiplenme Sinyali” bölümünde özetlenir."
                : "Follow-up cevapları henüz alınmadı."}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              AI kullanım beyanı firma raporunda varsayılan olarak ham cevap
              şeklinde gösterilmez.
            </p>
          </div>
        </EvidenceDisclosure>
      </div>
    </ReportSection>
  );
}

function isInternalProjectEvidenceUrl(value: string) {
  return /github\.com\/neda\/internal-project-evidence/i.test(value);
}

function hasOwnershipFollowUp(candidate: CandidateApplication) {
  if (candidate.dynamicFollowUpAnswers?.some((answer) => answer.answer.trim())) {
    return true;
  }
  return [
    candidate.technicalFollowUp.criticalDecision,
    candidate.technicalFollowUp.tradeoffChoice,
    candidate.technicalFollowUp.reproductionPlan,
  ].some((answer) => Boolean(answer?.trim()));
}

function DynamicScenarioTask({ candidate }: { candidate: CandidateApplication }) {
  const pack = candidate.scenarioPackage;
  if (!pack) return null;
  return (
    <div className="space-y-4 text-xs leading-relaxed text-foreground/90">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Senaryo paketi
        </p>
        <p className="mt-1 text-sm font-semibold text-foreground">
          {pack.title}
        </p>
        <p className="mt-1 text-muted-foreground">
          {pack.jobAnalysis?.companyName} · {pack.jobAnalysis?.jobTitle} ·{" "}
          {pack.scenarioType}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Fact label="Süre" value={`${pack.estimatedDurationMinutes ?? "—"} dk`} />
        <Fact label="Zorluk" value={pack.difficulty ?? "—"} />
        <Fact
          label="Mod"
          value={
            pack.scenarioMode === "SENIOR_REVIEW_SIMULATION"
              ? "Senior Review Simulation"
              : "Standart senaryo"
          }
        />
      </div>
      {pack.companyContext && (
        <div>
          <p className="font-medium text-foreground">Senaryo bağlamı</p>
          <p className="mt-1 whitespace-pre-line">{pack.companyContext}</p>
        </div>
      )}
      {pack.problemContext && (
        <div>
          <p className="font-medium text-foreground">Bildirilen problem</p>
          <p className="mt-1 whitespace-pre-line">{pack.problemContext}</p>
        </div>
      )}
      {pack.scenarioMode === "SENIOR_REVIEW_SIMULATION" &&
      pack.seniorReviewCase ? (
        <div className="rounded-md border border-amber-100 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/40">
          <p className="font-medium text-foreground">
            İncelenen Junior/Mid çözüm
          </p>
          <p className="mt-1 text-sm font-semibold">
            {pack.seniorReviewCase.caseTitle}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {pack.seniorReviewCase.juniorOrMidSolution.summary}
          </p>
          <div className="mt-3 space-y-2">
            {pack.seniorReviewCase.juniorOrMidSolution.answerSections.map(
              (section) => (
                <div key={section.label} className="rounded-md bg-card/80 p-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {section.label}
                  </p>
                  <p className="mt-1 whitespace-pre-line">{section.value}</p>
                </div>
              )
            )}
          </div>
        </div>
      ) : null}
      {pack.reportedProblems?.length ? (
        <ul className="space-y-1">
          {pack.reportedProblems.map((problem) => (
            <li key={problem} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-foreground/50" />
              <span>{problem}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {pack.candidateTask && (
        <div>
          <p className="font-medium text-foreground">Aday görevi</p>
          <p className="mt-1 whitespace-pre-line">{pack.candidateTask}</p>
        </div>
      )}
    </div>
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
        <Fact label="Stack" value={template.stack} />
        <Fact label="Veri kaynağı" value={template.dataSource} />
        <Fact label="Beklenen süre" value={template.expectedTime} />
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Senaryo açıklaması
        </p>
        <p className="mt-1">{template.description}</p>
      </div>

      <NumberedList
        title="Bildirilen sorunlar"
        items={template.reportedProblems}
      />
      <NumberedList
        title="Adaydan beklenenler"
        items={template.expectedFromCandidate}
      />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 font-medium text-foreground">{value}</p>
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

function EvidenceDisclosure({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-md border border-border bg-card">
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

function EvidenceBlock({
  label,
  count,
  children,
}: {
  label: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="border-l-2 border-border pl-3">
      <div className="flex items-center gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        {typeof count === "number" && (
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            {count}
          </span>
        )}
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
