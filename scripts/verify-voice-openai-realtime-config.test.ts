import assert from "node:assert/strict";
import {
  DEFAULT_OPENAI_REALTIME_MODEL,
  DEFAULT_OPENAI_REALTIME_VOICE,
  NEDA_VERIFY_VOICE_REALTIME_INSTRUCTIONS,
  buildClientSecretRequest,
  buildOpenAIRealtimeSessionConfig,
  createSafetyIdentifier,
} from "../lib/verify-voice/openai-realtime-config";
import {
  isVerifyVoiceMockEnabled,
  isVerifyVoiceRealtimeEnabled,
} from "../lib/verify-voice/feature-flags";
import {
  DEFAULT_VERIFY_VOICE_REALTIME_MAX_QUESTIONS,
  DEFAULT_VERIFY_VOICE_REALTIME_MAX_SECONDS,
  getVerifyVoiceRealtimeDevLimits,
} from "../lib/verify-voice/realtime-dev-limits";
import { buildOpenAIRealtimeResponseCreateEvent } from "../lib/verify-voice/openai-realtime-client";

function assertDefaults() {
  const config = buildOpenAIRealtimeSessionConfig({});
  assert.equal(config.session.model, DEFAULT_OPENAI_REALTIME_MODEL);
  assert.equal(config.session.audio.output.voice, DEFAULT_OPENAI_REALTIME_VOICE);
  assert.equal(config.session.type, "realtime");
  assert.match(config.session.instructions, /Türkçe konuş/);
  assert.match(config.session.instructions, /Tek seferde tek soru sor/);
  assert.match(config.session.instructions, /puan söyleme/);
  assert.match(config.session.instructions, /Kamera, ekran kaydı, duygu analizi/);
}

function assertEnvOverrides() {
  const config = buildOpenAIRealtimeSessionConfig({
    OPENAI_REALTIME_MODEL: "custom-realtime-model",
    OPENAI_REALTIME_VOICE: "custom-voice",
  });
  assert.equal(config.session.model, DEFAULT_OPENAI_REALTIME_MODEL);
  assert.equal(config.session.audio.output.voice, "custom-voice");
}

function assertSafeMissingKeyPath() {
  assert.throws(
    () => buildClientSecretRequest({ apiKey: undefined }),
    /OPENAI_API_KEY is not configured/
  );
}

function assertSafetyIdentifierIsStableAndPrivate() {
  const a = createSafetyIdentifier({
    applicationId: "application-123",
    candidateId: "candidate@example.com",
  });
  const b = createSafetyIdentifier({
    applicationId: "application-123",
    candidateId: "candidate@example.com",
  });
  assert.equal(a, b);
  assert.match(a, /^neda-vv-[a-f0-9]{32}$/);
  assert.doesNotMatch(a, /candidate@example.com|application-123/);
}

function assertFeatureFlags() {
  assert.equal(isVerifyVoiceRealtimeEnabled({}), false);
  assert.equal(
    isVerifyVoiceRealtimeEnabled({
      NEXT_PUBLIC_ENABLE_VERIFY_VOICE_REALTIME: "true",
    }),
    true
  );
  assert.equal(isVerifyVoiceMockEnabled({ ENABLE_VERIFY_VOICE_MOCK: "true" }), true);
  assert.equal(isVerifyVoiceMockEnabled({}), false);
}

function assertRealtimeDevLimits() {
  assert.deepEqual(getVerifyVoiceRealtimeDevLimits({}), {
    maxQuestions: DEFAULT_VERIFY_VOICE_REALTIME_MAX_QUESTIONS,
    maxSeconds: DEFAULT_VERIFY_VOICE_REALTIME_MAX_SECONDS,
  });
  assert.deepEqual(
    getVerifyVoiceRealtimeDevLimits({
      NEXT_PUBLIC_VERIFY_VOICE_REALTIME_MAX_QUESTIONS: "2",
      NEXT_PUBLIC_VERIFY_VOICE_REALTIME_MAX_SECONDS: "90",
    }),
    {
      maxQuestions: 2,
      maxSeconds: 90,
    }
  );
  assert.deepEqual(
    getVerifyVoiceRealtimeDevLimits({
      NEXT_PUBLIC_VERIFY_VOICE_REALTIME_MAX_QUESTIONS: "0",
      NEXT_PUBLIC_VERIFY_VOICE_REALTIME_MAX_SECONDS: "nope",
    }),
    {
      maxQuestions: DEFAULT_VERIFY_VOICE_REALTIME_MAX_QUESTIONS,
      maxSeconds: DEFAULT_VERIFY_VOICE_REALTIME_MAX_SECONDS,
    }
  );
}

function assertRequestDoesNotExposeKeyInBody() {
  const request = buildClientSecretRequest({
    apiKey: "sk-test-secret",
    applicationId: "app",
    candidateId: "candidate",
  });
  assert.equal(request.url, "https://api.openai.com/v1/realtime/client_secrets");
  assert.match(request.init.headers.Authorization, /^Bearer sk-test-secret$/);
  assert.doesNotMatch(request.init.body, /sk-test-secret/);
  const body = JSON.parse(request.init.body);
  assert.equal(body.session.model, "gpt-realtime-2.1-mini");
}

function assertResponseCreateKeepsSessionModel() {
  const event = buildOpenAIRealtimeResponseCreateEvent();
  assert.equal(event.type, "response.create");
  assert.equal("model" in event.response, false);
}

assertDefaults();
assertEnvOverrides();
assertSafeMissingKeyPath();
assertSafetyIdentifierIsStableAndPrivate();
assertFeatureFlags();
assertRealtimeDevLimits();
assertRequestDoesNotExposeKeyInBody();
assertResponseCreateKeepsSessionModel();
assert.match(NEDA_VERIFY_VOICE_REALTIME_INSTRUCTIONS, /AI kullanımı tespiti/);

console.log("verify-voice-openai-realtime-config.test.ts passed");
