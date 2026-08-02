"use client";

import type { VerifyVoiceQuestion } from "@/lib/verify-voice/types";

const OPENAI_REALTIME_WEBRTC_CALL_URL = "https://api.openai.com/v1/realtime/calls";

export type RealtimeConnectionStatus =
  | "idle"
  | "requesting_mic"
  | "creating_session"
  | "connecting"
  | "connected"
  | "completed"
  | "failed";

export type RealtimeEventLogItem = {
  direction: "client" | "server" | "system";
  type: string;
  timestamp: string;
  summary?: string;
};

export type OpenAIRealtimeVerifyVoiceClient = {
  connect(input: {
    applicationId: string;
    candidateId?: string;
    initialQuestion: VerifyVoiceQuestion;
  }): Promise<void>;
  repeatQuestion(question: VerifyVoiceQuestion): void;
  clarifyQuestion(question: VerifyVoiceQuestion): void;
  askQuestion(question: VerifyVoiceQuestion): void;
  skipToQuestion(question: VerifyVoiceQuestion): void;
  disconnect(): void;
};

export function buildOpenAIRealtimeResponseCreateEvent() {
  return {
    type: "response.create",
    response: {
      modalities: ["audio", "text"],
    },
  } as const;
}

export function createOpenAIRealtimeVerifyVoiceClient(input: {
  audioElement: HTMLAudioElement;
  onStatusChange?: (status: RealtimeConnectionStatus) => void;
  onEvent?: (event: RealtimeEventLogItem) => void;
  tokenEndpoint?: string;
}): OpenAIRealtimeVerifyVoiceClient {
  let peerConnection: RTCPeerConnection | null = null;
  let dataChannel: RTCDataChannel | null = null;
  let localStream: MediaStream | null = null;
  const tokenEndpoint =
    input.tokenEndpoint ?? "/api/verify-voice/openai-realtime-token";

  const setStatus = (status: RealtimeConnectionStatus) =>
    input.onStatusChange?.(status);
  const log = (
    direction: RealtimeEventLogItem["direction"],
    type: string,
    summary?: string
  ) =>
    input.onEvent?.({
      direction,
      type,
      summary,
      timestamp: new Date().toISOString(),
    });

  const sendEvent = (event: Record<string, unknown>) => {
    if (!dataChannel || dataChannel.readyState !== "open") {
      log("system", "data_channel_not_open");
      return;
    }
    dataChannel.send(JSON.stringify(event));
    log("client", String(event.type ?? "client_event"));
  };

  const askModelToAsk = (text: string) => {
    sendEvent({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [
          {
            type: "input_text",
            text,
          },
        ],
      },
    });
    sendEvent(buildOpenAIRealtimeResponseCreateEvent());
  };

  return {
    async connect({ applicationId, candidateId, initialQuestion }) {
      try {
        setStatus("requesting_mic");
        localStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });

        setStatus("creating_session");
        const tokenResponse = await fetch(tokenEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ applicationId, candidateId }),
        });
        if (!tokenResponse.ok) {
          throw new Error("Realtime session could not be created.");
        }
        const tokenData = (await tokenResponse.json()) as {
          clientSecret?: string;
        };
        if (!tokenData.clientSecret) {
          throw new Error("Realtime client secret missing.");
        }

        setStatus("connecting");
        peerConnection = new RTCPeerConnection();
        input.audioElement.autoplay = true;
        peerConnection.ontrack = (event) => {
          input.audioElement.srcObject = event.streams[0];
          log("system", "remote_audio_track");
        };
        for (const track of localStream.getAudioTracks()) {
          peerConnection.addTrack(track, localStream);
        }

        dataChannel = peerConnection.createDataChannel("oai-events");
        dataChannel.addEventListener("open", () => {
          setStatus("connected");
          log("system", "data_channel_open");
          askModelToAsk(
            `Adaya şu ilk Verify Voice sorusunu Türkçe, kısa ve yargılamadan sor: ${initialQuestion.prompt}`
          );
        });
        dataChannel.addEventListener("message", (event) => {
          try {
            const parsed = JSON.parse(event.data);
            log("server", String(parsed.type ?? "server_event"));
          } catch {
            log("server", "unparsed_event");
          }
        });

        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);
        const sdpResponse = await fetch(OPENAI_REALTIME_WEBRTC_CALL_URL, {
          method: "POST",
          body: offer.sdp,
          headers: {
            Authorization: `Bearer ${tokenData.clientSecret}`,
            "Content-Type": "application/sdp",
          },
        });
        if (!sdpResponse.ok) {
          throw new Error("Realtime WebRTC call could not be created.");
        }
        const answer = {
          type: "answer" as RTCSdpType,
          sdp: await sdpResponse.text(),
        };
        await peerConnection.setRemoteDescription(answer);
      } catch (error) {
        setStatus("failed");
        log(
          "system",
          "connection_failed",
          error instanceof Error ? error.message : "Unknown error"
        );
        localStream?.getTracks().forEach((track) => track.stop());
        throw error;
      }
    },

    repeatQuestion(question) {
      askModelToAsk(
        `Aynı soruyu kısa şekilde tekrar et. Soru: ${question.prompt}`
      );
    },

    clarifyQuestion(question) {
      askModelToAsk(
        `Soruyu daha somut ve daha basit ifade et. Soru: ${question.prompt}`
      );
    },

    askQuestion(question) {
      askModelToAsk(
        `Sonraki Verify Voice sorusunu Türkçe ve tek soru olarak sor: ${question.prompt}`
      );
    },

    skipToQuestion(question) {
      askModelToAsk(
        `Bu soruyu geçiyoruz, sonraki soruyu sor. Sonraki soru: ${question.prompt}`
      );
    },

    disconnect() {
      dataChannel?.close();
      peerConnection?.close();
      localStream?.getTracks().forEach((track) => track.stop());
      dataChannel = null;
      peerConnection = null;
      localStream = null;
      setStatus("completed");
      log("system", "session_completed");
    },
  };
}
