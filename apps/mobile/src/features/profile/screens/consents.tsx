import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import { Button, Card, ErrorState, Label, Loading, Text } from "../../../ui";

const s = copy.settings;
const labels = s.purposes;
type Purpose = keyof typeof labels;
const destructive: Purpose[] = ["health_data", "progress_photos"];

export function Consents() {
  const cache = useQueryClient();
  const key = ["consents"];
  const [confirm, setConfirm] = useState<Purpose>();
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const result = await api.v1.me.consents.get();
      if (result.error || !result.data || !("items" in result.data))
        throw new Error();
      return result.data.items;
    },
  });
  const change = useMutation({
    mutationFn: async (input: { purpose: Purpose; granted: boolean }) => {
      const result = await api.v1.me.consents.post({ ...input, version: "v1" });
      if (result.error) throw new Error();
    },
    onSuccess: async () => {
      setConfirm(undefined);
      await cache.invalidateQueries();
    },
  });
  return (
    <Card>
      <Label>{s.consents}</Label>
      {query.isPending ? (
        <Loading label={s.loading} shape="cards" count={4} />
      ) : query.isError ? (
        <ErrorState
          message={copy.loadError}
          retry={copy.retry}
          onRetry={() => void query.refetch()}
        />
      ) : (
        query.data.map((item) => {
          const [title, description] = labels[item.purpose];
          const revoking = confirm === item.purpose;
          const required =
            item.purpose === "terms" || item.purpose === "privacy";
          return (
            <Card key={item.purpose}>
              <Text weight="semibold">{title}</Text>
              <Text size={12} tone="muted">
                {description}
              </Text>
              <Text size={12}>{item.granted ? s.granted : s.notGranted}</Text>
              {item.granted && !required && (
                <Button
                  variant="ghost"
                  label={revoking ? s.confirmRevoke : s.revoke}
                  disabled={change.isPending}
                  onPress={() => {
                    if (destructive.includes(item.purpose) && !revoking)
                      setConfirm(item.purpose);
                    else
                      change.mutate({ purpose: item.purpose, granted: false });
                  }}
                />
              )}
              {!item.granted && item.purpose === "marketing" && (
                <Button
                  variant="outline"
                  label={s.allowMarketing}
                  disabled={change.isPending}
                  onPress={() =>
                    change.mutate({ purpose: "marketing", granted: true })
                  }
                />
              )}
            </Card>
          );
        })
      )}
      {change.isError && (
        <Text tone="warning" accessibilityRole="alert">
          {s.saveFailed}
        </Text>
      )}
    </Card>
  );
}
