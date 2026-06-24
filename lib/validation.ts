import { z } from "zod";
import {
  MAX_CORE_SKILL_SELECTIONS,
  MAX_SUPPORTING_SKILL_SELECTIONS,
} from "@/data/mock/candidate-skill-options";
import { AVAILABLE_SKILLS, REQUIRED_SKILL_COUNT } from "@/data/mock/skills";
import { SKILL_AREAS } from "@/data/mock/skill-areas";

function normalizeUrlInput(value: unknown) {
  if (value === "" || value === null || value === undefined) return undefined;
  if (typeof value !== "string") return value;

  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function normalizePhoneInput(value: string) {
  const digits = value.trim().replace(/\D/g, "");
  let normalized = digits;
  if (normalized.length === 12 && normalized.startsWith("90")) {
    normalized = normalized.slice(2);
  }
  if (normalized.length === 11 && normalized.startsWith("0")) {
    normalized = normalized.slice(1);
  }
  return normalized;
}

const optionalUrlSchema = z
  .preprocess(
    (value) => normalizeUrlInput(value),
    z.string().trim().optional()
  )
  .transform((v) => (v ? v : undefined))
  .pipe(z.string().url().optional());

const profileSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object") return value;
  const raw = value as Record<string, unknown>;
  return {
    fullName: raw.fullName,
    email: raw.email,
    phone: raw.phone,
    linkedinUrl: raw.linkedinUrl ?? raw.linkedInUrl,
    githubUrl: raw.githubUrl ?? raw.githubProfileUrl,
    experienceLevel: raw.experienceLevel,
  };
}, z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .refine((value) => normalizePhoneInput(value).length >= 10, {
      message: "Lütfen geçerli bir telefon numarası girin.",
    }),
  linkedinUrl: optionalUrlSchema,
  githubUrl: optionalUrlSchema,
  experienceLevel: z.enum(["Junior", "Mid", "Senior"]),
}));

const githubProjectSchema = z
  .preprocess((value) => {
    if (!value || typeof value !== "object") return value;
    const raw = value as Record<string, unknown>;
    return {
      repositoryUrl:
        normalizeUrlInput(raw.repositoryUrl ?? raw.repoUrl),
      projectNote:
        raw.projectNote === "" ? undefined : raw.projectNote ?? raw.note,
    };
  }, z.object({
    repositoryUrl: z
      .string()
      .trim()
      .url()
      .regex(/^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/?$/i)
      .optional(),
    projectNote: z.string().trim().max(2000).optional(),
  }))
  .transform((value) => ({
    repositoryUrl: value.repositoryUrl,
    projectNote: value.projectNote || undefined,
  }));

const optionalLongText = z
  .string()
  .trim()
  .max(5000)
  .optional()
  .transform((value) => (value ? value : undefined));

export const applicationSubmissionSchema = z.object({
  profile: profileSchema,
  selectedSkills: z
    .array(z.enum(AVAILABLE_SKILLS))
    .length(REQUIRED_SKILL_COUNT)
    .optional(),
  selectedCandidateSkillOptionIds: z
    .array(z.string().trim().min(1))
    .max(MAX_CORE_SKILL_SELECTIONS + MAX_SUPPORTING_SKILL_SELECTIONS)
    .default([]),
  selectedCoreSkillOptionIds: z
    .array(z.string().trim().min(1))
    .max(MAX_CORE_SKILL_SELECTIONS)
    .default([]),
  selectedSupportingSkillOptionIds: z
    .array(z.string().trim().min(1))
    .max(MAX_SUPPORTING_SKILL_SELECTIONS)
    .default([]),
  selectedTestedSkills: z
    .array(z.enum(AVAILABLE_SKILLS))
    .max(REQUIRED_SKILL_COUNT)
    .default([]),
  supportingSkills: z
    .array(z.enum(AVAILABLE_SKILLS))
    .default([])
    .optional(),
  scenario: z.object({
    problemAnalysis: z.string().trim().min(30).max(5000),
    debuggingApproach: z.string().trim().min(30).max(5000),
    proposedSolution: z.string().trim().min(30).max(5000),
    codeSnippet: z.string().trim().max(8000).optional(),
  }),
  technicalFollowUp: z
    .object({
      criticalDecision: optionalLongText,
      tradeoffChoice: optionalLongText,
      reproductionPlan: optionalLongText,
      aiUsage: optionalLongText,
    })
    .default({
      criticalDecision: undefined,
      tradeoffChoice: undefined,
      reproductionPlan: undefined,
      aiUsage: undefined,
    }),
  githubProject: githubProjectSchema,
  motivation: z.string().trim().min(80).max(5000),
  workStyleAnswers: z
    .record(z.string(), z.number().int().min(1).max(5))
    .refine((answers) => Object.keys(answers).length >= 6, {
      message: "All work-style questions must be answered.",
    }),
}).superRefine((input, ctx) => {
  const tested = new Set(input.selectedSkills ?? []);
  const invalidSelectedTested = input.selectedTestedSkills.filter(
    (skill) => !tested.has(skill)
  );
  const overlap = (input.supportingSkills ?? []).filter((skill) =>
    tested.has(skill)
  );

  if (invalidSelectedTested.length > 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["selectedTestedSkills"],
      message:
        "Selected tested skills must be a subset of scenario-tested skills.",
    });
  }

  if (overlap.length > 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["supportingSkills"],
      message:
        "Supporting skills must be different from tested skills.",
    });
  }
});

