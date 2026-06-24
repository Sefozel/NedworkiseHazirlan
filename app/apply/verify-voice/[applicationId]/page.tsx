import { VerifyVoicePrototype } from "@/components/candidate/verify-voice-prototype";
import {
  runVerifyVoiceMockSession,
  VERIFY_VOICE_MOCK_ENABLED,
} from "@/lib/verify-voice/orchestrator";
import { isVerifyVoiceRealtimeEnabled } from "@/lib/verify-voice/feature-flags";

export const dynamic = "force-dynamic";

export default async function VerifyVoiceMockPage({
  params,
}: {
  params: { applicationId: string };
}) {
  const realtimeEnabled = isVerifyVoiceRealtimeEnabled();

  if (!VERIFY_VOICE_MOCK_ENABLED && !realtimeEnabled) {
    return (
      <div className="mx-auto max-w-2xl rounded-lg border border-border bg-card p-8 text-center">
        <h1 className="text-xl font-semibold text-foreground">
          Verify Voice PoC akışı kapalı.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Bu prototype mock veya realtime feature flag’i açıldığında
          erişilebilir.
        </p>
      </div>
    );
  }

  const session = await runVerifyVoiceMockSession({
    context: {
      candidateId: "mock-candidate",
      applicationId: params.applicationId,
      roleFamily: "Fullstack",
      sector: "SaaS",
      seniority: "Senior",
      templateId: "senior-fullstack-review-state-consistency-v1",
      scenarioTitle: "Feature flag, billing plan ve API permission çözümünü review etme",
      writtenEvaluationSnapshot: {
        overallFit: 91,
        segment: "A",
        evidenceConfidence: "MEDIUM",
        summary: "Aday yazılı senaryoda güçlü teknik kanıt üretti.",
      },
    },
    triggerReason: "verification_required",
    mockCandidateProfile: "mixed",
  });

  return (
    <VerifyVoicePrototype
      session={session}
      mockEnabled={VERIFY_VOICE_MOCK_ENABLED}
      realtimeEnabled={realtimeEnabled}
      defaultProvider={process.env.NEXT_PUBLIC_VERIFY_VOICE_PROVIDER}
    />
  );
}
