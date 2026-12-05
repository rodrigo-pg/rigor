import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "../../lib/api";
import { backendEnabled } from "../../lib/supabase";

const key = ["social", "feed"] as const;
function unwrap<T>(result: { data: T | null; error: unknown }) {
  if (result.error || !result.data)
    throw new Error("Não deu para concluir. Tente de novo.");
  if (typeof result.data === "object" && "error" in result.data)
    throw new Error("Não deu para concluir. Tente de novo.");
  return result.data as Exclude<T, { error: unknown }>;
}
export function useFeed() {
  const cache = useQueryClient();
  const feed = useInfiniteQuery({
    queryKey: key,
    enabled: backendEnabled,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) =>
      unwrap(await api.v1.social.feed.get({ query: { cursor: pageParam } })),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const publish = useMutation({
    mutationFn: async (input: {
      groupId?: string;
      jpeg?: string;
      body: string;
      sessionId?: string;
    }) => unwrap(await api.v1.social.posts.post(input)),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  return { feed, publish, enabled: backendEnabled };
}
export function usePost(id: string, expanded: boolean) {
  const cache = useQueryClient();
  const commentsKey = [...key, "comments", id] as const;
  const comments = useQuery({
    queryKey: commentsKey,
    enabled: expanded,
    queryFn: async () =>
      unwrap(await api.v1.social.posts({ id }).comments.get()),
  });
  const action = useMutation({
    mutationFn: async (
      input:
        | { type: "comment"; body: string }
        | { type: "reaction"; active: boolean }
        | { type: "report"; commentId?: string }
        | { type: "block"; commentId?: string }
        | { type: "delete" },
    ) => {
      const post = api.v1.social.posts({ id });
      if (input.type === "comment") {
        unwrap(await post.comments.post({ body: input.body }));
        return;
      }
      if (input.type === "delete") {
        unwrap(await post.delete());
        return;
      }
      if (input.type === "reaction") {
        unwrap(await post.reaction.post({ active: input.active }));
        return;
      }
      if (input.type === "block") {
        unwrap(await post["block-author"].post({ commentId: input.commentId }));
        return;
      }
      unwrap(await post.report.post({ commentId: input.commentId }));
    },
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: ["social", "blocks"] }),
      ]);
    },
  });
  return { comments, action };
}
