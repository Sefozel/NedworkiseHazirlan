import crypto from "node:crypto";

const SIGNATURE_HEADER = "X-Neda-Signature";
const TIMESTAMP_HEADER = "X-Neda-Timestamp";
const NONCE_HEADER = "X-Neda-Nonce";
const BRIDGE_TIMEOUT_MS = 8_000;

export const NEDWORK_HANDOFF_COOKIE = "nedwork_handoff";

function getConfig() {
  const baseUrl = (process.env.NEDWORK_INTERNAL_BASE_URL ?? "").replace(/\/$/, "");
  const secret = process.env.NEDWORK_BRIDGE_HMAC_SECRET ?? "";
  return { baseUrl, secret, enabled: Boolean(baseUrl && secret) };
}

function signBody(secret: string, body: string) {
  const timestamp = Date.now().toString();
  const nonce = crypto.randomBytes(16).toString("hex");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${nonce}.${body}`)
    .digest("hex");
  return { timestamp, nonce, signature: `sha256=${signature}` };
}

export type BridgeResult<T = unknown> = {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
};

async function postSigned<T>(
  path: string,
  payload: unknown
): Promise<BridgeResult<T>> {
  const { baseUrl, secret, enabled } = getConfig();
  if (!enabled) {
    console.warn("[nedwork-bridge] bridge disabled; skipping", path);
    return { ok: false, status: 0, error: "bridge disabled" };
  }

  const body = JSON.stringify(payload);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const signed = signBody(secret, body);
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // The current Fiber dev server closes keep-alive sockets after a
          // response. Undici can otherwise transparently retry the POST with
          // the same nonce, which the replay guard correctly rejects.
          Connection: "close",
          [SIGNATURE_HEADER]: signed.signature,
          [TIMESTAMP_HEADER]: signed.timestamp,
          [NONCE_HEADER]: signed.nonce,
        },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(BRIDGE_TIMEOUT_MS),
      });
      const responseBody = await response.text().catch(() => "");
      let data: T | undefined;
      if (responseBody) {
        try {
          data = JSON.parse(responseBody) as T;
        } catch {
          // Non-JSON error bodies are surfaced below without logging secrets.
        }
      }
      if (response.ok) {
        return { ok: true, status: response.status, data };
      }
      if (
        response.status === 401 &&
        responseBody.includes("nonce already used") &&
        attempt < 2
      ) {
        continue;
      }
      console.error("[nedwork-bridge] push failed", path, response.status);
      return {
        ok: false,
        status: response.status,
        data,
        error: responseBody || response.statusText,
      };
    } catch (error) {
      console.error("[nedwork-bridge] push error", path, error);
      return {
        ok: false,
        status: 0,
        error: error instanceof Error ? error.message : "unknown bridge error",
      };
    }
  }
  return { ok: false, status: 0, error: "bridge retry limit reached" };
}

export type NedworkListingPayload = {
  NedaJobAnalysisID: string;
  Title: string;
  CompanyName: string;
  RoleFamily: string;
  Seniority: string;
  Location: string;
  WorkModel: string;
  Summary: string;
  Skills: string[];
  ApplyPath: string;
  Status: "PUBLISHED" | "PAUSED" | "CLOSED";
  PublishedAt: number | null;
};

export function pushListing(payload: NedworkListingPayload) {
  return postSigned<{ ID: number; Status: string }>("/listings/upsert", payload);
}

export type NedworkApplicationStatusPayload = {
  NedworkUserID: number;
  NedaJobAnalysisID: string;
  NedaApplicationID: string;
  JobTitle: string;
  CompanyName: string;
  Status: string;
  StatusLabel: string;
  ResultURL?: string;
  EvaluationSegment?: string;
  EvaluationScore?: number;
  EvaluationSummary?: string;
};

export function pushApplicationStatus(
  payload: NedworkApplicationStatusPayload
) {
  return postSigned<{ ID: number; Status: string }>(
    "/applications/status",
    payload
  );
}

export type NedworkCandidateTransferPayload = {
  Name: string;
  Surname: string;
  Email: string;
  Phone?: string;
  Profession?: string;
  About?: string;
};

export async function transferCandidateToNedwork(
  payload: NedworkCandidateTransferPayload
): Promise<BridgeResult<{ UserID: number; Status: string }>> {
  return postSigned("/candidates/transfer", payload);
}

export type NedworkApplyTokenClaims = {
  uid: number;
  email: string;
  name: string;
  surname: string;
  phone?: string;
  jobAnalysisId: string;
  iat: number;
  exp: number;
};

export function mintApplyToken(
  claims: NedworkApplyTokenClaims
): string | null {
  const { secret } = getConfig();
  if (!secret) return null;
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString(
    "base64url"
  );
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyNedworkApplyToken(
  token: string
): NedworkApplyTokenClaims | null {
  const { secret } = getConfig();
  if (!secret || !token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, providedSignature] = parts;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest();

  let provided: Buffer;
  try {
    provided = Buffer.from(providedSignature, "base64url");
  } catch {
    return null;
  }
  if (
    expected.length !== provided.length ||
    !crypto.timingSafeEqual(expected, provided)
  ) {
    return null;
  }

  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as NedworkApplyTokenClaims;
    if (
      !Number.isSafeInteger(claims.uid) ||
      claims.uid <= 0 ||
      !claims.email ||
      !claims.jobAnalysisId ||
      !Number.isFinite(claims.exp) ||
      Date.now() > claims.exp
    ) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

export function splitCandidateName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { name: parts[0] || "Aday", surname: "-" };
  }
  return {
    name: parts.slice(0, -1).join(" "),
    surname: parts.at(-1) ?? "-",
  };
}

export function buildNedaCandidateResultUrl() {
  const baseUrl = (process.env.NEDA_PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
  return baseUrl ? `${baseUrl}/candidate` : "";
}
