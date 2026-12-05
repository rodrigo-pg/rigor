import { monthFormat, monthlyRecap } from "@rigor/domain/recap";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { backendEnabled } from "../../../lib/supabase";
import { workouts } from "../../workout";
import { deviceZone } from "../weights";

export function useRecap(month: string) {
  const history = workouts((s) => s.history);
  const zone = deviceZone();
  const valid = monthFormat.test(month);
  const query = useQuery({
    queryKey: ["recap", month, zone],
    enabled: backendEnabled && valid,
    retry: false,
    queryFn: async () => {
      const result = await api.v1.progress
        .recaps({ month: month.replace("-", "") })
        .get({ query: { zone } });
      if (result.status === 402) return { kind: "premium" as const };
      if (result.error || !result.data || !("recap" in result.data))
        throw new Error("Não deu para carregar a retrospectiva.");
      return { kind: "ready" as const, recap: result.data.recap };
    },
  });
  const recap = backendEnabled
    ? query.data?.kind === "ready"
      ? query.data.recap
      : undefined
    : valid
      ? monthlyRecap(history, month, zone)
      : undefined;
  return {
    recap,
    valid,
    query,
    premium: query.data?.kind === "premium",
    loading: backendEnabled && query.isPending && valid,
  };
}
