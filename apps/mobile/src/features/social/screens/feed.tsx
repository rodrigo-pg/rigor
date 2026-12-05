import { exercises, kg } from "@rigor/domain";
import { contentText, exerciseName, format } from "@rigor/i18n";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import { Flame, MessageCircle } from "lucide-react-native";
import { useState } from "react";
import { Image, View } from "react-native";
import { copy, locale } from "../../../lib/i18n";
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
import { Blocks } from "./blocks";
import { SocialProfile, useSocialProfile } from "./social-profile";

type Post = NonNullable<
  ReturnType<typeof useFeed>["feed"]["data"]
>["pages"][number]["items"][number];
const t = copy.feed;
const recordLine = (records: { exerciseId: string; loadKg: number }[]) =>
  format(t.newRecord, {
    items: records
      .map(({ exerciseId, loadKg }) => {
        const exercise = exercises.find((item) => item.id === exerciseId);
        const name = exercise ? exerciseName(locale, exercise) : exerciseId;
        return `${name} ${loadKg.toLocaleString(locale)} kg`;
      })
      .join(" · "),
  });

function PostCard({ post }: { post: Post }) {
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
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
            {post.group ?? t.followers} ·{" "}
            {new Date(post.createdAt).toLocaleDateString(locale)}
          </Text>
        </View>
      </View>
      {post.records?.length ? (
        <Text>{recordLine(post.records)}</Text>
      ) : (
        post.body && <Text>{post.body}</Text>
      )}
      {post.imageUrl && (
        <Image
          source={{ uri: post.imageUrl }}
          accessibilityLabel={format(t.photoBy, { author: post.author })}
          resizeMode="cover"
          style={{ width: "100%", height: 150, borderRadius: 12 }}
        />
      )}
      {post.workout && (
        <Card tone="dangerSurface" style={row}>
          <View style={fill}>
            <Label tone="accent">
              {format(t.workout, {
                focus: contentText(locale, post.workout.focus),
              })}
            </Label>
            <Display size={38}>{kg(post.workout.volume)} kg</Display>
            <Text size={12} tone="muted">
              {format(t.setsLogged, { count: post.workout.sets })}
            </Text>
          </View>
          <Symbol />
        </Card>
      )}
      <View style={{ ...row, flexWrap: "wrap" }}>
        <Button
          icon={Flame}
          label={format(post.reacted ? t.reacted : t.react, {
            count: post.reactions,
          })}
          variant="ghost"
          disabled={action.isPending}
          onPress={() =>
            action.mutate({ type: "reaction", active: !post.reacted })
          }
        />
        <Button
          icon={MessageCircle}
          label={format(t.comments, { count: post.comments })}
          variant="ghost"
          onPress={() => setExpanded(!expanded)}
        />
      </View>
      {expanded && (
        <Card>
          {comments.isError ? (
            <Button
              variant="outline"
              label={t.retryComments}
              onPress={() => void comments.refetch()}
            />
          ) : comments.isPending ? (
            <Text tone="muted">{t.loadingComments}</Text>
          ) : (
            comments.data?.items.map((item) => (
              <View key={item.id}>
                <Text size={12} weight="semibold">
                  {item.author}
                </Text>
                <Text>{item.body}</Text>
                {!item.mine && (
                  <Button
                    label={t.reportComment}
                    variant="ghost"
                    disabled={action.isPending}
                    onPress={() =>
                      action.mutate(
                        { type: "report", commentId: item.id },
                        { onSuccess: () => setNotice(t.reported) },
                      )
                    }
                  />
                )}
              </View>
            ))
          )}
          <Field
            label={t.writeComment}
            value={text}
            onChangeText={setText}
            maxLength={280}
          />
          <Text size={12} tone="muted">
            {t.moderationNote}
          </Text>
          <Button
            label={t.sendComment}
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
          label={confirm ? t.confirmDelete : t.deletePost}
          variant="ghost"
          disabled={action.isPending}
          onPress={() => {
            if (confirm) action.mutate({ type: "delete" });
            else setConfirm(true);
          }}
        />
      ) : (
        <Button
          label={t.reportPost}
          variant="ghost"
          disabled={action.isPending}
          onPress={() =>
            action.mutate(
              { type: "report" },
              { onSuccess: () => setNotice(t.reported) },
            )
          }
        />
      )}
      {!post.mine && (
        <Button
          variant="ghost"
          label={confirmBlock ? t.confirmBlock : t.blockAuthor}
          disabled={action.isPending}
          onPress={() => {
            if (confirmBlock) action.mutate({ type: "block" });
            else setConfirmBlock(true);
          }}
        />
      )}
      {confirmBlock && (
        <Button
          variant="ghost"
          label={t.cancelBlock}
          onPress={() => setConfirmBlock(false)}
        />
      )}
      {notice && (
        <Text accessibilityLiveRegion="polite" tone="muted" size={12}>
          {notice}
        </Text>
      )}
      {action.isError && (
        <Text accessibilityRole="alert" tone="warning">
          {t.failed}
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
  const [showBlocks, setShowBlocks] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const social = useSocialProfile();
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const [attach, setAttach] = useState(true);
  const [jpeg, setJpeg] = useState<string>();
  const [picking, setPicking] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const pickPhoto = async () => {
    setPicking(true);
    setPhotoError("");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        exif: false,
      });
      const asset = result.assets?.[0];
      if (!asset) return;
      const context = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > 1440)
        context.resize(
          asset.width >= asset.height ? { width: 1440 } : { height: 1440 },
        );
      const image = await (await context.renderAsync()).saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.75,
        base64: true,
      });
      if (!image.base64 || image.base64.length > 980000) {
        setPhotoError(t.photoTooLarge);
        return;
      }
      setJpeg(image.base64);
    } catch {
      setPhotoError(t.photoFailed);
    } finally {
      setPicking(false);
    }
  };
  const workout = workouts((s) =>
    s.history.find((item) => item.id === sessionId && item.completedAt),
  );
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  if (!enabled)
    return (
      <Card>
        <Text tone="muted">{t.connectFirst}</Text>
      </Card>
    );
  const followers = "followers";
  const selected =
    group || groups.data?.[0]?.id || (social.data ? followers : undefined);
  return (
    <>
      <Button
        label={showBlocks ? t.closeBlocks : t.blocked}
        variant="ghost"
        onPress={() => setShowBlocks((value) => !value)}
      />
      {showBlocks && <Blocks />}
      <Button
        label={showProfile ? t.closeProfile : t.profile}
        variant="ghost"
        onPress={() => setShowProfile((value) => !value)}
      />
      {showProfile && <SocialProfile />}
      {show ? (
        <Card>
          <Label>{t.publishTo}</Label>
          {groups.data?.length || social.data ? (
            <View style={{ ...row, flexWrap: "wrap" }}>
              {social.data && (
                <Chip
                  label={t.followers}
                  selected={selected === followers}
                  onPress={() => setGroup(followers)}
                />
              )}
              {(groups.data ?? []).map((item) => (
                <Chip
                  key={item.id}
                  label={item.name}
                  selected={item.id === selected}
                  onPress={() => setGroup(item.id)}
                />
              ))}
            </View>
          ) : (
            <Text tone="muted">{t.joinFirst}</Text>
          )}
          <Field
            label={t.howWasIt}
            value={text}
            onChangeText={setText}
            maxLength={500}
            multiline
          />
          {workout && (
            <Chip
              label={attach ? t.attached : t.attach}
              selected={attach}
              onPress={() => setAttach(!attach)}
            />
          )}
          {jpeg ? (
            <>
              <Image
                source={{ uri: `data:image/jpeg;base64,${jpeg}` }}
                accessibilityLabel={t.selectedPhoto}
                style={{ width: "100%", aspectRatio: 1, borderRadius: 12 }}
              />
              <Button
                label={t.removePhoto}
                variant="ghost"
                onPress={() => setJpeg(undefined)}
              />
            </>
          ) : (
            <Button
              label={picking ? t.openingPhotos : t.addPhoto}
              variant="ghost"
              disabled={picking}
              onPress={() => void pickPhoto()}
            />
          )}
          {photoError && (
            <Text accessibilityRole="alert" tone="warning">
              {photoError}
            </Text>
          )}
          <Text size={12} tone="muted">
            {selected === followers ? t.followersOnly : t.groupOnly}{" "}
            {t.mediaModeration}
          </Text>
          {publish.isError && (
            <Text accessibilityRole="alert" tone="warning">
              {t.publishFailed}
            </Text>
          )}
          <Button
            label={publish.isPending ? t.publishing : t.publish}
            disabled={
              !selected ||
              (!text.trim() && !(workout && attach) && !jpeg) ||
              picking ||
              publish.isPending
            }
            onPress={() => {
              if (selected)
                publish.mutate(
                  {
                    groupId: selected === followers ? undefined : selected,
                    body: text.trim(),
                    sessionId: attach ? workout?.id : undefined,
                    jpeg,
                  },
                  {
                    onSuccess: () => {
                      setText("");
                      setJpeg(undefined);
                      setShow(false);
                    },
                  },
                );
            }}
          />
          <Button
            label={t.cancel}
            variant="ghost"
            disabled={picking || publish.isPending}
            onPress={() => {
              setPhotoError("");
              setJpeg(undefined);
              publish.reset();
              setShow(false);
            }}
          />
        </Card>
      ) : (
        <Button
          label={t.newPost}
          variant="outline"
          onPress={() => setShow(true)}
        />
      )}
      {feed.isPending ? (
        <Text tone="muted">{t.loading}</Text>
      ) : feed.isError ? (
        <Button
          label={t.retry}
          variant="outline"
          onPress={() => void feed.refetch()}
        />
      ) : items.length ? (
        items.map((post) => <PostCard key={post.id} post={post} />)
      ) : (
        <Card>
          <Text weight="semibold">{t.empty}</Text>
          <Text tone="muted">{t.emptyHint}</Text>
        </Card>
      )}
      {feed.hasNextPage && (
        <Button
          label={t.more}
          variant="ghost"
          disabled={feed.isFetchingNextPage}
          onPress={() => void feed.fetchNextPage()}
        />
      )}
    </>
  );
}
