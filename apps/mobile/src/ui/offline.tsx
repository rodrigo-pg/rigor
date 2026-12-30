import { useNetInfo } from "@react-native-community/netinfo";
import { WifiOff } from "lucide-react-native";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { copy } from "../lib/i18n";
import { backendEnabled } from "../lib/supabase";
import { Icon, Text, useColors } from "./index";

/**
 * Small pill at the top while the phone is offline: workouts and logs stay
 * on the device and sync when the connection is back.
 */
export function OfflineBanner() {
  const net = useNetInfo();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const offline =
    net.isConnected === false || net.isInternetReachable === false;
  if (!backendEnabled || !offline) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        top: insets.top + 4,
        left: 0,
        right: 0,
        alignItems: "center",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingVertical: 6,
          paddingHorizontal: 12,
          borderRadius: 999,
          backgroundColor: c.raised,
          borderWidth: 1,
          borderColor: c.border,
        }}
      >
        <Icon glyph={WifiOff} tone="warning" size={14} />
        <Text size={12}>{copy.offline}</Text>
      </View>
    </View>
  );
}
