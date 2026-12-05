import { expect, test } from "bun:test";
import { resendMailer } from "./email";

const message = {
  to: "pessoa@example.com",
  subject: "Assunto",
  text: "Corpo",
  idempotencyKey: "export:1",
};

test("resend mailer posts with idempotency key and bearer auth", async () => {
  const seen: Request[] = [];
  const mailer = resendMailer("re_key", "Rigor <a@b.c>", (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    seen.push(
      new Request(input instanceof Request ? input.url : String(input), init),
    );
    return new Response("{}", { status: 200 });
  }) as typeof fetch);
  await mailer.send(message);
  const request = seen[0];
  expect(request?.url).toBe("https://api.resend.com/emails");
  expect(request?.headers.get("authorization")).toBe("Bearer re_key");
  expect(request?.headers.get("idempotency-key")).toBe("export:1");
  expect(await request?.json()).toEqual({
    from: "Rigor <a@b.c>",
    to: ["pessoa@example.com"],
    subject: "Assunto",
    text: "Corpo",
  });
});

test("provider errors throw so the job retries", async () => {
  const mailer = resendMailer(
    "re_key",
    "Rigor <a@b.c>",
    (async () =>
      new Response("no", { status: 500 })) as unknown as typeof fetch,
  );
  await expect(mailer.send(message)).rejects.toThrow("500");
});
