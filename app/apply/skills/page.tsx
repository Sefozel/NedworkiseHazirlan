"use client";

import { useRouter } from "next/navigation";
import { Check, Info } from "lucide-react";
import { useApplication } from "@/components/candidate/application-provider";
import { FlowFooter } from "@/components/candidate/flow-progress";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  FIXED_PRODUCT_FRONTEND_CORE_SKILL_OPTIONS,
  FIXED_PRODUCT_FRONTEND_SUPPORTING_SKILL_OPTIONS,
  MAX_CORE_SKILL_SELECTIONS,
  MAX_SUPPORTING_SKILL_SELECTIONS,
  type PublicCandidateSkillOption,
} from "@/data/mock/candidate-skill-options";
import { DEFAULT_TESTED_SKILLS } from "@/data/mock/skills";
import { cn } from "@/lib/utils";

const CORE_OPTIONS = FIXED_PRODUCT_FRONTEND_CORE_SKILL_OPTIONS;
const SUPPORTING_OPTIONS = FIXED_PRODUCT_FRONTEND_SUPPORTING_SKILL_OPTIONS;

export default function SkillsPage() {
  const router = useRouter();
  const { state, update } = useApplication();
  const selectedCore = state.selectedCoreSkillOptionIds;
  const selectedSupporting = state.selectedSupportingSkillOptionIds;
  const canAddCore = selectedCore.length < MAX_CORE_SKILL_SELECTIONS;
  const canAddSupporting =
    selectedSupporting.length < MAX_SUPPORTING_SKILL_SELECTIONS;

  const toggleCoreOption = (optionId: string) => {
    if (selectedCore.includes(optionId)) {
      update(
        "selectedCoreSkillOptionIds",
        selectedCore.filter((id) => id !== optionId)
      );
      return;
    }
    if (!canAddCore) return;
    update("selectedCoreSkillOptionIds", [...selectedCore, optionId]);
  };

  const toggleSupportingOption = (optionId: string) => {
    if (selectedSupporting.includes(optionId)) {
      update(
        "selectedSupportingSkillOptionIds",
        selectedSupporting.filter((id) => id !== optionId)
      );
      return;
    }
    if (!canAddSupporting) return;
    update("selectedSupportingSkillOptionIds", [...selectedSupporting, optionId]);
  };

  const continueToScenario = () => {
    update("selectedSkills", [...DEFAULT_TESTED_SKILLS]);
    update("selectedTestedSkills", []);
    update("selectedCandidateSkillOptionIds", [
      ...selectedCore,
      ...selectedSupporting,
    ]);
    update("supportingSkills", []);
    router.push("/apply/scenario");
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>Yetenek profiliniz</CardTitle>
          <CardDescription>
            Bu role yakın olduğunuz teknik alanları seçin. NEDA teknik cevabınızı
            ayrıca değerlendirir; bu seçimler profil uyumu ve bağlam sinyali
            olarak okunur.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-start gap-2 rounded-md border border-sky-100 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/40 p-3 text-xs text-sky-950 dark:text-sky-200">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              Ana yetenekler rol uyumu sinyali olarak okunur. Destekleyici
              yetenekler profil bağlamı sağlar ve doğrudan puanlamaya dahil
              edilmez.
            </p>
          </div>

          <SkillOptionSection
            title="Ana yetenekler"
            description="Rol için en yakın olduğunuz ana teknik alanları seçin."
            note={`En fazla ${MAX_CORE_SKILL_SELECTIONS} alan seçin. Her şeyi seçmeniz gerekmez.`}
            counter={`${selectedCore.length}/${MAX_CORE_SKILL_SELECTIONS} seçildi`}
            options={CORE_OPTIONS}
            selectedIds={selectedCore}
            canAddMore={canAddCore}
            onToggle={toggleCoreOption}
          />

          <SkillOptionSection
            title="Destekleyici yetenekler"
            description="Bu alanlar profil bağlamı sağlar; doğrudan puanlamaya dahil edilmez."
            note="Size uygun ek alanları seçebilirsiniz."
            counter={`${selectedSupporting.length} seçildi`}
            options={SUPPORTING_OPTIONS}
            selectedIds={selectedSupporting}
            canAddMore={canAddSupporting}
            onToggle={toggleSupportingOption}
          />
        </CardContent>
      </Card>

      <FlowFooter
        backHref="/apply/profile"
        nextDisabled={false}
        onNext={continueToScenario}
      />
    </div>
  );
}

function SkillOptionSection({
  title,
  description,
  note,
  counter,
  options,
  selectedIds,
  canAddMore,
  onToggle,
}: {
  title: string;
  description: string;
  note: string;
  counter: string;
  options: PublicCandidateSkillOption[];
  selectedIds: string[];
  canAddMore: boolean;
  onToggle: (optionId: string) => void;
}) {
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {note}
          </p>
        </div>
        <span className="w-fit rounded-full bg-muted/50 px-3 py-1.5 text-xs font-semibold text-foreground">
          {counter}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <SkillOptionCard
            key={option.id}
            option={option}
            selected={selectedIds.includes(option.id)}
            disabled={!selectedIds.includes(option.id) && !canAddMore}
            onToggle={() => onToggle(option.id)}
          />
        ))}
      </div>
    </section>
  );
}

function SkillOptionCard({
  option,
  selected,
  disabled,
  onToggle,
}: {
  option: PublicCandidateSkillOption;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        "flex h-full min-h-0 flex-col rounded-lg border p-4 text-left transition-colors",
        selected
          ? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 shadow-sm dark:text-emerald-200"
          : "border-border bg-card text-foreground hover:border-foreground/30 hover:bg-muted/30",
        disabled && "cursor-not-allowed opacity-45 hover:border-border hover:bg-card"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{option.label}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {option.description}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold",
            selected
              ? "border-emerald-200 dark:border-emerald-900/50 bg-card text-emerald-800 dark:text-emerald-300"
              : "border-border bg-muted/40 text-muted-foreground"
          )}
        >
          {selected ? (
            <span className="inline-flex items-center gap-1">
              <Check className="h-3 w-3" />
              Seçildi
            </span>
          ) : (
            "Seç"
          )}
        </span>
      </div>
    </button>
  );
}
