import { progressOverview } from "@rigor/domain/muscle-volume";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { backendEnabled } from "../../../lib/supabase";
import { onboarding } from "../../onboarding";
import { workouts } from "../../workout";
import { deviceZone } from "../weights";

export function useProgressOverview() {
  const plan = onboarding((state) => state.program);
  const history = workouts((state) => state.history);
  const zone = deviceZone();
  const query = useQuery({
    queryKey: ["progress-overview", zone],
    enabled: backendEnabled,
    queryFn: async () => {
      const result = await api.v1.progress.overview.get({ query: { zone } });
      if (result.error || !result.data || !("muscles" in result.data))
        throw new Error("Não deu para carregar o progresso.");
      return result.data;
    },
  });
  const data = backendEnabled
    ? query.data
    : progressOverview(history, plan, new Date(), zone);
  return { data, query };
}
