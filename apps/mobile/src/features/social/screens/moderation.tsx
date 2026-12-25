import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { Button, Card, Label, Loading, row, Text } from "../../../ui";

type Decision = { postId: string; targetId: string; decision: "hide" | "keep" };
const t = copy.social;

export function ModerationQueue({ id }: { id: string }) {
  const cache = useQueryClient();
  const queryKey = ["group-moderation", id];
  const [pending, setPending] = useState<Decision>();
  const endpoint = api.v1.social.groups({ id }).moderation;
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const result = await endpoint.get();
      if (result.error || !result.data || !("items" in result.data))
        throw new Error();
      return result.data.items;
    },
  });
  const review = useMutation({
    mutationFn: async (decision: Decision) => {
      const result = await endpoint.post(decision);
      if (result.error) throw new Error();
    },
    onSuccess: async () => {
      setPending(undefined);
      await Promise.all([
        cache.invalidateQueries({ queryKey }),
        cache.invalidateQueries({ queryKey: ["social", "feed"] }),
      ]);
    },
  });
  return (
    <Card>
      <Label>{t.reports}</Label>
      {query.isPending ? (
        <Loading label={t.loadingReports} />
      ) : query.isError ? (
        <Button
          variant="outline"
          label={t.retry}
          onPress={() => void query.refetch()}
        />
      ) : !query.data.length ? (
        <Text tone="muted">{t.noReports}</Text>
      ) : (
        query.data.map((item) => (
          <Card key={item.targetId}>
            <Label>
              {item.kind === "post" ? t.post : t.comment} · {item.total}{" "}
              {item.total === 1 ? t.report : t.reportsUnit}
            </Label>
            <Text>{item.body || t.noText}</Text>
            {item.hidden && <Text tone="muted">{t.hiddenInGroup}</Text>}
            {pending?.targetId === item.targetId ? (
              <View style={{ ...row, flexWrap: "wrap" }}>
                <Button
                  label={
                    pending.decision === "hide" ? t.confirmHide : t.confirmKeep
                  }
                  disabled={review.isPending}
                  onPress={() => review.mutate(pending)}
                />
                <Button
                  label={t.cancel}
                  variant="ghost"
                  disabled={review.isPending}
                  onPress={() => {
                    setPending(undefined);
                    review.reset();
                  }}
                />
              </View>
            ) : (
              <View style={{ ...row, flexWrap: "wrap" }}>
                <Button
                  label={item.hidden ? t.keepHidden : t.hide}
                  variant="outline"
                  disabled={review.isPending}
                  onPress={() =>
                    setPending({
                      postId: item.postId,
                      targetId: item.targetId,
                      decision: "hide",
                    })
                  }
                />
                {!item.mine && (
                  <Button
                    label={item.hidden ? t.restore : t.keepVisible}
                    variant="ghost"
                    disabled={review.isPending}
                    onPress={() =>
                      setPending({
                        postId: item.postId,
                        targetId: item.targetId,
                        decision: "keep",
                      })
                    }
                  />
                )}
              </View>
            )}
          </Card>
        ))
      )}
      {review.isError && (
        <Text tone="warning" accessibilityRole="alert">
          {t.reviewFailed}
        </Text>
      )}
    </Card>
  );
}
