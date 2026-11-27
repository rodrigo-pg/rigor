import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Share, View } from "react-native";
import {
  Button,
  Card,
  Display,
  Field,
  fill,
  Header,
  Label,
  ListLink,
  Ring,
  row,
  Screen,
  Text,
} from "../../../ui";
import { useGroups } from "../groups";

export function GroupList() {
  const { groups, action, enabled } = useGroups();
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
  const valid =
    alias.trim().length >= 2 &&
    (form === "join"
      ? /^[a-f0-9]{24}$/i.test(code.trim())
      : name.trim().length >= 2 &&
        Number.isInteger(Number(target)) &&
        Number(target) >= 1 &&
        Number(target) <= 30);
  const submit = () => {
    if (!valid) return;
    action.mutate(
      form === "join"
        ? { type: "join", alias: alias.trim(), code: code.trim().toLowerCase() }
        : {
            type: "create",
            name: name.trim(),
            alias: alias.trim(),
            target: Number(target),
          },
      {
        onSuccess: (value) => {
          if (value) {
            setForm(undefined);
            router.push(`/social/grupo/${value.id}`);
          }
        },
      },
    );
  };
  if (!enabled)
    return (
      <Card>
        <Text tone="muted">
          Entre no app conectado para criar um grupo ou aceitar um convite.
        </Text>
      </Card>
    );
  return (
    <>
      <Label>Meus grupos</Label>
      {groups.isPending ? (
        <Text tone="muted">Carregando grupos…</Text>
      ) : groups.isError ? (
        <Button
          label="Tentar carregar grupos"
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
              subtitle={`${item.target} treinos em 30 dias`}
              onPress={() => router.push(`/social/grupo/${item.id}`)}
            />
          ))}
        </Card>
      ) : (
        <Card>
          <Text tone="muted">
            Nenhum grupo. Crie um desafio ou use um convite.
          </Text>
        </Card>
      )}
      {form ? (
        <Card>
          <Label>
            {form === "join" ? "Entrar com convite" : "Criar grupo e desafio"}
          </Label>
          <Field
            label="Apelido no ranking"
            maxLength={40}
            value={alias}
            onChangeText={setAlias}
          />
          {form === "join" ? (
            <Field
              label="Código do convite"
              autoCapitalize="none"
              maxLength={24}
              value={code}
              onChangeText={setCode}
            />
          ) : (
            <>
              <Field
                label="Nome do grupo"
                maxLength={60}
                value={name}
                onChangeText={setName}
              />
              <Field
                label="Meta em 30 dias"
                keyboardType="number-pad"
                maxLength={2}
                value={target}
                onChangeText={setTarget}
              />
            </>
          )}
          <Text size={12} tone="muted">
            Ao participar, você compartilha seu apelido e a contagem de treinos
            do desafio apenas com o grupo.
          </Text>
          {action.isError && (
            <Text tone="warning" accessibilityRole="alert">
              Não deu para participar. Confira os dados e o convite.
            </Text>
          )}
          <Button
            label={form === "join" ? "Entrar no grupo" : "Criar desafio"}
            disabled={!valid || action.isPending}
            onPress={submit}
          />
          <Button
            variant="ghost"
            label="Cancelar"
            onPress={() => setForm(undefined)}
          />
        </Card>
      ) : (
        <>
          <Button
            label="Criar grupo ou desafio"
            onPress={() => setForm("create")}
          />
          <Button
            variant="outline"
            label="Entrar com convite"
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
  const group = detail.data;
  const own = group?.ranking.find((item) => item.mine);
  const end = group ? new Date(group.endsAt) : undefined;
  return (
    <Screen
      header={
        <Header
          back={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/social/grupos")
          }
        >
          {group?.name ?? "Desafio"}
        </Header>
      }
    >
      {detail.isPending ? (
        <Text tone="muted">Carregando desafio…</Text>
      ) : !group ? (
        <>
          <Text tone="muted">Não deu para abrir este grupo.</Text>
          <Button
            label="Tentar de novo"
            variant="outline"
            onPress={() => {
              void detail.refetch();
            }}
          />
        </>
      ) : (
        <>
          <Label tone="accent">
            Desafio · até {end?.toLocaleDateString("pt-BR")}
          </Label>
          <Display size={48}>{group.target} treinos em 30 dias</Display>
          <Card style={row}>
            <Ring
              size={66}
              progress={(own?.total ?? 0) / group.target}
              tone="primary"
            />
            <Text style={fill}>
              Você: {own?.total ?? 0} de {group.target} treinos
            </Text>
          </Card>
          <Label>Ranking</Label>
          {group.ranking.map((item, index) => (
            <Card style={row} key={item.rankKey}>
              <Display size={24} tone={index === 0 ? "accent" : "muted"}>
                {index + 1}
              </Display>
              <Text style={fill}>{item.mine ? "Você" : item.alias}</Text>
              <Text weight="semibold">{item.total}</Text>
            </Card>
          ))}
          {group.invite && (
            <Button
              label="Compartilhar convite"
              variant="outline"
              onPress={() =>
                void Share.share({
                  message: `Entre no meu grupo ${group.name} na Rigor.\nrigor://social/grupos?convite=${group.invite}\nCódigo: ${group.invite}`,
                }).catch(() => undefined)
              }
            />
          )}
          <View>
            {leave ? (
              <Card>
                <Text>
                  Seu apelido e sua posição deixam de aparecer no ranking.
                </Text>
                <Button
                  label="Confirmar saída"
                  variant="outline"
                  disabled={action.isPending}
                  onPress={() =>
                    action.mutate(
                      { type: "leave" },
                      { onSuccess: () => router.replace("/social/grupos") },
                    )
                  }
                />
                {action.isError && (
                  <Text tone="warning">Não deu para sair. Tente de novo.</Text>
                )}
                <Button
                  label="Cancelar"
                  variant="ghost"
                  onPress={() => setLeave(false)}
                />
              </Card>
            ) : (
              <Button
                label="Sair do grupo"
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
