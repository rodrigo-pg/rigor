import { z } from "zod";
import type { Tx } from "../../platform/db";
import type { PushSender } from "../../platform/push";
import { type PushKind, pushKinds, pushText } from "../../platform/push-copy";
import { enqueue } from "../../platform/work";
import { deviceTokens, forgetDevices } from "./devices";
import { notificationReceipts } from "./schema";

const jobType = "push.send";
const route = z.string().max(120).optional();
const payload = z.union([
  z.object({
    userId: z.uuid(),
    kind: z.enum(pushKinds),
    params: z.record(z.string(), z.number()).default({}),
    route,
  }),
  // Jobs queued before per-device language: already rendered in pt-BR.
  z.object({
    userId: z.uuid(),
    title: z.string().max(80),
    body: z.string().max(240),
    route,
  }),
]);
/** Queues a push at most once per (user, key). Text must not contain health details. */
export async function queueNotification(
  tx: Tx,
  userId: string,
  key: string,
  message: { kind: PushKind; params?: Record<string, number>; route?: string },
) {
  const [created] = await tx
    .insert(notificationReceipts)
    .values({ userId, key })
    .onConflictDoNothing()
    .returning({ key: notificationReceipts.key });
  if (created)
    await enqueue(tx, { type: jobType, payload: { userId, ...message } });
  return Boolean(created);
}
export function notificationJobs(sender?: PushSender) {
  return new Map([
    [
      jobType,
      async (tx: Tx, job: { payload: unknown }) => {
        const message = payload.parse(job.payload);
        const tokens = await deviceTokens(tx, message.userId);
        if (!tokens.length || !sender) return;
        const result = await sender(
          tokens.map(({ token, locale }) => ({
            to: token,
            ...("kind" in message
              ? pushText(locale, message.kind, message.params)
              : { title: message.title, body: message.body }),
            ...(message.route ? { data: { route: message.route } } : {}),
          })),
        );
        await forgetDevices(
          tx,
          tokens
            .filter((item) => result.invalid.includes(item.token))
            .map((item) => item.id),
        );
      },
    ],
  ]);
}
