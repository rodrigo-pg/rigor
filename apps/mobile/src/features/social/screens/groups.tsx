import {
  type ChallengeMetric,
  validChallengeTarget,
} from "@rigor/domain/challenge";
import { format } from "@rigor/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { Ellipsis } from "lucide-react-native";
import { useState } from "react";
import { Share, View } from "react-native";
import { track } from "../../../lib/analytics";
import { copy, locale } from "../../../lib/i18n";
import {
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Header,
  IconButton,
  Label,
  ListLink,
  Ring,
  row,
  Screen,
  Text,
  Toggle,
} from "../../../ui";
import { useGroups } from "../groups";
import { ModerationQueue } from "./moderation";

const t = copy.groups;
const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
const challengeAmount = (metric: ChallengeMetric, value: number) =>
  value === 1
    ? t.one[metric]
    : format(t.amount[metric], { value: number.format(value) });

export function GroupList() {
  const { groups, action, enabled, suggested } = useGroups();
  const [suggestToGym, setSuggestToGym] = useState(false);
  const [joining, setJoining] = useState<string>();
  const { convite } = useLocalSearchParams<{ convite?: string }>();
  const invitation =
    convite && /^[a-f0-9]{24}$/.test(convite) ? convite : undefined;
  const [form, setForm] = useState<"create" | "join" | undefined>(
    invitation ? "join" : undefined,
  );
  const [alias, setAlias] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState(invitation ?? "");
  const [target, setTarget] = useState("12");
  const [metric, setMetric] = useState<ChallengeMetric>("sessions");
  const valid =
    alias.trim().length >= 2 &&
    (joining !== undefined ||
      (form === "join"
        ? /^[a-f0-9]{24}$/i.test(code.trim())
        : name.trim().length >= 2 &&
          /^\d+$/.test(target) &&
          validChallengeTarget(metric, Number(target))));
  const submit = () => {
    if (!valid) return;
    action.mutate(
      joining
        ? { type: "suggested", alias: alias.trim(), groupId: joining }
        : form === "join"
          ? {
              type: "join",
              alias: alias.trim(),
              code: code.trim().toLowerCase(),
            }
          : {
              type: "create",
              name: name.trim(),
              alias: alias.trim(),
              target: Number(target),
              metric,
              suggestToGym,
            },
      {
        onSuccess: (value) => {
          if (value && (joining || form === "join"))
            track("invite_accepted", { via: joining ? "gym" : "code" });
          if (value) {
            setForm(undefined);
            setJoining(undefined);
            router.push(`/social/grupo/${value.id}`);
          }
        },
      },
    );
  };
  if (!enabled)
    return (
      <Card>
        <Text tone="muted">{t.connect}</Text>
      </Card>
    );
  return (
    <>
      <Label>{t.mine}</Label>
      {groups.isPending ? (
        <Text tone="muted">{t.loading}</Text>
      ) : groups.isError ? (
        <Button
          label={t.retry}
          variant="outline"
          onPress={() => {
            void groups.refetch();
          }}
        />
      ) : groups.data?.length ? (
        <Card>
          {groups.data.map((item) => (
            <ListLink
              key={item.id}
              title={item.name}
              subtitle={format(t.in30, {
                amount: challengeAmount(item.metric, item.target),
              })}
              onPress={() => router.push(`/social/grupo/${item.id}`)}
            />
          ))}
        </Card>
      ) : (
        <Card>
          <Text tone="muted">{t.empty}</Text>
        </Card>
      )}
      {!!suggested.data?.length && (
        <>
          <Label>{t.gym}</Label>
          <Card>
            {suggested.data.map((item) => (
              <ListLink
                key={item.id}
                title={item.name}
                subtitle={format(item.members === 1 ? t.member : t.members, {
                  amount: challengeAmount(item.metric, item.target),
                  count: number.format(item.members),
                })}
                onPress={() => {
                  setJoining(item.id);
                  setForm(undefined);
                  action.reset();
                }}
              />
            ))}
          </Card>
        </>
      )}
      {form || joining ? (
        <Card>
          <Label>
            {joining
              ? format(t.joinNamed, {
                  name:
                    suggested.data?.find((item) => item.id === joining)?.name ??
                    t.challenge,
                })
              : form === "join"
                ? t.joinCode
                : t.create}
          </Label>
          <Field
            label={t.alias}
            maxLength={40}
            value={alias}
            onChangeText={setAlias}
          />
          {joining ? null : form === "join" ? (
            <Field
              label={t.inviteCode}
              autoCapitalize="none"
              maxLength={24}
              value={code}
              onChangeText={setCode}
            />
          ) : (
            <>
              <Field
                label={t.name}
                maxLength={60}
                value={name}
                onChangeText={setName}
              />
              <Label>{t.metric}</Label>
              <View style={{ ...row, flexWrap: "wrap" }}>
                {(
                  [
                    ["sessions", "12"],
                    ["volume_kg", "50000"],
                    ["prs", "5"],
                  ] as const
                ).map(([value, defaultTarget]) => (
                  <Chip
                    key={value}
                    label={t.metrics[value]}
                    selected={metric === value}
                    onPress={() => {
                      setMetric(value);
                      setTarget(defaultTarget);
                    }}
                  />
                ))}
              </View>
              <Field
                label={metric === "volume_kg" ? t.targetKg : t.target}
                keyboardType="number-pad"
                maxLength={8}
                value={target}
                onChangeText={setTarget}
              />
              <Toggle
                label={t.suggest}
                value={suggestToGym}
                onChange={setSuggestToGym}
              />
              {suggestToGym && (
                <Text size={12} tone="muted">
                  {t.suggestHint}
                </Text>
              )}
            </>
          )}
          <Text size={12} tone="muted">
            {t.privacy}
          </Text>
          {action.isError && (
            <Text tone="warning" accessibilityRole="alert">
              {t.joinFailed}
            </Text>
          )}
          <Button
            label={joining || form === "join" ? t.join : t.createChallenge}
            disabled={!valid || action.isPending}
            onPress={submit}
          />
          <Button
            variant="ghost"
            label={copy.social.cancel}
            onPress={() => {
              setForm(undefined);
              setJoining(undefined);
            }}
          />
        </Card>
      ) : (
        <>
          <Button
            label={t.createGroup}
            onPress={() => {
              setJoining(undefined);
              setForm("create");
            }}
          />
          <Button
            variant="outline"
            label={t.joinCode}
            onPress={() => setForm("join")}
          />
        </>
      )}
    </>
  );
}
export function GroupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { detail, action } = useGroups(id);
  const [leave, setLeave] = useState(false);
  const [moderation, setModeration] = useState(false);
  const group = detail.data;
  const invite = group?.invite;
  const own = group?.ranking.find((item) => item.mine);
  const end = group ? new Date(group.endsAt).toLocaleDateString(locale) : "";
  return (
    <Screen
      header={
        <Header
          backLabel={t.back}
          right={
            group?.invite ? (
              <IconButton
                icon={Ellipsis}
                label={copy.social.reports}
                onPress={() => setModeration((value) => !value)}
              />
            ) : undefined
          }
          back={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/social/grupos")
          }
        >
          {group?.name ?? t.challenge}
        </Header>
      }
    >
      {detail.isPending ? (
        <Text tone="muted">{t.loadingChallenge}</Text>
      ) : !group ? (
        <>
          <Text tone="muted">{t.openFailed}</Text>
          <Button
            label={copy.retry}
            variant="outline"
            onPress={() => {
              void detail.refetch();
            }}
          />
        </>
      ) : (
        <>
          {moderation && group.invite && id && <ModerationQueue id={id} />}
          <Label tone="accent">{format(t.ends, { date: end })}</Label>
          <Display size={48}>
            {format(t.in30, {
              amount: challengeAmount(group.metric, group.target),
            })}
          </Display>
          <Card style={row}>
            <Ring
              size={66}
              progress={(own?.total ?? 0) / group.target}
              tone="primary"
            />
            <Text style={fill}>
              {format(t.own, {
                total: challengeAmount(group.metric, own?.total ?? 0),
                target: challengeAmount(group.metric, group.target),
              })}
            </Text>
          </Card>
          <Label>{t.rank}</Label>
          {group.ranking.map((item, index) => (
            <Card style={row} key={item.rankKey}>
              <Display size={24} tone={index === 0 ? "accent" : "muted"}>
                {index + 1}
              </Display>
              <Text style={fill}>{item.mine ? t.you : item.alias}</Text>
              <Text weight="semibold">
                {challengeAmount(group.metric, item.total)}
              </Text>
            </Card>
          ))}
          {invite && (
            <Button
              label={t.share}
              variant="outline"
              onPress={() =>
                void Share.share({
                  message: format(t.invitation, {
                    name: group.name,
                    url: `rigor://social/grupos?convite=${invite}`,
                    code: invite,
                  }),
                }).catch(() => undefined)
              }
            />
          )}
          <View>
            {leave ? (
              <Card>
                <Text>{t.leaveHint}</Text>
                <Button
                  label={t.confirmLeave}
                  variant="outline"
                  disabled={action.isPending}
                  onPress={() =>
                    action.mutate(
                      { type: "leave" },
                      { onSuccess: () => router.replace("/social/grupos") },
                    )
                  }
                />
                {action.isError && <Text tone="warning">{t.leaveFailed}</Text>}
                <Button
                  label={copy.social.cancel}
                  variant="ghost"
                  onPress={() => setLeave(false)}
                />
              </Card>
            ) : (
              <Button
                label={t.leave}
                variant="ghost"
                onPress={() => setLeave(true)}
              />
            )}
          </View>
        </>
      )}
    </Screen>
  );
}
