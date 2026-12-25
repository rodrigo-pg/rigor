import { X } from "lucide-react-native";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fill, IconButton, row, Text } from "../../../ui";

/**
 * Full-screen camera layout shared by the meal photo and the barcode reader:
 * the preview fills the screen, a close button and title sit on top, an
 * optional frame marks the target and `footer` holds the controls.
 */
export function FullCamera({
  camera,
  title,
  closeLabel,
  onClose,
  frame,
  hint,
  footer,
}: {
  camera: ReactNode;
  title: string;
  closeLabel: string;
  onClose: () => void;
  frame?: "square" | "barcode";
  hint?: string;
  footer?: ReactNode;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <View style={StyleSheet.absoluteFill}>{camera}</View>
      <SafeAreaView style={{ flex: 1, justifyContent: "space-between" }}>
        <View style={{ ...row, paddingHorizontal: 8 }}>
          <IconButton label={closeLabel} icon={X} onPress={onClose} />
          <View style={fill}>
            <Text weight="semibold" style={{ textAlign: "center" }}>
              {title}
            </Text>
          </View>
          <View style={{ width: 48 }} />
        </View>
        {frame && (
          <View style={{ alignItems: "center", gap: 14 }}>
            <Corners
              width={frame === "barcode" ? 280 : 300}
              height={frame === "barcode" ? 160 : 300}
            />
            {hint && (
              <Text
                weight="semibold"
                style={{
                  textAlign: "center",
                  paddingHorizontal: 32,
                  textShadowColor: "rgba(0,0,0,0.7)",
                  textShadowRadius: 6,
                }}
              >
                {hint}
              </Text>
            )}
          </View>
        )}
        <View style={{ paddingHorizontal: 28, paddingBottom: 24 }}>
          {footer}
        </View>
      </SafeAreaView>
    </View>
  );
}
function Corners({ width, height }: { width: number; height: number }) {
  const size = 34;
  const line = { position: "absolute", borderColor: "#fff" } as const;
  return (
    <View style={{ width, height }} accessible={false}>
      <View
        style={{
          ...line,
          top: 0,
          left: 0,
          width: size,
          height: size,
          borderTopWidth: 4,
          borderLeftWidth: 4,
          borderTopLeftRadius: 8,
        }}
      />
      <View
        style={{
          ...line,
          top: 0,
          right: 0,
          width: size,
          height: size,
          borderTopWidth: 4,
          borderRightWidth: 4,
          borderTopRightRadius: 8,
        }}
      />
      <View
        style={{
          ...line,
          bottom: 0,
          left: 0,
          width: size,
          height: size,
          borderBottomWidth: 4,
          borderLeftWidth: 4,
          borderBottomLeftRadius: 8,
        }}
      />
      <View
        style={{
          ...line,
          bottom: 0,
          right: 0,
          width: size,
          height: size,
          borderBottomWidth: 4,
          borderRightWidth: 4,
          borderBottomRightRadius: 8,
        }}
      />
    </View>
  );
}
