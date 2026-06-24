import { z } from "zod";
import { JOB_INTELLIGENCE_SCHEMA_VERSION } from "@/lib/job-intelligence/types";

const evidenceStatusValues = ["explicit", "inferred", "missing", "conflicting"] as const;
const roleFamilyValues = [
  "software_engineering",
  "backend",
  "frontend",
  "full_stack",
  "ai_engineering",
  "data",
  "devops_sre",
  "database_administration",
  "qa_test",
  "product",
  "design",
  "support_implementation",
  "hr_people",
  "sales_marketing",
  "operations",
  "other",
] as const;
const seniorityBandValues = [
  "intern",
  "junior",
  "junior_plus",
  "mid",
  "mid_plus",
  "senior",
  "lead",
  "unknown",
] as const;
const requirementTypeValues = [
  "required",
  "preferred",
  "alternative",
  "at_least_one",
  "awareness",
  "willingness",
  "mentioned",
] as const;
const skillRelevanceValues = [
  "core",
  "supporting",
  "preferred",
  "not_assessment_critical",
] as const;
const scenarioFormatValues = [
  "code_review",
  "debugging",
  "feature_design",
  "system_decision",
  "data_analysis",
  "workflow_integration",
  "incident_analysis",
  "product_case",
  "written_reasoning",
  "other",
] as const;

const confidence = z.number().min(0).max(1);
const evidenceItemSchema = z
  .object({
    sourceSpanId: z.string(),
    quote: z.string(),
    rationale: z.string(),
  })
  .strict();

const extractedTextFieldSchema = z
  .object({
    value: z.string().nullable(),
    status: z.enum(evidenceStatusValues),
    confidence,
    evidence: z.array(evidenceItemSchema).max(3),
    requiresCompanyApproval: z.boolean(),
  })
  .strict();

const extractedStringListFieldSchema = z
  .object({
    values: z.array(z.string()),
    status: z.enum(evidenceStatusValues),
    confidence,
    evidence: z.array(evidenceItemSchema).max(3),
    requiresCompanyApproval: z.boolean(),
  })
  .strict();

const roleCandidateSchema = z
  .object({
    canonicalLabel: z.string(),
    displayLabel: z.string(),
    roleFamily: z.enum(roleFamilyValues),
    specialization: z.string().nullable(),
    confidence,
    evidence: z.array(evidenceItemSchema).max(3),
  })
  .strict();

const roleSignalSchema = z
  .object({
    label: z.string(),
    confidence,
    evidence: z.array(evidenceItemSchema).max(3),
  })
  .strict();

const skillEvidenceSchema = z
  .object({
    canonicalLabel: z.string(),
    displayLabel: z.string(),
    requirementType: z.enum(requirementTypeValues),
    relevance: z.enum(skillRelevanceValues),
    confidence,
    evidence: z.array(evidenceItemSchema).max(3),
    requiresCompanyApproval: z.boolean(),
  })
  .strict();

const alternativeSkillGroupSchema = z
  .object({
    label: z.string(),
    alternatives: z.array(z.string()),
    requirementType: z.enum(["alternative", "at_least_one", "willingness"]),
    confidence,
    evidence: z.array(evidenceItemSchema).max(3),
  })
  .strict();

const seniorityAssessmentSchema = z
  .object({
    suggestedBand: z.enum(seniorityBandValues),
    alternatives: z.array(z.enum(seniorityBandValues)),
    confidence,
    evidence: z.array(evidenceItemSchema).max(3),
    requiresCompanyApproval: z.boolean(),
  })
  .strict();

const scenarioFormatCandidateSchema = z
  .object({
    format: z.enum(scenarioFormatValues),
    label: z.string(),
    reason: z.string(),
    targetSkills: z.array(z.string()),
    confidence,
  })
  .strict();

const clarificationQuestionSchema = z
  .object({
    question: z.string(),
    reason: z.string(),
    targetField: z.string(),
    priority: z.enum(["critical", "useful"]),
  })
  .strict();

const contradictionSchema = z
  .object({
    field: z.string(),
    description: z.string(),
    evidence: z.array(evidenceItemSchema).max(3),
    requiresCompanyApproval: z.boolean(),
  })
  .strict();

const missingCriticalInformationSchema = z
  .object({
    field: z.string(),
    reason: z.string(),
    blocksFinalScenario: z.boolean(),
  })
  .strict();

