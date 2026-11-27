import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { backendEnabled } from "../../lib/supabase";

export function useGamification(
  enabled: boolean,
  timeZone: string,
  revision: string | undefined,
) {
  return useQuery({
    queryKey: ["gamification", timeZone, revision],
    enabled: enabled && backendEnabled,
    queryFn: async () => {
      const result = await api.v1.gamification.summary.get({
        query: { timeZone },
      });
      if (result.error || !result.data || "error" in result.data)
        throw new Error("Nível indisponível.");
      return result.data;
    },
  });
}
