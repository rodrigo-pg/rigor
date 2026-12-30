import NetInfo from "@react-native-community/netinfo";
import { expireSession } from "@rigor/domain/session-lifetime";
import type { OnboardingInput, TrainingDay } from "@rigor/shared-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { track } from "../../../lib/analytics";
import { backendEnabled } from "../../../lib/supabase";
import { localGyms } from "../../profile/gyms";
import { adjusted, id, type Place, workouts } from "../store";

export function useStartWorkout() {
  return useMutation({
    mutationFn: async ({
      day,
      profile,
      duration,
      place,
      dayIndex,
    }: {
      day: TrainingDay;
      profile: OnboardingInput;
      duration?: number;
      /** "Treinar em outro lugar": `day` is already adapted to it. */
      place?: Place;
      /** Plan day shown on Home; the API starts this same day. */
      dayIndex?: number;
    }) => {
      const existing = workouts.getState().active;
      if (
        existing &&
        ((!existing.session.completedAt && !existing.session.abandonedAt) ||
          existing.queue.length)
      )
        throw new Error("Conclua ou sincronize o treino anterior.");
      const sessionId = id();
      const session = backendEnabled
        ? await (await import("./remote")).startTraining(
            sessionId,
            duration,
            place,
            dayIndex,
          )
        : {
            id: sessionId,
            startedAt: new Date().toISOString(),
            ...(place?.kind === "gym" || !place
              ? {
                  gymId:
                    place?.gymId ??
                    localGyms.getState().items.find((gym) => gym.active)?.id ??
                    "initial",
                }
              : {}),
            ...(place
              ? {
                  place: {
                    kind: place.kind,
                    ...(place.name ? { name: place.name } : {}),
                    equipment: place.equipment,
                  },
                }
              : {}),
            day: adjusted(day, duration, place ? place.plates : profile.plates),
            entries: [],
            efforts: {},
            pain: [],
          };
      track("workout_started", { connected: backendEnabled });
      workouts.setState({
        active: {
          session,
          // Swaps during the workout use the place's equipment.
          profile: {
            equipment: place?.equipment ?? profile.equipment,
            injuries: profile.injuries,
            plates: place ? (place.plates ?? []) : profile.plates,
            stacks: place ? place.stacks : profile.stacks,
          },
          queue: [],
          remote: backendEnabled,
        },
        syncError: undefined,
      });
      return session;
    },
  });
}
export function useWorkoutSync() {
  const cache = useQueryClient();
  const scope = workouts((s) => s.active?.session.id);
  const startedAt = workouts((s) => s.active?.session.startedAt);
  useEffect(() => {
    if (!scope || !startedAt) return;
    const refresh = () => {
      const { active } = workouts.getState();
      if (active?.session.id !== scope || active.queue.length) return;
      const session = expireSession(active.session, Date.now());
      if (session !== active.session)
        workouts.setState({
          active: { ...active, session, restUntil: undefined },
        });
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, [scope, startedAt]);
  const count = workouts((s) => s.active?.queue.length ?? 0);
  useEffect(() => {
    if (!backendEnabled || count === 0) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = async () => {
      const { active, syncing } = workouts.getState();
      if (cancelled || syncing || !active?.queue.length) return;
      workouts.setState({ syncing: true, syncError: undefined });
      try {
        const batch = active.queue.slice(0, 100);
        const server = await (await import("./remote")).sendCommands(
          active.session.id,
          batch,
        );
        const state = workouts.getState();
        const current = state.active;
        if (current?.session.id !== active.session.id) return;
        const ids = new Set(batch.map((item) => item.clientId));
        const queue = current.queue.filter((item) => !ids.has(item.clientId));
        workouts.setState({
          active: {
            ...current,
            queue,
            session: queue.length ? current.session : server,
          },
          history: server.completedAt
            ? [server, ...state.history.filter((item) => item.id !== server.id)]
            : server.abandonedAt
              ? state.history.filter((item) => item.id !== server.id)
              : state.history,
        });
        if (server.completedAt) {
          void cache.invalidateQueries({ queryKey: ["billing", "status"] });
          void cache.invalidateQueries({ queryKey: ["gamification"] });
          void cache.invalidateQueries({ queryKey: ["recap"] });
          void cache.invalidateQueries({ queryKey: ["training-records"] });
          void cache.invalidateQueries({ queryKey: ["progress-overview"] });
          void cache.invalidateQueries({ queryKey: ["nutrition"] });
        }
      } catch {
        workouts.setState({
          syncError: "Treino salvo neste aparelho. Sincronização pendente.",
        });
      } finally {
        workouts.setState({ syncing: false });
      }
    };
    const trigger = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void flush();
      }, 250);
    };
    const unsubscribe = NetInfo.addEventListener((info) => {
      if (info.isConnected && info.isInternetReachable !== false) trigger();
    });
    const interval = setInterval(() => {
      void flush();
    }, 15_000);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      clearInterval(interval);
      unsubscribe();
    };
  }, [count, cache]);
}