export const jobIntelligenceSnapshotSchema = z
  .object({
    schemaVersion: z.literal(JOB_INTELLIGENCE_SCHEMA_VERSION),
    detectedLanguage: z.enum(["tr", "en", "mixed", "unknown"]),
    conciseSummary: z.string(),
    company: z
      .object({
        postingCompanyName: extractedTextFieldSchema,
        sector: extractedTextFieldSchema,
        productType: extractedTextFieldSchema,
        targetUsers: extractedStringListFieldSchema,
        companyDescription: extractedTextFieldSchema,
        accountCompanyConflict: z
          .object({
            hasConflict: z.boolean(),
            description: z.string().nullable(),
            evidence: z.array(evidenceItemSchema).max(3),
          })
          .strict(),
      })
      .strict(),
    employment: z
      .object({
        jobType: extractedTextFieldSchema,
        contractType: extractedTextFieldSchema,
        location: extractedTextFieldSchema,
        workModel: extractedTextFieldSchema,
        compensation: z
          .object({
            minimum: z.number().nullable(),
            maximum: z.number().nullable(),
            currency: z.string().nullable(),
            period: z.string().nullable(),
            grossOrNet: z.enum(["gross", "net", "unknown"]),
            status: z.enum(evidenceStatusValues),
            confidence,
            evidence: z.array(evidenceItemSchema).max(3),
          })
          .strict(),
      })
      .strict(),
    roleFrame: z
      .object({
        explicitTitle: extractedTextFieldSchema,
        primaryRole: roleCandidateSchema,
        alternativeRoles: z.array(roleCandidateSchema).max(3),
        seniority: seniorityAssessmentSchema,
        primaryResponsibilities: z.array(roleSignalSchema).max(10),
        implementationSurfaces: z.array(roleSignalSchema).max(10),
        supportSignals: z.array(roleSignalSchema).max(8),
        preferredDepth: z.array(roleSignalSchema).max(10),
        domainContext: z.array(roleSignalSchema).max(6),
        avoidAsPrimary: z.array(z.string()),
      })
      .strict(),
    skills: z
      .object({
        core: z.array(skillEvidenceSchema).max(15),
        supporting: z.array(skillEvidenceSchema).max(15),
        preferred: z.array(skillEvidenceSchema).max(15),
        notAssessmentCritical: z.array(skillEvidenceSchema).max(15),
        alternativeGroups: z.array(alternativeSkillGroupSchema),
      })
      .strict(),
    scenarioGuidance: z
      .object({
        recommendedFormats: z.array(scenarioFormatCandidateSchema).max(3),
        focusAreas: z.array(z.string()).max(8),
        avoidAreas: z.array(z.string()).max(8),
        artifactSuggestions: z.array(z.string()).max(6),
      })
      .strict(),
    contradictions: z.array(contradictionSchema),
    missingCriticalInformation: z.array(missingCriticalInformationSchema),
    clarificationQuestions: z.array(clarificationQuestionSchema).max(5),
    readiness: z.enum(["ready", "draft_allowed", "blocked"]),
  })
  .strict();

export type JobIntelligenceSnapshotOutput = z.infer<typeof jobIntelligenceSnapshotSchema>;

export function validateJobIntelligenceOutput(value: unknown) {
  return jobIntelligenceSnapshotSchema.safeParse(value);
}

const stringSchema = { type: "string" } as const;
const numberSchema = { type: "number" } as const;
const booleanSchema = { type: "boolean" } as const;
const nullableString = { anyOf: [{ type: "string" }, { type: "null" }] } as const;
const nullableNumber = { anyOf: [{ type: "number" }, { type: "null" }] } as const;

function objectSchema(properties: Record<string, unknown>, required = Object.keys(properties)) {
  return {
    type: "object",
    additionalProperties: false,
    properties,
    required,
  };
}

function arrayOf(items: unknown, maxItems?: number) {
  return {
    type: "array",
    items,
    ...(maxItems ? { maxItems } : {}),
  };
}

const evidenceItemJson = objectSchema({
  sourceSpanId: stringSchema,
  quote: stringSchema,
  rationale: stringSchema,
});

const extractedTextFieldJson = objectSchema({
  value: nullableString,
  status: { type: "string", enum: [...evidenceStatusValues] },
  confidence: numberSchema,
  evidence: arrayOf(evidenceItemJson, 3),
  requiresCompanyApproval: booleanSchema,
});

const extractedStringListFieldJson = objectSchema({
  values: arrayOf(stringSchema),
  status: { type: "string", enum: [...evidenceStatusValues] },
  confidence: numberSchema,
  evidence: arrayOf(evidenceItemJson, 3),
  requiresCompanyApproval: booleanSchema,
});

const roleCandidateJson = objectSchema({
  canonicalLabel: stringSchema,
  displayLabel: stringSchema,
  roleFamily: { type: "string", enum: [...roleFamilyValues] },
  specialization: nullableString,
  confidence: numberSchema,
  evidence: arrayOf(evidenceItemJson, 3),
});

const roleSignalJson = objectSchema({
  label: stringSchema,
  confidence: numberSchema,
  evidence: arrayOf(evidenceItemJson, 3),
});

