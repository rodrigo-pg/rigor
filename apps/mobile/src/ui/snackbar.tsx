import { useEffect, useRef } from "react";
import { Animated, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { Text, useColors } from "./index";

type Toast = {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
};
const toasts = create<{ current?: Toast }>(() => ({}));
let next = 0;
/**
 * Short message at the bottom with an optional action ("Desfazer"), used
 * instead of asking for confirmation before deleting. Lasts 5 s.
 */
export function showToast(
  message: string,
  action?: { label: string; run: () => void },
) {
  next += 1;
  toasts.setState({ current: { id: next, message, action } });
}
export function Snackbar() {
  const toast = toasts((s) => s.current);
  const c = useColors();
  const insets = useSafeAreaInsets();
  const shown = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return;
    shown.setValue(0);
    Animated.timing(shown, {
      toValue: 1,
      duration: 180,
      useNativeDriver: Platform.OS !== "web",
    }).start();
    const timer = setTimeout(() => {
      if (toasts.getState().current?.id === toast.id)
        toasts.setState({ current: undefined });
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast, shown]);
  if (!toast) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: insets.bottom + 92,
        alignItems: "center",
      }}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        style={{
          width: "100%",
          maxWidth: 508,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 12,
          paddingLeft: 16,
          paddingRight: 8,
          borderRadius: 14,
          backgroundColor: c.raised,
          borderWidth: 1,
          borderColor: c.border,
          opacity: shown,
          transform: [
            {
              translateY: shown.interpolate({
                inputRange: [0, 1],
                outputRange: [16, 0],
              }),
            },
          ],
        }}
      >
        <Text style={{ flex: 1 }}>{toast.message}</Text>
        {toast.action && (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              toast.action?.run();
              toasts.setState({ current: undefined });
            }}
            style={({ pressed }) => ({
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 10,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text weight="semibold" tone="accent">
              {toast.action.label}
            </Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}
