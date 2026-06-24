type EnvLike = Partial<NodeJS.ProcessEnv>;

export type VerifyVoiceRealtimeDevLimits = {
  maxQuestions: number;
  maxSeconds: number;
};

export const DEFAULT_VERIFY_VOICE_REALTIME_MAX_QUESTIONS = 1;
export const DEFAULT_VERIFY_VOICE_REALTIME_MAX_SECONDS = 45;

export function getVerifyVoiceRealtimeDevLimits(
  env: EnvLike = process.env
): VerifyVoiceRealtimeDevLimits {
  return {
    maxQuestions: positiveInt(
      env.NEXT_PUBLIC_VERIFY_VOICE_REALTIME_MAX_QUESTIONS,
      DEFAULT_VERIFY_VOICE_REALTIME_MAX_QUESTIONS
    ),
    maxSeconds: positiveInt(
      env.NEXT_PUBLIC_VERIFY_VOICE_REALTIME_MAX_SECONDS,
      DEFAULT_VERIFY_VOICE_REALTIME_MAX_SECONDS
    ),
  };
}

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return parsed;
}
