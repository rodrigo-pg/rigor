import { monthFormat } from "@rigor/domain/recap";
import { z } from "zod";
import { recordChallengeWin } from "./modules/gamification";
import { queueNotification } from "./modules/identity";
import {
  recordCompletedWorkout,
  refreshWeightReviewDrafts,
} from "./modules/nutrition";
import { postSessionRecords, recordChallengeSession } from "./modules/social";
import { sessionLoadRecords } from "./modules/training";

/** Domain event subscribers. Each handler runs inside the dispatch transaction with a per-handler receipt. */
export function eventHandlers() {
  const weightChange = {
    name: "refresh_nutrition_review_drafts",
    run: async (
      tx: Parameters<typeof queueNotification>[0],
      event: { userId: string; payload: unknown },
    ) => {
      const result = z.object({ day: z.iso.date() }).safeParse(event.payload);
      if (result.success)
        await refreshWeightReviewDrafts(tx, event.userId, result.data.day);
    },
  };
  return new Map([
    [
      "social.challenge_won",
      [
        {
          name: "award_challenge_xp",
          run: async (
            tx: Parameters<typeof queueNotification>[0],
            event: { userId: string; payload: unknown },
          ) => {
            const result = z
              .object({ groupId: z.uuid() })
              .safeParse(event.payload);
            if (result.success)
              await recordChallengeWin(tx, event.userId, result.data.groupId);
          },
        },
      ],
    ],
    ["progress.body_weight_recorded", [weightChange]],
    ["progress.body_weight_removed", [weightChange]],
    [
      "training.session_completed",
      [
        {
          name: "record_challenge_session",
          run: async (
            tx: Parameters<typeof queueNotification>[0],
            event: { userId: string; occurredAt: Date; payload: unknown },
          ) => {
            const result = z
              .object({
                sessionId: z.uuid(),
                volumeKg: z.number().min(0).max(1_000_000).catch(0),
                prs: z.number().int().min(0).max(100).catch(0),
              })
              .safeParse(event.payload);
            if (result.success)
              await recordChallengeSession(
                tx,
                event.userId,
                result.data.sessionId,
                event.occurredAt,
                result.data,
              );
          },
        },
        {
          name: "record_nutrition_workout",
          run: async (
            tx: Parameters<typeof queueNotification>[0],
            event: { userId: string; payload: unknown; occurredAt: Date },
          ) => {
            const result = z
              .object({ sessionId: z.uuid() })
              .safeParse(event.payload);
            if (result.success)
              await recordCompletedWorkout(
                tx,
                event.userId,
                result.data.sessionId,
                event.occurredAt,
              );
          },
        },
        {
          name: "social_auto_post_records",
          run: async (
            tx: Parameters<typeof queueNotification>[0],
            event: { userId: string; payload: unknown },
          ) => {
            const sessionId = (event.payload as { sessionId?: unknown })
              .sessionId;
            if (typeof sessionId !== "string") return;
            await postSessionRecords(
              tx,
              event.userId,
              sessionId,
              await sessionLoadRecords(tx, event.userId, sessionId),
            );
          },
        },
      ],
    ],
    [
      "progress.recap_ready",
      [
        {
          name: "notify_recap_ready",
          run: async (
            tx: Parameters<typeof queueNotification>[0],
            event: { userId: string; payload: unknown },
          ) => {
            const result = z
              .object({
                month: z.string().regex(monthFormat),
                workouts: z.number().int().positive(),
              })
              .safeParse(event.payload);
            if (!result.success) return;
            const { month, workouts } = result.data;
            await queueNotification(tx, event.userId, `recap:${month}`, {
              kind: "recap_ready",
              params: { workouts },
              route: `/retrospectiva/${month}`,
            });
          },
        },
      ],
    ],
    [
      "billing.entitlement_changed",
      [
        {
          name: "notify_premium_started",
          run: async (
            tx: Parameters<typeof queueNotification>[0],
            event: { id: string; userId: string; payload: unknown },
          ) => {
            const payload = event.payload as {
              previous?: unknown;
              current?: unknown;
            };
            if (!payload.previous && payload.current)
              await queueNotification(tx, event.userId, `premium:${event.id}`, {
                kind: "premium_welcome",
                route: "/hoje",
              });
          },
        },
      ],
    ],
  ]);
}
