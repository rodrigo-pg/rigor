import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { Button, Card, Label, Loading, Text } from "../../../ui";

const t = copy.social;

export function Blocks() {
  const cache = useQueryClient();
  const key = ["social", "blocks"];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const res = await api.v1.social.blocks.get();
      if (res.error || !res.data || !("items" in res.data)) throw new Error();
      return res.data.items;
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      if ((await api.v1.social.blocks({ id }).delete()).error)
        throw new Error();
    },
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: ["social", "feed"] }),
      ]);
    },
  });
  return (
    <Card>
      <Label>{t.blocked}</Label>
      <Text tone="muted">{t.blockHint}</Text>
      {query.isPending ? (
        <Loading label={t.loading} />
      ) : query.isError ? (
        <Button label={t.retryLoad} onPress={() => void query.refetch()} />
      ) : query.data.length ? (
        query.data.map((item) => (
          <Card key={item.id}>
            <Text>{item.alias}</Text>
            <Button
              label={t.unblock}
              variant="outline"
              disabled={remove.isPending}
              onPress={() => remove.mutate(item.id)}
            />
          </Card>
        ))
      ) : (
        <Text tone="muted">{t.noBlocks}</Text>
      )}
      {remove.isError && (
        <Text tone="warning" accessibilityRole="alert">
          {t.unblockFailed}
        </Text>
      )}
    </Card>
  );
}
