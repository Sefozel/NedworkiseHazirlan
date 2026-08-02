import { createHash } from "node:crypto";
import { getNedaOpenAiLanePolicy } from "@/lib/openai-model-policy";

export const OPENAI_REALTIME_CLIENT_SECRET_URL =
  "https://api.openai.com/v1/realtime/client_secrets";

export const OPENAI_REALTIME_WEBRTC_CALL_URL =
  "https://api.openai.com/v1/realtime/calls";

export const DEFAULT_OPENAI_REALTIME_MODEL =
  getNedaOpenAiLanePolicy("REALTIME_VOICE").model;
export const DEFAULT_OPENAI_REALTIME_VOICE = "marin";

export const NEDA_VERIFY_VOICE_REALTIME_INSTRUCTIONS = [
  "Sen NEDA Verify Voice görüşmesini yöneten kısa ve profesyonel bir teknik doğrulama interviewerısın.",
  "Türkçe konuş.",
  "Tek seferde tek soru sor.",
  "Adayı yargılama, puan söyleme, “yanlış” deme.",
  "Adayın yazılı cevabındaki teknik kararı kendi cümleleriyle açıklamasını iste.",
  "Aday bocalarsa soruyu bir kez daha somut ve basit ifade et.",
  "Hâlâ cevap alamazsan konuyu görüşmede doğrulanacak alan olarak not edip sonraki soruya geç.",
  "Kamera, ekran kaydı, duygu analizi veya AI kullanımı tespiti hakkında konuşma.",
  "Görüşme kısa tutulur.",
].join(" ");

type EnvLike = Partial<NodeJS.ProcessEnv>;

export type OpenAIRealtimeSessionConfig = {
  session: {
    type: "realtime";
    model: string;
    instructions: string;
    audio: {
      output: {
        voice: string;
      };
    };
  };
  expires_after: {
    anchor: "created_at";
    seconds: number;
  };
};

export function getOpenAIRealtimeModel(_env: EnvLike = process.env) {
  return DEFAULT_OPENAI_REALTIME_MODEL;
}

export function getOpenAIRealtimeVoice(env: EnvLike = process.env) {
  return env.OPENAI_REALTIME_VOICE || DEFAULT_OPENAI_REALTIME_VOICE;
}

export function buildOpenAIRealtimeSessionConfig(
  env: EnvLike = process.env
): OpenAIRealtimeSessionConfig {
  return {
    expires_after: {
      anchor: "created_at",
      seconds: 600,
    },
    session: {
      type: "realtime",
      model: getOpenAIRealtimeModel(env),
      instructions: NEDA_VERIFY_VOICE_REALTIME_INSTRUCTIONS,
      audio: {
        output: {
          voice: getOpenAIRealtimeVoice(env),
        },
      },
    },
  };
}

export function createSafetyIdentifier(input: {
  applicationId?: string;
  candidateId?: string;
}) {
  const stableInput = `${input.applicationId ?? "unknown-application"}:${
    input.candidateId ?? "unknown-candidate"
  }`;
  return `neda-vv-${createHash("sha256")
    .update(stableInput)
    .digest("hex")
    .slice(0, 32)}`;
}

export function buildClientSecretRequest(input: {
  apiKey?: string;
  applicationId?: string;
  candidateId?: string;
  env?: EnvLike;
}) {
  if (!input.apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  return {
    url: OPENAI_REALTIME_CLIENT_SECRET_URL,
    init: {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json",
        "OpenAI-Safety-Identifier": createSafetyIdentifier({
          applicationId: input.applicationId,
          candidateId: input.candidateId,
        }),
      },
      body: JSON.stringify(buildOpenAIRealtimeSessionConfig(input.env)),
    },
  } as const;
}
