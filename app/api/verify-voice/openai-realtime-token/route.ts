import { NextResponse } from "next/server";
import {
  buildClientSecretRequest,
  getOpenAIRealtimeModel,
  getOpenAIRealtimeVoice,
} from "@/lib/verify-voice/openai-realtime-config";
import { isVerifyVoiceRealtimeEnabled } from "@/lib/verify-voice/feature-flags";

export const runtime = "nodejs";

export async function POST(request: Request) {
  // Güvenlik: Bu endpoint OpenAI Realtime client secret üretir (maliyet
  // doğuran bir işlem). Realtime özelliği kapalıysa (varsayılan) endpoint'i
  // tamamen inert tut; aksi halde kimliği doğrulanmamış istekler OpenAI
  // kotasını tüketebilir. Özellik canlıya alındığında buraya ayrıca
  // oturum/aday doğrulaması ve rate limit eklenmelidir.
  if (!isVerifyVoiceRealtimeEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: { applicationId?: string; candidateId?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const { url, init } = buildClientSecretRequest({
      apiKey: process.env.OPENAI_API_KEY,
      applicationId: body.applicationId,
      candidateId: body.candidateId,
    });

    const response = await fetch(url, init);
    if (!response.ok) {
      return NextResponse.json(
        { error: "OpenAI Realtime client secret could not be created." },
        { status: 502 }
      );
    }

    const data = await response.json();
    return NextResponse.json({
      clientSecret: data.value,
      expiresAt: data.expires_at,
      model: getOpenAIRealtimeModel(),
      voice: getOpenAIRealtimeVoice(),
    });
  } catch (error) {
    const message =
      error instanceof Error && error.message === "OPENAI_API_KEY is not configured"
        ? "OpenAI Realtime is not configured on the server."
        : "OpenAI Realtime client secret could not be created.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
