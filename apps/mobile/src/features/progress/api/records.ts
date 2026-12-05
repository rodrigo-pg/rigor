import { trainingRecords } from "@rigor/domain/records";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { backendEnabled } from "../../../lib/supabase";
import { workouts } from "../../workout";

export function useTrainingRecords(gymId?: string, enabled = true) {
  const history = workouts((state) => state.history);
  const query = useQuery({
    queryKey: ["training-records", gymId],
    enabled: backendEnabled && enabled,
    queryFn: async () => {
      const result = await api.v1.training.records.get({ query: { gymId } });
      if (result.error || !result.data || !("items" in result.data))
        throw new Error("Não deu para carregar os recordes.");
      return result.data.items;
    },
  });
  return {
    query,
    items: backendEnabled
      ? (query.data ?? [])
      : trainingRecords(history, gymId),
  };
}
