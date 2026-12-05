import type { ChallengeMetric } from "@rigor/domain/challenge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { backendEnabled } from "../../lib/supabase";

const key = ["social", "groups"] as const;
function unwrap<T>(response: { data: T | null; error: unknown }) {
  if (response.error || !response.data)
    throw new Error("Não deu para concluir. Tente novamente.");
  return response.data;
}
export function useGroups(id?: string) {
  const cache = useQueryClient();
  const groups = useQuery({
    queryKey: key,
    enabled: backendEnabled && !id,
    queryFn: async () => {
      const value = unwrap(await api.v1.social.groups.get());
      if ("error" in value) throw new Error(value.error.message);
      return value.items;
    },
  });
  const detail = useQuery({
    queryKey: [...key, id],
    enabled: backendEnabled && !!id,
    queryFn: async () => {
      const value = unwrap(await api.v1.social.groups({ id: id ?? "" }).get());
      if ("error" in value) throw new Error(value.error.message);
      return value;
    },
  });
  const action = useMutation({
    mutationFn: async (
      input:
        | {
            type: "create";
            name: string;
            alias: string;
            target: number;
            metric: ChallengeMetric;
            suggestToGym: boolean;
          }
        | { type: "join"; code: string; alias: string }
        | { type: "suggested"; groupId: string; alias: string }
        | { type: "leave" },
    ) => {
      if (input.type === "leave") {
        unwrap(await api.v1.social.groups({ id: id ?? "" }).delete());
        return null;
      }
      const result =
        input.type === "suggested"
          ? await api.v1.social
              .groups({ id: input.groupId })
              ["join-suggested"].post({ alias: input.alias })
          : input.type === "create"
            ? await api.v1.social.groups.post({
                name: input.name,
                alias: input.alias,
                target: input.target,
                metric: input.metric,
                suggestToGym: input.suggestToGym,
              })
            : await api.v1.social.groups.join.post({
                code: input.code,
                alias: input.alias,
              });
      const value = unwrap(result);
      if ("error" in value) throw new Error(value.error.message);
      return value;
    },
    onSuccess: async (_, action) => {
      if (action.type === "leave")
        cache.removeQueries({ queryKey: ["social", "feed"] });
      await Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: ["social", "feed"] }),
      ]);
    },
  });
  const suggested = useQuery({
    queryKey: [...key, "suggested"],
    enabled: backendEnabled && !id,
    queryFn: async () => {
      const value = unwrap(await api.v1.social.groups.suggested.get());
      if ("error" in value) throw new Error(value.error.message);
      return value.items;
    },
  });
  return { enabled: backendEnabled, groups, detail, action, suggested };
}
