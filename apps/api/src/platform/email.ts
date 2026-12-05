import { reportEvent } from "./observability";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  /** Same key ⇒ the provider sends at most once (safe job retries). */
  idempotencyKey: string;
};
export type Mailer = { send: (message: EmailMessage) => Promise<void> };

/** Transactional email via Resend's HTTP API (see docs/adr/0006). */
export function resendMailer(
  apiKey: string,
  from: string,
  send: typeof fetch = fetch,
): Mailer {
  return {
    async send(message) {
      const response = await send("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
          "idempotency-key": message.idempotencyKey,
        },
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        // Never log the address or body: only status for diagnosis.
        reportEvent("email_failed", { status: response.status });
        throw new Error(`Email provider responded ${response.status}`);
      }
    },
  };
}
