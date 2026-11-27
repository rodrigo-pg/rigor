import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api } from "../../lib/api";
import { storage } from "../../lib/storage";
import { backendEnabled } from "../../lib/supabase";
export type Pose = "front" | "side" | "back";
export type Photo = { id: string; pose: Pose; takenOn: string; url: string };
const local = create<{ items: Photo[] }>()(
  persist<{ items: Photo[] }>(() => ({ items: [] }), {
    name: "rigor-progress-photos-v1",
    storage: createJSONStorage(() => storage),
  }),
);
export const resetPhotos = () => local.setState({ items: [] });
export function useProgressPhotos() {
  const localItems = local((s) => s.items);
  const cache = useQueryClient();
  const queryKey = ["progress-photos"] as const;
  const query = useQuery({
    queryKey,
    enabled: backendEnabled,
    refetchInterval: 180000,
    queryFn: async () => {
      const result = await api.v1.progress.photos.get();
      if (result.error || !result.data || !("items" in result.data))
        throw new Error();
      return result.data.items;
    },
  });
  const refresh = () => cache.invalidateQueries({ queryKey });
  const save = useMutation({
    mutationFn: async (input: {
      pose: Pose;
      takenOn: string;
      jpeg: string;
    }) => {
      if (!backendEnabled) {
        const items = local.getState().items;
        if (
          items.reduce((sum, p) => sum + p.url.length, 0) + input.jpeg.length >
          3_000_000
        )
          throw new Error(
            "A prévia atingiu o limite de fotos. Exclua uma foto para continuar.",
          );
        local.setState({
          items: [
            {
              id: randomUUID(),
              pose: input.pose,
              takenOn: input.takenOn,
              url: `data:image/jpeg;base64,${input.jpeg}`,
            },
            ...items,
          ],
        });
        return;
      }
      const response = await api.v1.progress.photos.post({
        ...input,
        consent: "v1",
      });
      if (response.error)
        throw new Error("Não deu para salvar sua foto. Tente novamente.");
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (!backendEnabled) {
        local.setState((s) => ({ items: s.items.filter((p) => p.id !== id) }));
        return;
      }
      if ((await api.v1.progress.photos({ id }).delete()).error)
        throw new Error("Não deu para excluir a foto.");
    },
    onSuccess: refresh,
  });
  return {
    items: backendEnabled ? (query.data ?? []) : localItems,
    query,
    save,
    remove,
  };
}
