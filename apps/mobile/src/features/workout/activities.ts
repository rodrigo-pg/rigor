import type { Activity } from "@rigor/domain/activities";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api } from "../../lib/api";
import { storage } from "../../lib/storage";
import { backendEnabled } from "../../lib/supabase";

type Local = { items: Activity[] };
/** Activities in the local preview (no account). */
export const activitiesLocal = create<Local>()(
  persist<Local>(() => ({ items: [] }), {
    name: "rigor-activities-v1",
    storage: createJSONStorage(() => storage),
  }),
);
export function resetActivities() {
  activitiesLocal.setState({ items: [] });
}
/** Local calendar day, `days` ago, as YYYY-MM-DD. */
export function localDay(days = 0, now = new Date()) {
  const day = new Date(now);
  day.setDate(day.getDate() - days);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}
const key = ["activities"] as const;
/** Activities outside the plan from the last 90 days, newest first. */
export function useActivities() {
  const cache = useQueryClient();
  const local = activitiesLocal((s) => s.items);
  const from = localDay(90);
  const query = useQuery({
    queryKey: [...key, from],
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.activities.get({ query: { from } });
      if (result.error || !result.data || !("items" in result.data))
        throw new Error();
      return result.data.items;
    },
  });
  const refresh = () =>
    Promise.all([
      cache.invalidateQueries({ queryKey: key }),
      cache.invalidateQueries({ queryKey: ["gamification"] }),
    ]);
  const add = useMutation({
    mutationFn: async (activity: Activity) => {
      if (!backendEnabled) {
        activitiesLocal.setState((s) => ({
          items: [
            activity,
            ...s.items.filter((item) => item.id !== activity.id),
          ],
        }));
        return;
      }
      const result = await api.v1.activities.post({
        ...activity,
        today: localDay(),
      });
      if (result.error) throw new Error();
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (!backendEnabled) {
        activitiesLocal.setState((s) => ({
          items: s.items.filter((item) => item.id !== id),
        }));
        return;
      }
      if ((await api.v1.activities({ id }).delete()).error) throw new Error();
    },
    onSuccess: refresh,
  });
  const items = backendEnabled ? (query.data ?? []) : local;
  return { items, query, add, remove };
}
