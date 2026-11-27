import { kg } from "@rigor/domain";
import { router } from "expo-router";
import { BookOpen, Dumbbell, Heart, House, Shield } from "lucide-react-native";
import { View } from "react-native";
import {
  Avatar,
  Card,
  Display,
  fill,
  Header,
  Label,
  ListLink,
  row,
  Screen,
  Text,
} from "../../../ui";
import { onboarding } from "../../onboarding";

export function Profile() {
  const profile = onboarding((s) => s.profile);
  const program = onboarding((s) => s.program);
  return (
    <Screen tab>
      <View style={row}>
        <Avatar name="Meu perfil" />
        <View style={fill}>
          <Display>Meu perfil</Display>
          <Text size={12} tone="muted">
            Rigor · seu diário de treino
          </Text>
        </View>
      </View>
      <Card>
        <ListLink
          title="Minha conta"
          onPress={() => router.push("/perfil/conta")}
        />
        <ListLink
          title="Assinatura"
          onPress={() => router.push("/assinatura-ativa")}
        />
        <ListLink
          glyph={Dumbbell}
          title="Plano e metas"
          subtitle={program?.name}
          onPress={() => router.push("/treinos/planos")}
        />
        <ListLink
          glyph={House}
          title="Academias e equipamentos"
          subtitle={profile?.gymName}
          onPress={() => router.push("/perfil/academias")}
        />
        <ListLink
          glyph={Heart}
          title="Saúde e dispositivos"
          onPress={() => router.push("/progresso/prontidao")}
        />
        <ListLink
          glyph={BookOpen}
          title="Nossa metodologia"
          subtitle="6 estudos"
          onPress={() => router.push("/ciencia")}
        />
      </Card>
      {Boolean(profile?.injuries.length) && (
        <Card>
          <Label>Lesões e restrições</Label>
          {profile?.injuries.map((item) => (
            <ListLink
              key={item.region}
              title={item.region}
              subtitle="Check-in de lesão"
              onPress={() =>
                router.push({
                  pathname: "/check-in-lesao",
                  params: { id: item.region },
                })
              }
            />
          ))}
        </Card>
      )}
      <Card style={row}>
        <Shield size={18} />
        <Text style={fill} tone="muted">
          Unidade de carga: kg.
        </Text>
      </Card>
    </Screen>
  );
}
export function Gyms() {
  const profile = onboarding((s) => s.profile);
  return (
    <Screen header={<Header back={() => router.back()}>Academias</Header>}>
      <Display>Onde você treina</Display>
      <Text tone="muted">O treino usa os equipamentos da academia ativa.</Text>
      {profile ? (
        <Card>
          <ListLink
            glyph={House}
            title={profile.gymName}
            subtitle={`${profile.equipment.length} equipamentos · ativa`}
            onPress={() => router.push("/perfil/academias/ativa")}
          />
        </Card>
      ) : (
        <Text tone="muted">Nenhuma academia cadastrada.</Text>
      )}
    </Screen>
  );
}
const equipmentNames: Record<string, string> = {
  barbell: "Barra olímpica",
  dumbbells: "Halteres",
  bench: "Banco",
  bands: "Elásticos",
  rack: "Rack",
  leg_press: "Leg press 45°",
  pulldown: "Puxador alto",
  cable: "Polia",
  leg_curl: "Cadeira flexora",
  leg_extension: "Cadeira extensora",
  smith: "Smith",
};
export function Gym() {
  const profile = onboarding((s) => s.profile);
  return (
    <Screen
      header={
        <Header back={() => router.back()}>
          {profile?.gymName ?? "Academia"}
        </Header>
      }
    >
      <Label>Equipamentos</Label>
      <Card>
        {profile?.equipment.length ? (
          profile.equipment.map((id) => (
            <Text key={id}>{equipmentNames[id] ?? id}</Text>
          ))
        ) : (
          <Text tone="muted">Nenhum equipamento selecionado.</Text>
        )}
      </Card>
      <Label>Anilhas</Label>
      <Card>
        <Text>
          {profile?.plates.length
            ? `${profile.plates.map(kg).join(" · ")} kg`
            : "Nenhuma anilha cadastrada."}
        </Text>
      </Card>
    </Screen>
  );
}
export function Methodology() {
  return (
    <Screen
      header={<Header back={() => router.back()}>Nossa metodologia</Header>}
    >
      <Display>Ciência, não achismo</Display>
      <ListLink
        title="Veja os seis estudos"
        onPress={() => router.push("/ciencia")}
      />
    </Screen>
  );
}
