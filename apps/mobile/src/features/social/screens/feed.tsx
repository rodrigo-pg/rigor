import { kg } from "@rigor/domain";
import { useLocalSearchParams } from "expo-router";
import { Flame, MessageCircle } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import {
  Avatar,
  Button,
  Card,
  Chip,
  Display,
  Field,
  fill,
  Label,
  row,
  Symbol,
  Text,
  useColors,
} from "../../../ui";
import { workouts } from "../../workout";
import { useFeed, usePost } from "../feed";
import { useGroups } from "../groups";

type Post = NonNullable<
  ReturnType<typeof useFeed>["feed"]["data"]
>["pages"][number]["items"][number];
function PostCard({ post }: { post: Post }) {
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState(false);
  const { comments, action } = usePost(post.id, expanded);
  const colors = useColors();
  return (
    <View
      style={{
        gap: 10,
        paddingBottom: 14,
        borderBottomWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View style={row}>
        <Avatar name={post.author} />
        <View style={fill}>
          <Text weight="semibold">{post.author}</Text>
          <Text size={12} tone="muted">
            {post.group} ·{" "}
            {new Date(post.createdAt).toLocaleDateString("pt-BR")}
          </Text>
        </View>
      </View>
      {post.body && <Text>{post.body}</Text>}
      {post.workout && (
        <Card tone="dangerSurface" style={row}>
          <View style={fill}>
            <Label tone="accent">Treino · {post.workout.focus}</Label>
            <Display size={38}>{kg(post.workout.volume)} kg</Display>
            <Text size={12} tone="muted">
              {post.workout.sets} séries registradas
            </Text>
          </View>
          <Symbol />
        </Card>
      )}
      <View style={{ ...row, flexWrap: "wrap" }}>
        <Button
          icon={Flame}
          label={`${post.reactions} ${post.reacted ? "· Você reagiu" : "· Reagir"}`}
          variant="ghost"
          disabled={action.isPending}
          onPress={() =>
            action.mutate({ type: "reaction", active: !post.reacted })
          }
        />
        <Button
          icon={MessageCircle}
          label={`${post.comments} comentários`}
          variant="ghost"
          onPress={() => setExpanded(!expanded)}
        />
      </View>
      {expanded && (
        <Card>
          {comments.isError ? (
            <Button
              variant="outline"
              label="Tentar carregar comentários"
              onPress={() => void comments.refetch()}
            />
          ) : comments.isPending ? (
            <Text tone="muted">Carregando comentários…</Text>
          ) : (
            comments.data?.items.map((item) => (
              <View key={item.id}>
                <Text size={12} weight="semibold">
                  {item.author}
                </Text>
                <Text>{item.body}</Text>
                {!item.mine && (
                  <Button
                    label="Denunciar comentário"
                    variant="ghost"
                    disabled={action.isPending}
                    onPress={() =>
                      action.mutate(
                        { type: "report", commentId: item.id },
                        { onSuccess: () => setNotice("Denúncia registrada.") },
                      )
                    }
                  />
                )}
              </View>
            ))
          )}
          <Field
            label="Escrever comentário"
            value={text}
            onChangeText={setText}
            maxLength={280}
          />
          <Button
            label="Enviar comentário"
            variant="outline"
            disabled={!text.trim() || action.isPending}
            onPress={() =>
              action.mutate(
                { type: "comment", body: text.trim() },
                { onSuccess: () => setText("") },
              )
            }
          />
        </Card>
      )}
      {post.mine ? (
        <Button
          label={confirm ? "Confirmar exclusão" : "Excluir publicação"}
          variant="ghost"
          disabled={action.isPending}
          onPress={() => {
            if (confirm) action.mutate({ type: "delete" });
            else setConfirm(true);
          }}
        />
      ) : (
        <Button
          label="Denunciar publicação"
          variant="ghost"
          disabled={action.isPending}
          onPress={() =>
            action.mutate(
              { type: "report" },
              { onSuccess: () => setNotice("Denúncia registrada.") },
            )
          }
        />
      )}
      {notice && (
        <Text accessibilityLiveRegion="polite" tone="muted" size={12}>
          {notice}
        </Text>
      )}
      {action.isError && (
        <Text accessibilityRole="alert" tone="warning">
          Não deu para concluir. Tente de novo.
        </Text>
      )}
    </View>
  );
}
export function Feed() {
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const { feed, publish, enabled } = useFeed();
  const { groups } = useGroups();
  const [show, setShow] = useState(Boolean(sessionId));
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const [attach, setAttach] = useState(true);
  const workout = workouts((s) =>
    s.history.find((item) => item.id === sessionId && item.completedAt),
  );
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  if (!enabled)
    return (
      <Card>
        <Text tone="muted">
          Entre no app conectado para ver as publicações dos seus grupos.
        </Text>
      </Card>
    );
  const selected = group || groups.data?.[0]?.id;
  return (
    <>
      {show ? (
        <Card>
          <Label>Publicar em grupo privado</Label>
          {groups.data?.length ? (
            <View style={{ ...row, flexWrap: "wrap" }}>
              {groups.data.map((item) => (
                <Chip
                  key={item.id}
                  label={item.name}
                  selected={item.id === selected}
                  onPress={() => setGroup(item.id)}
                />
              ))}
            </View>
          ) : (
            <Text tone="muted">Entre em um grupo antes de publicar.</Text>
          )}
          <Field
            label="Como foi o treino?"
            value={text}
            onChangeText={setText}
            maxLength={500}
            multiline
          />
          {workout && (
            <Chip
              label={attach ? "Treino anexado" : "Anexar treino"}
              selected={attach}
              onPress={() => setAttach(!attach)}
            />
          )}
          <Text size={12} tone="muted">
            Só integrantes do grupo verão esta publicação.
          </Text>
          {publish.isError && (
            <Text accessibilityRole="alert" tone="warning">
              Não deu para publicar. Confira se o treino já sincronizou.
            </Text>
          )}
          <Button
            label="Publicar treino"
            disabled={
              !selected ||
              (!text.trim() && !(workout && attach)) ||
              publish.isPending
            }
            onPress={() => {
              if (selected)
                publish.mutate(
                  {
                    groupId: selected,
                    body: text.trim(),
                    sessionId: attach ? workout?.id : undefined,
                  },
                  {
                    onSuccess: () => {
                      setText("");
                      setShow(false);
                    },
                  },
                );
            }}
          />
          <Button
            label="Cancelar"
            variant="ghost"
            onPress={() => setShow(false)}
          />
        </Card>
      ) : (
        <Button
          label="Nova publicação"
          variant="outline"
          onPress={() => setShow(true)}
        />
      )}
      {feed.isPending ? (
        <Text tone="muted">Carregando feed…</Text>
      ) : feed.isError ? (
        <Button
          label="Tentar carregar feed"
          variant="outline"
          onPress={() => void feed.refetch()}
        />
      ) : items.length ? (
        items.map((post) => <PostCard key={post.id} post={post} />)
      ) : (
        <Card>
          <Text weight="semibold">Seu feed está vazio</Text>
          <Text tone="muted">
            As publicações dos seus grupos aparecem aqui.
          </Text>
        </Card>
      )}
      {feed.hasNextPage && (
        <Button
          label="Ver mais publicações"
          variant="ghost"
          disabled={feed.isFetchingNextPage}
          onPress={() => void feed.fetchNextPage()}
        />
      )}
    </>
  );
}
