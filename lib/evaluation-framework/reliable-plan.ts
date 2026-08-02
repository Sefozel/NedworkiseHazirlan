import { randomUUID } from "node:crypto";
import {
  requestEvaluationPlanDraftWithCache,
  type EvaluationPlanCacheDependencies,
} from "@/lib/evaluation-framework/cache";
import { applyCanonicalEvaluationPlanIdentity } from "@/lib/evaluation-framework/identity";
import { buildManualEvaluationPlanDraft } from "@/lib/evaluation-framework/plan";
import { aiEvaluationPlanDraftSchema } from "@/lib/evaluation-framework/schema";
import {
  type AiEvaluationPlanDraft,
  type EvaluationPlanConfig,
  type EvaluationPlanInput,
} from "@/lib/evaluation-framework/types";

export type ReliableEvaluationPlanDraftResult = {
  ok: true;
  draft: AiEvaluationPlanDraft;
  source:
    | "openai_evaluation_plan"
    | "openai_evaluation_plan_retry"
    | "deterministic_catalog_fallback";
  cacheStatus?: "hit" | "miss" | "bypass";
  tokenUsage?: Record<string, unknown>;
  warnings: string[];
};

type AttemptIssue = {
  stage: "provider" | "schema" | "catalog" | "network";
  message: string;
};

export async function requestReliableEvaluationPlanDraft({
  input,
  config,
  bypassCache = false,
  cacheDependencies,
}: {
  input: EvaluationPlanInput;
  config: EvaluationPlanConfig;
  bypassCache?: boolean;
  cacheDependencies?: Partial<EvaluationPlanCacheDependencies>;
}): Promise<ReliableEvaluationPlanDraftResult> {
  const issues: AttemptIssue[] = [];
  const first = await attemptOpenAiPlan({
    input,
    config,
    bypassCache,
    cacheDependencies,
    source: "openai_evaluation_plan",
  });
  if (first.ok) return first;
  issues.push(first.issue);

  const retry = await attemptOpenAiPlan({
    input,
    config,
    bypassCache: true,
    cacheDependencies,
    source: "openai_evaluation_plan_retry",
  });
  if (retry.ok) {
    return {
      ...retry,
      warnings: [...issueMessages(issues), ...retry.warnings],
    };
  }
  issues.push(retry.issue);

  const fallback = applyCanonicalEvaluationPlanIdentity(
    buildManualEvaluationPlanDraft({
      input,
      model: config.model,
      planRunId: `fallback-${randomUUID()}`,
    }),
    input,
    config.model
  );
  console.warn("[evaluation-plan] using deterministic catalog fallback", {
    issueCount: issues.length,
    issues: issueMessages(issues),
  });
  return {
    ok: true,
    draft: fallback,
    source: "deterministic_catalog_fallback",
    warnings: issueMessages(issues),
  };
}

async function attemptOpenAiPlan({
  input,
  config,
  bypassCache,
  source,
  cacheDependencies,
}: {
  input: EvaluationPlanInput;
  config: EvaluationPlanConfig;
  bypassCache: boolean;
  source: "openai_evaluation_plan" | "openai_evaluation_plan_retry";
  cacheDependencies?: Partial<EvaluationPlanCacheDependencies>;
}): Promise<
  | ReliableEvaluationPlanDraftResult
  | { ok: false; issue: AttemptIssue }
> {
  const result = await requestEvaluationPlanDraftWithCache({
    input,
    config,
    bypassCache,
    dependencies: cacheDependencies,
  });
  if (!result.ok) {
    return {
      ok: false,
      issue: {
        stage: classifyProviderError(result.errorMessage),
        message: safeIssueMessage(result.errorMessage),
      },
    };
  }

  const candidate = {
    ...applyCanonicalEvaluationPlanIdentity(result.plan, input, config.model),
    planRunId: `resp-${randomUUID()}`,
    model: config.model,
    promptVersion: config.promptVersion,
    generatedAt: new Date().toISOString(),
  };
  const validated = aiEvaluationPlanDraftSchema.safeParse(candidate);
  if (!validated.success) {
    const summary = validated.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    console.warn("[evaluation-plan] catalog validation failed", {
      cacheStatus: result.cacheStatus,
      summary,
    });
    return {
      ok: false,
      issue: {
        stage: "catalog",
        message: summary || "Evaluation plan failed catalog validation.",
      },
    };
  }

  return {
    ok: true,
    draft: validated.data,
    source,
    tokenUsage: result.tokenUsage,
    cacheStatus: result.cacheStatus,
    warnings: [],
  };
}

function classifyProviderError(message: string): AttemptIssue["stage"] {
  if (/abort|timeout|network|fetch/i.test(message)) return "network";
  if (/schema|json|output text|valid JSON/i.test(message)) return "schema";
  return "provider";
}

function safeIssueMessage(message: string) {
  return message.replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]");
}

function issueMessages(issues: AttemptIssue[]) {
  return issues.map((issue) => `${issue.stage}: ${issue.message}`);
}
