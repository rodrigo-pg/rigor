import { kg } from "@rigor/domain";
import { format } from "@rigor/i18n";
import { equipment, regions } from "@rigor/shared-types";
import { router } from "expo-router";
import { BookOpen, Dumbbell, Heart, House, Shield } from "lucide-react-native";
import { View } from "react-native";
import { copy } from "../../../lib/i18n";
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

const t = copy.profile;

export function Profile() {
  const profile = onboarding((s) => s.profile);
  const program = onboarding((s) => s.program);
  return (
    <Screen tab>
      <View style={row}>
        <Avatar name={t.title} />
        <View style={fill}>
          <Display>{t.title}</Display>
          <Text size={12} tone="muted">
            {t.tagline}
          </Text>
        </View>
      </View>
      <Card>
        <ListLink
          title={t.account}
          onPress={() => router.push("/perfil/conta")}
        />
        <ListLink
          title={t.subscription}
          onPress={() => router.push("/assinatura-ativa")}
        />
        <ListLink
          glyph={Dumbbell}
          title={t.plan}
          subtitle={program?.name}
          onPress={() => router.push("/treinos/planos")}
        />
        <ListLink
          glyph={House}
          title={t.gyms}
          subtitle={profile?.gymName}
          onPress={() => router.push("/perfil/academias")}
        />
        <ListLink
          glyph={Heart}
          title={t.health}
          onPress={() => router.push("/progresso/prontidao")}
        />
        <ListLink
          glyph={BookOpen}
          title={t.methodology}
          subtitle={t.studies}
          onPress={() => router.push("/ciencia")}
        />
      </Card>
      {Boolean(profile?.injuries.length) && (
        <Card>
          <Label>{t.injuries}</Label>
          {profile?.injuries.map((item) => (
            <ListLink
              key={item.region}
              title={regionName(item.region)}
              subtitle={t.injuryCheckIn}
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
          {t.units}
        </Text>
      </Card>
    </Screen>
  );
}
export function Gyms() {
  const profile = onboarding((s) => s.profile);
  return (
    <Screen header={<Header back={() => router.back()}>{t.gymsTitle}</Header>}>
      <Display>{t.whereYouTrain}</Display>
      <Text tone="muted">{t.activeGymHint}</Text>
      {profile ? (
        <Card>
          <ListLink
            glyph={House}
            title={profile.gymName}
            subtitle={format(t.gymSummary, { count: profile.equipment.length })}
            onPress={() => router.push("/perfil/academias/ativa")}
          />
        </Card>
      ) : (
        <Text tone="muted">{t.noGym}</Text>
      )}
    </Screen>
  );
}
const equipmentName = (id: (typeof equipment)[number]) =>
  copy.onboarding.equipment[equipment.indexOf(id)] ?? id;
const regionName = (region: (typeof regions)[number]) =>
  copy.onboarding.regions[regions.indexOf(region)] ?? region;
export function Gym() {
  const profile = onboarding((s) => s.profile);
  return (
    <Screen
      header={
        <Header back={() => router.back()}>{profile?.gymName ?? t.gym}</Header>
      }
    >
      <Label>{t.equipment}</Label>
      <Card>
        {profile?.equipment.length ? (
          profile.equipment.map((id) => (
            <Text key={id}>{equipmentName(id)}</Text>
          ))
        ) : (
          <Text tone="muted">{t.noEquipment}</Text>
        )}
      </Card>
      <Label>{t.plates}</Label>
      <Card>
        <Text>
          {profile?.plates.length
            ? `${profile.plates.map(kg).join(" · ")} kg`
            : t.noPlates}
        </Text>
      </Card>
    </Screen>
  );
}
export function Methodology() {
  return (
    <Screen
      header={<Header back={() => router.back()}>{t.methodology}</Header>}
    >
      <Display>{t.science}</Display>
      <ListLink title={t.seeStudies} onPress={() => router.push("/ciencia")} />
    </Screen>
  );
}
