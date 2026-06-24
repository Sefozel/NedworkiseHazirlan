"use client";

import * as React from "react";

export type ExperienceLevel = "Junior" | "Mid" | "Senior";

export type ApplicationState = {
  profile: {
    fullName: string;
    email: string;
    phone: string;
    linkedinUrl: string;
    githubUrl: string;
    experienceLevel: ExperienceLevel | "";
  };
  selectedSkills: string[];
  selectedTestedSkills: string[];
  selectedCandidateSkillOptionIds: string[];
  selectedCoreSkillOptionIds: string[];
  selectedSupportingSkillOptionIds: string[];
  supportingSkills: string[];
  scenario: {
    problemAnalysis: string;
    debuggingApproach: string;
    proposedSolution: string;
    codeSnippet: string;
  };
  technicalFollowUp: {
    criticalDecision: string;
    tradeoffChoice: string;
    reproductionPlan: string;
    aiUsage: string;
  };
  githubProject: {
    repositoryUrl: string;
    projectNote: string;
  };
  motivation: string;
  workStyleAnswers: Record<string, number>;
};

const initialState: ApplicationState = {
  profile: {
    fullName: "",
    email: "",
    phone: "",
    linkedinUrl: "",
    githubUrl: "",
    experienceLevel: "",
  },
  selectedSkills: [],
  selectedTestedSkills: [],
  selectedCandidateSkillOptionIds: [],
  selectedCoreSkillOptionIds: [],
  selectedSupportingSkillOptionIds: [],
  supportingSkills: [],
  scenario: {
    problemAnalysis: "",
    debuggingApproach: "",
    proposedSolution: "",
    codeSnippet: "",
  },
  technicalFollowUp: {
    criticalDecision: "",
    tradeoffChoice: "",
    reproductionPlan: "",
    aiUsage: "",
  },
  githubProject: {
    repositoryUrl: "",
    projectNote: "",
  },
  motivation: "",
  workStyleAnswers: {},
};

type Ctx = {
  state: ApplicationState;
  hydrated: boolean;
  update: <K extends keyof ApplicationState>(
    key: K,
    value: ApplicationState[K]
  ) => void;
  reset: () => void;
};

const ApplicationContext = React.createContext<Ctx | null>(null);

const STORAGE_KEY = "neda_application_state_v1";

function normalizeState(value: unknown): ApplicationState {
  if (!value || typeof value !== "object") return initialState;

  const draft = value as Partial<ApplicationState> & {
    profile?: Partial<ApplicationState["profile"]> & {
      linkedInUrl?: string;
      githubProfileUrl?: string;
    };
    githubProject?: Partial<ApplicationState["githubProject"]> & {
      repoUrl?: string;
      note?: string;
    };
  };

  return {
    ...initialState,
    ...draft,
    profile: {
      ...initialState.profile,
      ...draft.profile,
      phone: draft.profile?.phone ?? "",
      linkedinUrl:
        draft.profile?.linkedinUrl ?? draft.profile?.linkedInUrl ?? "",
      githubUrl: draft.profile?.githubUrl ?? draft.profile?.githubProfileUrl ?? "",
    },
    scenario: { ...initialState.scenario, ...draft.scenario },
    technicalFollowUp: {
      ...initialState.technicalFollowUp,
      ...draft.technicalFollowUp,
    },
    githubProject: {
      repositoryUrl:
        draft.githubProject?.repositoryUrl ?? draft.githubProject?.repoUrl ?? "",
      projectNote:
        draft.githubProject?.projectNote ?? draft.githubProject?.note ?? "",
    },
    selectedSkills: Array.isArray(draft.selectedSkills)
      ? draft.selectedSkills
      : initialState.selectedSkills,
    selectedTestedSkills: Array.isArray(
      (draft as { selectedTestedSkills?: unknown }).selectedTestedSkills
    )
      ? ((draft as { selectedTestedSkills?: string[] }).selectedTestedSkills ?? [])
      : initialState.selectedTestedSkills,
    selectedCandidateSkillOptionIds: Array.isArray(
      (draft as { selectedCandidateSkillOptionIds?: unknown })
        .selectedCandidateSkillOptionIds
    )
      ? ((draft as { selectedCandidateSkillOptionIds?: string[] })
          .selectedCandidateSkillOptionIds ?? [])
      : initialState.selectedCandidateSkillOptionIds,
    selectedCoreSkillOptionIds: Array.isArray(
      (draft as { selectedCoreSkillOptionIds?: unknown })
        .selectedCoreSkillOptionIds
    )
      ? ((draft as { selectedCoreSkillOptionIds?: string[] })
          .selectedCoreSkillOptionIds ?? [])
      : Array.isArray(
            (draft as { selectedCandidateSkillOptionIds?: unknown })
              .selectedCandidateSkillOptionIds
          )
        ? ((draft as { selectedCandidateSkillOptionIds?: string[] })
            .selectedCandidateSkillOptionIds ?? [])
        : initialState.selectedCoreSkillOptionIds,
    selectedSupportingSkillOptionIds: Array.isArray(
      (draft as { selectedSupportingSkillOptionIds?: unknown })
        .selectedSupportingSkillOptionIds
    )
      ? ((draft as { selectedSupportingSkillOptionIds?: string[] })
          .selectedSupportingSkillOptionIds ?? [])
      : initialState.selectedSupportingSkillOptionIds,
    supportingSkills: Array.isArray(draft.supportingSkills)
      ? draft.supportingSkills
      : initialState.supportingSkills,
    workStyleAnswers:
      draft.workStyleAnswers && typeof draft.workStyleAnswers === "object"
        ? draft.workStyleAnswers
        : initialState.workStyleAnswers,
  };
}

export function ApplicationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = React.useState<ApplicationState>(initialState);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setState(normalizeState(JSON.parse(raw)));
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state, hydrated]);

  const update = React.useCallback(
    <K extends keyof ApplicationState>(key: K, value: ApplicationState[K]) => {
      setState((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const reset = React.useCallback(() => {
    setState(initialState);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return (
    <ApplicationContext.Provider value={{ state, hydrated, update, reset }}>
      {children}
    </ApplicationContext.Provider>
  );
}

export function useApplication() {
  const ctx = React.useContext(ApplicationContext);
  if (!ctx) {
    throw new Error("useApplication must be used inside ApplicationProvider");
  }
  return ctx;
}
