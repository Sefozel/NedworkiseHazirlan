type EnvLike = Partial<NodeJS.ProcessEnv>;

export function isVerifyVoiceMockEnabled(env: EnvLike = process.env) {
  return (
    env.ENABLE_VERIFY_VOICE_MOCK === "true" ||
    env.NEXT_PUBLIC_ENABLE_VERIFY_VOICE_MOCK === "true"
  );
}

export function isVerifyVoiceRealtimeEnabled(
  env: EnvLike = process.env
) {
  return (
    env.ENABLE_VERIFY_VOICE_REALTIME === "true" ||
    env.NEXT_PUBLIC_ENABLE_VERIFY_VOICE_REALTIME === "true"
  );
}
