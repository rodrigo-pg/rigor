import type { Session } from "@rigor/shared-types";

export const sessionLifetimeMs = 6 * 60 * 60 * 1000;
export const sessionDeadline = (session: Pick<Session, "startedAt">) =>
  Date.parse(session.startedAt) + sessionLifetimeMs;
export function expireSession(session: Session, now: number): Session {
  const deadline = sessionDeadline(session);
  if (
    session.completedAt ||
    session.abandonedAt ||
    !Number.isFinite(deadline) ||
    now < deadline
  )
    return session;
  return {
    ...session,
    abandonedAt: new Date(deadline).toISOString(),
    abandonedReason: "timeout",
  };
}
