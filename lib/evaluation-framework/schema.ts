import { z } from "zod";
import {
  EVALUATION_APPROACH_CATALOG,
  EVALUATION_PRIORITY_CATALOG,
  MEASUREMENT_AREA_CATALOG,
} from "@/lib/evaluation-framework/catalog";
import {
  AI_EVALUATION_PLAN_SCHEMA_VERSION,
  APPROVED_EVALUATION_PLAN_SCHEMA_VERSION,
  EVALUATION_DEPTHS,
  EVALUATION_FRAMEWORK_VERSION,
  EVALUATION_INTENTS,
  EVALUATION_PLAN_PROMPT_VERSION,
  INDUSTRY_OVERLAYS,
  CANONICAL_ROLE_FAMILIES,
  type AiEvaluationPlanDraft,
  type ApprovedEvaluationPlan,
} from "@/lib/evaluation-framework/types";

const measurementAreaIds = MEASUREMENT_AREA_CATALOG.map((item) => item.id);
const priorityIds = EVALUATION_PRIORITY_CATALOG.map((item) => item.id);
const approachIds = EVALUATION_APPROACH_CATALOG.map((item) => item.id);

export const aiEvaluationPlanDraftSchema = z
  .object({
    schemaVersion: z.literal(AI_EVALUATION_PLAN_SCHEMA_VERSION),
    catalogVersion: z.literal(EVALUATION_FRAMEWORK_VERSION),
    // Provider compatibility only. Server boundaries always overwrite this value.
    inputHash: z.string().min(16),
    planRunId: z.string().min(1),
    model: z.string().min(1),
    promptVersion: z.literal(EVALUATION_PLAN_PROMPT_VERSION),
    generatedAt: z.string().min(1),
    roleFamilyUsed: z.enum(CANONICAL_ROLE_FAMILIES),
    seniorityUsed: z.string().min(1),
    industryOverlayUsed: z.enum(INDUSTRY_OVERLAYS),
    evaluationIntent: z.enum(EVALUATION_INTENTS),
    measurementAreaCandidates: z
      .array(
        z.object({
          id: z.enum(measurementAreaIds as [string, ...string[]]),
          reason: z.string().min(1),
          selectedByDefault: z.boolean(),
          importance: z.enum(["primary", "supporting"]),
        })
      )
      .min(3)
      .max(8),
    priorityCandidates: z
      .array(
        z.object({
          id: z.enum(priorityIds as [string, ...string[]]),
          reason: z.string().min(1),
          selectedByDefault: z.boolean(),
        })
      )
      .min(3)
      .max(6),
    approachCandidates: z
      .array(
        z.object({
          id: z.enum(approachIds as [string, ...string[]]),
          reason: z.string().min(1),
          recommended: z.boolean(),
        })
      )
      .min(1)
      .max(3),
    suggestedDurationMinutes: z.number().int().min(8).max(90),
    suggestedDepth: z.enum(EVALUATION_DEPTHS),
    expectedEvidence: z.array(z.string().min(1)).min(2).max(8),
    avoidAsPrimary: z.array(z.string().min(1)).max(12),
    clarificationWarnings: z.array(z.string().min(1)).max(8),
    decisionTrace: z
      .object({
        roleFamily: z.enum(CANONICAL_ROLE_FAMILIES),
        seniority: z.string().min(1),
        evaluationPurpose: z.enum(EVALUATION_INTENTS),
        approach: z.string().min(1),
        selectedMeasurementAreas: z.array(z.string().min(1)),
        selectedPriorities: z.array(z.string().min(1)),
        suppressedAreas: z.array(
          z.object({
            id: z.string().min(1),
            reason: z.string().min(1),
          })
        ),
        guardWarnings: z.array(z.string().min(1)),
        durationMinutes: z.number().int().min(8).max(90),
        depth: z.enum(EVALUATION_DEPTHS),
      })
      .optional(),
    requiresCompanyApproval: z.literal(true),
  })
  .superRefine((value, ctx) => {
    const selectedMeasurementCount = value.measurementAreaCandidates.filter(
      (item) => item.selectedByDefault
    ).length;
    if (selectedMeasurementCount < 3 || selectedMeasurementCount > 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["measurementAreaCandidates"],
        message: "Default measurement area count must be between 3 and 5.",
      });
    }
    const selectedPriorityCount = value.priorityCandidates.filter(
      (item) => item.selectedByDefault
    ).length;
    if (selectedPriorityCount < 3 || selectedPriorityCount > 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["priorityCandidates"],
        message: "Default priority count must be between 3 and 4.",
      });
    }
    const recommendedApproachCount = value.approachCandidates.filter(
      (item) => item.recommended
    ).length;
    if (recommendedApproachCount !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["approachCandidates"],
        message: "Exactly one approach must be recommended.",
      });
    }
  });