const skillEvidenceJson = objectSchema({
  canonicalLabel: stringSchema,
  displayLabel: stringSchema,
  requirementType: { type: "string", enum: [...requirementTypeValues] },
  relevance: { type: "string", enum: [...skillRelevanceValues] },
  confidence: numberSchema,
  evidence: arrayOf(evidenceItemJson, 3),
  requiresCompanyApproval: booleanSchema,
});

const seniorityAssessmentJson = objectSchema({
  suggestedBand: { type: "string", enum: [...seniorityBandValues] },
  alternatives: arrayOf({ type: "string", enum: [...seniorityBandValues] }),
  confidence: numberSchema,
  evidence: arrayOf(evidenceItemJson, 3),
  requiresCompanyApproval: booleanSchema,
});

export const JOB_INTELLIGENCE_OUTPUT_JSON_SCHEMA = objectSchema({
  schemaVersion: { type: "string", enum: [JOB_INTELLIGENCE_SCHEMA_VERSION] },
  detectedLanguage: { type: "string", enum: ["tr", "en", "mixed", "unknown"] },
  conciseSummary: stringSchema,
  company: objectSchema({
    postingCompanyName: extractedTextFieldJson,
    sector: extractedTextFieldJson,
    productType: extractedTextFieldJson,
    targetUsers: extractedStringListFieldJson,
    companyDescription: extractedTextFieldJson,
    accountCompanyConflict: objectSchema({
      hasConflict: booleanSchema,
      description: nullableString,
      evidence: arrayOf(evidenceItemJson, 3),
    }),
  }),
  employment: objectSchema({
    jobType: extractedTextFieldJson,
    contractType: extractedTextFieldJson,
    location: extractedTextFieldJson,
    workModel: extractedTextFieldJson,
    compensation: objectSchema({
      minimum: nullableNumber,
      maximum: nullableNumber,
      currency: nullableString,
      period: nullableString,
      grossOrNet: { type: "string", enum: ["gross", "net", "unknown"] },
      status: { type: "string", enum: [...evidenceStatusValues] },
      confidence: numberSchema,
      evidence: arrayOf(evidenceItemJson, 3),
    }),
  }),
  roleFrame: objectSchema({
    explicitTitle: extractedTextFieldJson,
    primaryRole: roleCandidateJson,
    alternativeRoles: arrayOf(roleCandidateJson, 3),
    seniority: seniorityAssessmentJson,
    primaryResponsibilities: arrayOf(roleSignalJson, 10),
    implementationSurfaces: arrayOf(roleSignalJson, 10),
    supportSignals: arrayOf(roleSignalJson, 8),
    preferredDepth: arrayOf(roleSignalJson, 10),
    domainContext: arrayOf(roleSignalJson, 6),
    avoidAsPrimary: arrayOf(stringSchema, 8),
  }),
  skills: objectSchema({
    core: arrayOf(skillEvidenceJson, 15),
    supporting: arrayOf(skillEvidenceJson, 15),
    preferred: arrayOf(skillEvidenceJson, 15),
    notAssessmentCritical: arrayOf(skillEvidenceJson, 15),
    alternativeGroups: arrayOf(
      objectSchema({
        label: stringSchema,
        alternatives: arrayOf(stringSchema),
        requirementType: {
          type: "string",
          enum: ["alternative", "at_least_one", "willingness"],
        },
        confidence: numberSchema,
        evidence: arrayOf(evidenceItemJson, 3),
      })
    ),
  }),
  scenarioGuidance: objectSchema({
    recommendedFormats: arrayOf(
      objectSchema({
        format: { type: "string", enum: [...scenarioFormatValues] },
        label: stringSchema,
        reason: stringSchema,
        targetSkills: arrayOf(stringSchema),
        confidence: numberSchema,
      }),
      3
    ),
    focusAreas: arrayOf(stringSchema, 8),
    avoidAreas: arrayOf(stringSchema, 8),
    artifactSuggestions: arrayOf(stringSchema, 6),
  }),
  contradictions: arrayOf(
    objectSchema({
      field: stringSchema,
      description: stringSchema,
      evidence: arrayOf(evidenceItemJson, 3),
      requiresCompanyApproval: booleanSchema,
    })
  ),
  missingCriticalInformation: arrayOf(
    objectSchema({
      field: stringSchema,
      reason: stringSchema,
      blocksFinalScenario: booleanSchema,
    })
  ),
  clarificationQuestions: arrayOf(
    objectSchema({
      question: stringSchema,
      reason: stringSchema,
      targetField: stringSchema,
      priority: { type: "string", enum: ["critical", "useful"] },
    }),
    5
  ),
  readiness: { type: "string", enum: ["ready", "draft_allowed", "blocked"] },
});
