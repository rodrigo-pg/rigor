import { createRemoteJWKSet, jwtVerify } from "jose";
import type { ErrorCode } from "./error-copy";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}
export type Auth = { userId: string; isAnonymous: boolean; issuedAt: number };
export type Verify = (authorization: string | null) => Promise<Auth>;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
export function verifier(
  url: string,
  jwksUrl?: string,
  secret?: string,
): Verify {
  const issuer = `${url.replace(/\/$/, "")}/auth/v1`;
  const jwks = createRemoteJWKSet(
    new URL(jwksUrl ?? `${issuer}/.well-known/jwks.json`),
  );
  const legacy = secret ? new TextEncoder().encode(secret) : undefined;
  return async (authorization) => {
    try {
      const match = authorization?.match(/^Bearer ([\w.-]{1,12000})$/i);
      if (!match?.[1]) throw new Error();
      const options = {
        issuer,
        audience: "authenticated",
        requiredClaims: ["exp", "iat", "sub"],
      };
      const { payload } = await jwtVerify(
        match[1],
        (header, token) => {
          if (header.alg === "HS256" && legacy) return legacy;
          return jwks(header, token);
        },
        {
          ...options,
          algorithms: ["ES256", "RS256", ...(legacy ? ["HS256"] : [])],
        },
      );
      if (
        typeof payload.sub !== "string" ||
        !uuid.test(payload.sub) ||
        typeof payload.iat !== "number"
      )
        throw new Error();
      return {
        userId: payload.sub,
        isAnonymous: payload.is_anonymous === true,
        issuedAt: payload.iat,
      };
    } catch {
      throw new AppError(401, "AUTH_INVALID", "Sessão inválida ou expirada.");
    }
  };
}
export function requireRegistered(auth: Auth) {
  if (auth.isAnonymous)
    throw new AppError(
      403,
      "AUTH_REGISTERED_REQUIRED",
      "Crie sua conta para continuar.",
    );
}
