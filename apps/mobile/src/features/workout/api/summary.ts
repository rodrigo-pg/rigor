import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { backendEnabled } from "../../../lib/supabase";

export function useWorkoutSummary(id: string | undefined, completed: boolean) {
  const cache = useQueryClient();
  const key = ["workout-summary", id] as const;
  const query = useQuery({
    queryKey: key,
    enabled: backendEnabled && Boolean(id) && completed,
    queryFn: async () => {
      const res = await api.v1.training
        .sessions({ id: id ?? "" })
        .summary.get();
      if (res.error || !res.data || "error" in res.data)
        throw new Error("Não deu para carregar o resumo.");
      return res.data;
    },
    refetchInterval: ({ state }) =>
      state.data?.status === "processing" ? 2500 : false,
  });
  const request = useMutation({
    mutationFn: async () => {
      const res = await api.v1.training
        .sessions({ id: id ?? "" })
        .summary.post({ consent: "v1" });
      if (res.error || !res.data || "error" in res.data)
        throw new Error("Não deu para gerar o resumo.");
      return res.data;
    },
    onSuccess: (value) => cache.setQueryData(key, value),
  });
  return { query, request, enabled: backendEnabled && completed };
}
