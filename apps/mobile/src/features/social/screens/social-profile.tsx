import { format } from "@rigor/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { api } from "../../../lib/api";
import { copy } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Field,
  Label,
  row,
  Text,
  Toggle,
} from "../../../ui";

const t = copy.feed;
const handlePattern = /^[a-z0-9._]{3,20}$/;
export function useSocialProfile() {
  return useQuery({
    queryKey: ["social", "profile"],
    queryFn: async () => {
      const result = await api.v1.social.profile.get();
      if (result.error || !result.data || !("profile" in result.data))
        throw new Error();
      return result.data.profile;
    },
  });
}
export function SocialProfile() {
  const cache = useQueryClient();
  const profile = useSocialProfile();
  const [draft, setDraft] = useState<{
    handle: string;
    displayName: string;
    public: boolean;
    autoPostRecords: boolean;
  }>();
  const [search, setSearch] = useState("");
  const current = draft ?? {
    handle: profile.data?.handle ?? "",
    displayName: profile.data?.displayName ?? "",
    public: profile.data?.public ?? false,
    autoPostRecords: profile.data?.autoPostRecords ?? false,
  };
  const save = useMutation({
    mutationFn: async () => {
      const result = await api.v1.social.profile.put({
        ...current,
        handle: current.handle.trim().toLowerCase(),
        displayName: current.displayName.trim(),
      });
      if (result.status === 409) throw new Error(t.handleTaken);
      if (result.error) throw new Error(t.saveFailed);
    },
    onSuccess: async () => {
      setDraft(undefined);
      await cache.invalidateQueries({ queryKey: ["social"] });
    },
  });
  const handle = search.trim().replace(/^@/, "").toLowerCase();
  const found = useQuery({
    queryKey: ["social", "profiles", handle],
    enabled: handlePattern.test(handle),
    retry: false,
    queryFn: async () => {
      const result = await api.v1.social.profiles({ handle }).get();
      if (result.error || !result.data || !("handle" in result.data))
        return null;
      return result.data;
    },
  });
  const follow = useMutation({
    mutationFn: async (active: boolean) => {
      if ((await api.v1.social.follows({ handle }).put({ active })).error)
        throw new Error();
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ["social"] }),
  });
  const valid =
    handlePattern.test(current.handle.trim().toLowerCase()) &&
    current.displayName.trim().length >= 2;
  return (
    <Card>
      <Label>{t.socialProfile}</Label>
      {profile.data && (
        <Text size={12} tone="muted">
          {format(t.counts, {
            handle: profile.data.handle,
            followers: profile.data.followers,
            following: profile.data.following,
          })}
        </Text>
      )}
      <Field
        label={t.handle}
        autoCapitalize="none"
        maxLength={20}
        value={current.handle}
        onChangeText={(value) => setDraft({ ...current, handle: value })}
      />
      <Field
        label={t.displayName}
        maxLength={40}
        value={current.displayName}
        onChangeText={(value) => setDraft({ ...current, displayName: value })}
      />
      <View style={row}>
        <Chip
          label={t.private}
          selected={!current.public}
          onPress={() => setDraft({ ...current, public: false })}
        />
        <Chip
          label={t.public}
          selected={current.public}
          onPress={() => setDraft({ ...current, public: true })}
        />
      </View>
      <Toggle
        label={t.autoPost}
        value={current.autoPostRecords}
        onChange={(autoPostRecords) =>
          setDraft({ ...current, autoPostRecords })
        }
      />
      <Text size={12} tone="muted">
        {t.handleRules}
      </Text>
      {save.isError && (
        <Text tone="warning" accessibilityRole="alert">
          {save.error.message}
        </Text>
      )}
      <Button
        label={t.saveProfile}
        variant="outline"
        disabled={!valid || save.isPending || (!draft && Boolean(profile.data))}
        onPress={() => save.mutate()}
      />
      <Field
        label={t.search}
        autoCapitalize="none"
        maxLength={21}
        value={search}
        onChangeText={setSearch}
      />
      {handlePattern.test(handle) &&
        (found.isFetching ? (
          <Text tone="muted">{t.searching}</Text>
        ) : found.data ? (
          !found.data.mine && (
            <Button
              label={
                found.data.following
                  ? format(t.unfollow, { name: found.data.displayName })
                  : format(t.follow, { name: found.data.displayName })
              }
              disabled={follow.isPending}
              onPress={() => follow.mutate(!found.data?.following)}
            />
          )
        ) : (
          <Text tone="muted">{t.notFound}</Text>
        ))}
    </Card>
  );
}