const skillAreaScoreSchema = SKILL_AREAS.reduce(
  (shape, area) => ({
    ...shape,
    [area.key]: z.preprocess(
      (value) => {
        if (typeof value === "number") {
          return { score: value, confidence: "LOW", evidenceNote: "" };
        }
        return value;
      },
      z.object({
        score: z.number().int().min(0).max(100),
        confidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
        evidenceNote: z.string().trim().max(2000).default(""),
      })
    ),
  }),
  {} as Record<(typeof SKILL_AREAS)[number]["key"], z.ZodTypeAny>
);

export const evaluationSchema = z.object({
  segment: z.enum(["A", "B", "C", "D"]),
  overallFit: z.number().int().min(0).max(100),
  evidenceConfidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
  summary: z.string().trim().min(1).max(5000),
  strengths: z.array(z.string().trim().min(1).max(1000)).max(12),
  risks: z.array(z.string().trim().min(1).max(1000)).max(12),
  interviewQuestions: z.array(z.string().trim().min(1).max(1000)).max(12),
  skillAreaScores: z.object(skillAreaScoreSchema),
  nedaCandidateCommentShort: z.string().trim().max(1000).default(""),
  nedaCandidateCommentDetailed: z.string().trim().max(5000).default(""),
  targetRoleLevel: z.string().trim().max(120).optional(),
  estimatedCandidateLevel: z.string().trim().max(120).optional(),
  levelFit: z
    .enum([
      "MATCH",
      "PARTIAL_MATCH",
      "OVERQUALIFIED_RISK",
      "UNDERQUALIFIED_RISK",
      "NEEDS_VERIFICATION",
    ])
    .optional(),
  seniorityExplanation: z.string().trim().max(5000).default(""),
  seniorityInterviewCheckpoints: z
    .array(z.string().trim().min(1).max(1000))
    .max(12)
    .default([]),
  scoreBreakdown: z
    .object({
      technicalScenarioScore: z.number().int().min(0).max(100).optional(),
      skillConsistencyScore: z.number().int().min(0).max(100).optional(),
      githubEvidenceScore: z.number().int().min(0).max(100).optional(),
      motivationScore: z.number().int().min(0).max(100).optional(),
      workStyleScore: z.number().int().min(0).max(100).optional(),
      ownershipScore: z.number().int().min(0).max(100).nullable().optional(),
      englishFitScore: z.number().int().min(0).max(100).optional(),
    })
    .default({}),
  englishEvaluation: z
    .object({
      enabled: z.boolean(),
      score: z.number().int().min(0).max(100),
      evidenceConfidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
      includedInOverall: z.boolean(),
      scoreImpact: z.enum(["REPORT_ONLY", "OVERALL_5", "OVERALL_10"]),
      weightedContribution: z.number(),
      intensity: z.enum(["SHORT", "STANDARD", "STRONG"]),
      useCases: z.array(z.string()).default([]),
      dimensions: z.object({
        comprehension: z.number().int().min(0).max(100),
        technicalClarity: z.number().int().min(0).max(100),
        writtenClarity: z.number().int().min(0).max(100),
        roleVocabulary: z.number().int().min(0).max(100),
        professionalTone: z.number().int().min(0).max(100).nullable(),
      }),
      summary: z.string().trim().max(5000),
      strengths: z.array(z.string().trim().max(1000)).default([]),
      risks: z.array(z.string().trim().max(1000)).default([]),
      verificationNote: z.string().trim().max(5000),
      suggestedVoiceQuestion: z.string().trim().max(1000).optional(),
    })
    .optional(),
  aiUsageDeclared: z.string().trim().max(1000).optional(),
  aiUsageExplanation: z.string().trim().max(5000).optional(),
  ownershipConfidence: z.enum(["HIGH", "MEDIUM", "LOW"]).optional(),
  ownershipSummary: z.string().trim().max(5000).optional(),
  showAiUsageToCompany: z.boolean().default(false),
  miniVerificationRequired: z.boolean().default(false),
  miniVerificationPriority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("LOW"),
  miniVerificationReason: z.string().trim().max(5000).default(""),
  miniVerificationQuestions: z
    .array(z.string().trim().min(1).max(1000))
    .max(8)
    .default([]),
  miniVerificationStatus: z
    .enum(["NOT_INVITED", "INVITED", "COMPLETED"])
    .default("NOT_INVITED"),
  miniVerificationResult: z
    .enum(["NOT_ASSESSED", "PASSED", "PARTIAL", "FAILED"])
    .default("NOT_ASSESSED"),
  miniVerificationNote: z.string().trim().max(5000).optional(),
  evaluationSource: z
    .enum(["MANUAL", "DRAFT_HELPER", "RUBRIC_DRAFT", "AI_DRAFT", "ADMIN_EDITED"])
    .default("MANUAL"),
  evaluationConfigVersion: z.string().trim().max(120).optional(),
  assessmentPromptVersion: z.string().trim().max(120).optional(),
  reportPromptVersion: z.string().trim().max(120).optional(),
  modelName: z.string().trim().max(120).optional(),
  rubricDebugJson: z.string().trim().max(200000).optional(),
});

export type ApplicationSubmissionInput = z.infer<
  typeof applicationSubmissionSchema
>;
