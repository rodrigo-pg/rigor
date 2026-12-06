import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";
import type { Db } from "../../platform/db";
import { AppError } from "../../platform/http";
import { reportEvent } from "../../platform/observability";
import { appleCredentials } from "./schema";

export type AppleClient = {
  exchange: (
    code: string,
  ) => Promise<{ subject: string; refreshToken: string }>;
  revoke: (token: string) => Promise<void>;
  key: Buffer;
};
const unavailable = () =>
  new AppError(
    503,
    "AUTH_APPLE_UNAVAILABLE",
    "A Apple não confirmou a credencial. Tente novamente.",
  );
export function appleClient(config: {
  clientId: string;
  teamId: string;
  keyId: string;
  privateKey: string;
  encryptionKey: string;
}): AppleClient {
  const key = Buffer.from(config.encryptionKey, "base64");
  if (key.length !== 32)
    throw new Error("APPLE_CREDENTIAL_KEY deve ter 32 bytes em base64.");
  const jwks = createRemoteJWKSet(
    new URL("https://appleid.apple.com/auth/keys"),
  );
  const form = async (
    path: "token" | "revoke",
    body: Record<string, string>,
  ) => {
    // Reasons are logged without codes, tokens or personal data, so a
    // misconfigured key (invalid_client) is distinguishable from user errors.
    const fail = (reason: string, status?: number) => {
      reportEvent("apple_auth_failed", { path, reason, status });
      return unavailable();
    };
    let privateKey: CryptoKey;
    try {
      privateKey = await importPKCS8(
        config.privateKey.replace(/\\n/g, "\n"),
        "ES256",
      );
    } catch {
      throw fail("private_key_invalid");
    }
    try {
      const secret = await new SignJWT({})
        .setProtectedHeader({ alg: "ES256", kid: config.keyId })
        .setIssuedAt()
        .setExpirationTime("5m")
        .setIssuer(config.teamId)
        .setAudience("https://appleid.apple.com")
        .setSubject(config.clientId)
        .sign(privateKey);
      const response = await fetch(`https://appleid.apple.com/auth/${path}`, {
        method: "POST",
        body: new URLSearchParams({
          ...body,
          client_id: config.clientId,
          client_secret: secret,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        const detail: unknown = await response.json().catch(() => null);
        const reason =
          detail && typeof detail === "object" && "error" in detail
            ? String(detail.error).slice(0, 40)
            : "http_error";
        throw fail(reason, response.status);
      }
      return response;
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw fail("network");
    }
  };
  return {
    key,
    async exchange(code) {
      const payload: unknown = await (
        await form("token", { code, grant_type: "authorization_code" })
      ).json();
      if (
        !payload ||
        typeof payload !== "object" ||
        !("id_token" in payload) ||
        typeof payload.id_token !== "string" ||
        !("refresh_token" in payload) ||
        typeof payload.refresh_token !== "string"
      ) {
        reportEvent("apple_auth_failed", {
          path: "token",
          reason: "response_invalid",
        });
        throw unavailable();
      }
      const result = await jwtVerify(payload.id_token, jwks, {
        issuer: "https://appleid.apple.com",
        audience: config.clientId,
        algorithms: ["RS256"],
      }).catch(() => {
        reportEvent("apple_auth_failed", {
          path: "token",
          reason: "id_token_invalid",
        });
        throw unavailable();
      });
      if (!result.payload.sub) throw unavailable();
      return {
        subject: result.payload.sub,
        refreshToken: payload.refresh_token,
      };
    },
    async revoke(token) {
      await form("revoke", { token, token_type_hint: "refresh_token" });
    },
  };
}
export async function storeApple(
  db: Db,
  id: string,
  subject: string,
  authorizationCode: string,
  fullName: string | undefined,
  client?: AppleClient,
) {
  if (!client) throw unavailable();
  const credential = await client.exchange(authorizationCode);
  if (credential.subject !== subject)
    throw new AppError(
      403,
      "AUTH_APPLE_IDENTITY_MISMATCH",
      "A credencial não pertence a esta conta.",
    );
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", client.key, iv);
  cipher.setAAD(Buffer.from(id));
  const encrypted = Buffer.concat([
    cipher.update(credential.refreshToken, "utf8"),
    cipher.final(),
  ]);
  const encryptedToken = Buffer.concat([
    iv,
    cipher.getAuthTag(),
    encrypted,
  ]).toString("base64");
  await db
    .insert(appleCredentials)
    .values({ userId: id, encryptedToken, fullName })
    .onConflictDoUpdate({
      target: appleCredentials.userId,
      set: { encryptedToken, ...(fullName ? { fullName } : {}) },
    });
  return { ok: true as const };
}
export async function revokeApple(db: Db, id: string, client?: AppleClient) {
  const [entry] = await db
    .select()
    .from(appleCredentials)
    .where(eq(appleCredentials.userId, id));
  if (!entry) return;
  if (!client) throw unavailable();
  const bytes = Buffer.from(entry.encryptedToken, "base64");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    client.key,
    bytes.subarray(0, 12),
  );
  cipher.setAAD(Buffer.from(id));
  cipher.setAuthTag(bytes.subarray(12, 28));
  const token = Buffer.concat([
    cipher.update(bytes.subarray(28)),
    cipher.final(),
  ]).toString("utf8");
  await client.revoke(token);
}