export const approvedEvaluationPlanSchema = z
  .object({
    schemaVersion: z.literal(APPROVED_EVALUATION_PLAN_SCHEMA_VERSION),
    catalogVersion: z.literal(EVALUATION_FRAMEWORK_VERSION),
    approvedJobAnalysisId: z.string().min(1),
    evaluationIntent: z.enum(EVALUATION_INTENTS),
    measurementAreaIds: z
      .array(z.enum(measurementAreaIds as [string, ...string[]]))
      .min(3)
      .max(8),
    customMeasurementAreas: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1),
          description: z.string().nullable(),
        })
      )
      .max(5)
      .default([]),
    priorityIds: z.array(z.enum(priorityIds as [string, ...string[]])).min(3).max(6),
    approachId: z.enum(approachIds as [string, ...string[]]),
    customApproach: z
      .object({
        label: z.string().min(1),
        description: z.string().min(1),
      })
      .nullable()
      .default(null),
    durationMinutes: z.number().int().min(8).max(90),
    depth: z.enum(EVALUATION_DEPTHS),
    companyNotes: z.string().nullable().default(null),
    approvedBy: z.string().min(1),
    approvedAt: z.string().min(1),
    sourceAiPlanRunId: z.string().min(1),
    planInputHash: z.string().min(16),
  })
  .superRefine((value, ctx) => {
    if (!value.measurementAreaIds.length && !value.customMeasurementAreas.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["measurementAreaIds"],
        message: "At least one measurement area is required.",
      });
    }
  });

export function parseAiEvaluationPlanDraft(value: unknown) {
  const parsed = aiEvaluationPlanDraftSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseApprovedEvaluationPlan(value: unknown) {
  const parsed = approvedEvaluationPlanSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function assertAiEvaluationPlanDraft(
  value: unknown
): AiEvaluationPlanDraft {
  return aiEvaluationPlanDraftSchema.parse(value);
}

export function assertApprovedEvaluationPlan(
  value: unknown
): ApprovedEvaluationPlan {
  return approvedEvaluationPlanSchema.parse(value);
}

export const AI_EVALUATION_PLAN_OUTPUT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "schemaVersion",
    "catalogVersion",
    "inputHash",
    "roleFamilyUsed",
    "seniorityUsed",
    "industryOverlayUsed",
    "evaluationIntent",
    "measurementAreaCandidates",
    "priorityCandidates",
    "approachCandidates",
    "suggestedDurationMinutes",
    "suggestedDepth",
    "expectedEvidence",
    "avoidAsPrimary",
    "clarificationWarnings",
    "requiresCompanyApproval",
  ],
  properties: {
    schemaVersion: { type: "string", enum: [AI_EVALUATION_PLAN_SCHEMA_VERSION] },
    catalogVersion: { type: "string", enum: [EVALUATION_FRAMEWORK_VERSION] },
    inputHash: { type: "string" },
    roleFamilyUsed: { type: "string", enum: CANONICAL_ROLE_FAMILIES },
    seniorityUsed: { type: "string" },
    industryOverlayUsed: { type: "string", enum: INDUSTRY_OVERLAYS },
    evaluationIntent: { type: "string", enum: EVALUATION_INTENTS },
    measurementAreaCandidates: {
      type: "array",
      minItems: 5,
      maxItems: 8,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "reason", "selectedByDefault", "importance"],
        properties: {
          id: { type: "string", enum: measurementAreaIds },
          reason: { type: "string" },
          selectedByDefault: { type: "boolean" },
          importance: { type: "string", enum: ["primary", "supporting"] },
        },
      },
    },
    priorityCandidates: {
      type: "array",
      minItems: 4,
      maxItems: 6,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "reason", "selectedByDefault"],
        properties: {
          id: { type: "string", enum: priorityIds },
          reason: { type: "string" },
          selectedByDefault: { type: "boolean" },
        },
      },
    },
    approachCandidates: {
      type: "array",
      minItems: 2,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "reason", "recommended"],
        properties: {
          id: { type: "string", enum: approachIds },
          reason: { type: "string" },
          recommended: { type: "boolean" },
        },
      },
    },
    suggestedDurationMinutes: { type: "number" },
    suggestedDepth: { type: "string", enum: EVALUATION_DEPTHS },
    expectedEvidence: { type: "array", items: { type: "string" } },
    avoidAsPrimary: { type: "array", items: { type: "string" } },
    clarificationWarnings: { type: "array", items: { type: "string" } },
    requiresCompanyApproval: { type: "boolean", enum: [true] },
  },
} as const;
