import { type Color, fonts, palette, type Theme } from "@rigor/design-tokens";
import { QueryClientContext } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  CloudOff,
  Info,
  type LucideIcon,
  Plus,
} from "lucide-react-native";
import {
  Children,
  cloneElement,
  createContext,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Alert,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Text as NativeText,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  type StyleProp,
  Switch,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Line, Polyline, Rect } from "react-native-svg";

const schemes = { dark: palette("dark"), light: palette("light") };
let reduceMotion = false;
void AccessibilityInfo.isReduceMotionEnabled?.()
  .then((value) => {
    reduceMotion = value;
  })
  .catch(() => undefined);
/**
 * 0–1 value that eases to `progress` whenever it changes (rings, bars,
 * bottle). Instant when the system asks for reduced motion.
 */
export function useAnimatedProgress(progress: number) {
  const target = Math.max(
    0,
    Math.min(1, Number.isFinite(progress) ? progress : 0),
  );
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(value, {
      toValue: target,
      duration: reduceMotion ? 0 : 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [target, value]);
  return value;
}
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
export const ThemeContext = createContext<Theme>("dark");
export const useColors = () => schemes[useContext(ThemeContext)];
export const row = {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
} as const;
export const fill = { flex: 1 } as const;
/**
 * Flattens children (arrays and fragments) and draws the ListLink divider
 * only between two consecutive ListLinks: never under the last one.
 * An explicit `divider` prop wins.
 */
export function separated(children: ReactNode): ReactNode[] {
  const flat: ReactNode[] = [];
  const walk = (nodes: ReactNode, prefix: string) => {
    for (const child of Children.toArray(nodes)) {
      if (!isValidElement<{ children?: ReactNode }>(child)) {
        flat.push(child);
        continue;
      }
      const key = `${prefix}${String(child.key ?? "")}`;
      if (child.type === Fragment) walk(child.props.children, key);
      else flat.push(cloneElement(child, { key }));
    }
  };
  walk(children, "");
  return flat.map((child, index) => {
    if (
      !isValidElement<{ divider?: boolean }>(child) ||
      child.type !== ListLink
    )
      return child;
    if (child.props.divider !== undefined) return child;
    const next = flat[index + 1];
    return cloneElement(child as ReactElement<{ divider?: boolean }>, {
      divider: isValidElement(next) && next.type === ListLink,
    });
  });
}
export function Text({
  tone = "text",
  size = 14,
  weight = "regular",
  style,
  ...props
}: TextProps & {
  tone?: Color;
  size?: number;
  weight?: "regular" | "medium" | "semibold";
}) {
  const c = useColors();
  return (
    <NativeText
      // Dynamic Type: grows with the system text size, up to 1.6×, so
      // cards and buttons keep their layout.
      maxFontSizeMultiplier={1.6}
      {...props}
      style={[
        {
          color: c[tone],
          fontSize: size,
          lineHeight: Math.round(size * 1.43),
          fontFamily: fonts[weight],
        },
        style,
      ]}
    />
  );
}
export function Display({
  size = 40,
  lineHeight = Math.round(size * 1.01),
  tone = "text",
  style,
  ...props
}: TextProps & { size?: number; lineHeight?: number; tone?: Color }) {
  const c = useColors();
  return (
    <NativeText
      accessibilityRole="header"
      // Big titles already read well: they scale less (up to 1.3×).
      maxFontSizeMultiplier={1.3}
      {...props}
      style={[
        {
          fontFamily: fonts.display,
          fontSize: size,
          lineHeight,
          textTransform: "uppercase",
          letterSpacing: size * 0.01,
          color: c[tone],
          includeFontPadding: false,
        },
        style,
      ]}
    />
  );
}
export function Label({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: Color;
}) {
  return (
    <Text
      size={12}
      weight="semibold"
      tone={tone}
      style={{ letterSpacing: 0.9, textTransform: "uppercase" }}
    >
      {children}
    </Text>
  );
}
export function Icon({
  glyph: Glyph,
  size = 20,
  tone = "text",
}: {
  glyph: LucideIcon;
  size?: number;
  tone?: Color;
}) {
  return (
    <Glyph
      size={size}
      color={useColors()[tone]}
      strokeWidth={1.75}
      accessible={false}
      aria-hidden
    />
  );
}
export function Symbol({ width = 40 }: { width?: number }) {
  const c = useColors();
  return (
    <Svg
      width={width}
      height={(width * 56) / 88}
      viewBox="0 0 88 56"
      accessibilityLabel="Rigor"
      accessible
    >
      <Rect y={12} width={13} height={32} rx={2.5} fill={c.text} />
      <Rect x={15} width={19} height={56} rx={3.5} fill={c.text} />
      <Rect x={34} y={23} width={20} height={10} rx={1} fill={c.primary} />
      <Rect x={54} width={19} height={56} rx={3.5} fill={c.text} />
      <Rect x={75} y={12} width={13} height={32} rx={2.5} fill={c.text} />
    </Svg>
  );
}
export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "outline" | "ghost" | "danger";
  disabled?: boolean;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const tone =
    variant === "primary"
      ? "onPrimary"
      : variant === "ghost"
        ? "muted"
        : variant === "danger"
          ? "accent"
          : "text";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          ...row,
          minHeight: variant === "primary" ? 56 : 48,
          padding: 10,
          paddingHorizontal: 14,
          justifyContent: "center",
          borderRadius: 12,
          borderWidth: variant === "outline" || variant === "danger" ? 1 : 0,
          borderColor: variant === "danger" ? c.accent : c.border,
          backgroundColor: variant === "primary" ? c.primary : "transparent",
          opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      {icon && <Icon glyph={icon} tone={tone} />}
      <Text
        tone={tone}
        size={16}
        weight="semibold"
        style={{ textAlign: "center", flexShrink: 1 }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function IconButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        justifyContent: "center",
        alignItems: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon glyph={icon} />
    </Pressable>
  );
}
export function Screen({
  children,
  header,
  footer,
  tab = false,
  bodyStyle,
  plainFooter = false,
  refresh = false,
}: {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  tab?: boolean;
  bodyStyle?: StyleProp<ViewStyle>;
  /** Footer without the divider line (e.g. welcome screen actions). */
  plainFooter?: boolean;
  /** Pull to refresh: refetches every query the screen is showing. */
  refresh?: boolean;
}) {
  const c = useColors();
  // Context, not useQueryClient: the root error screen renders outside the
  // provider and must not throw.
  const cache = useContext(QueryClientContext);
  const [refreshing, setRefreshing] = useState(false);
  const pull = async () => {
    setRefreshing(true);
    try {
      await cache?.refetchQueries({ type: "active" });
    } finally {
      setRefreshing(false);
    }
  };
  return (
    <SafeAreaView
      edges={
        tab ? ["top", "left", "right"] : ["top", "left", "right", "bottom"]
      }
      style={{ flex: 1, backgroundColor: c.background }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, width: "100%", maxWidth: 540, alignSelf: "center" }}
      >
        {header}
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={
            refresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void pull()}
                tintColor={c.primary}
                colors={[c.primary]}
              />
            ) : undefined
          }
          contentContainerStyle={[
            { flexGrow: 1, padding: 20, gap: 16 },
            bodyStyle,
          ]}
        >
          {separated(children)}
        </ScrollView>
        {footer && (
          <View
            style={{
              borderTopWidth: plainFooter ? 0 : 1,
              borderColor: c.border,
              paddingHorizontal: 20,
              paddingVertical: 12,
              gap: 6,
            }}
          >
            {footer}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Header({
  back,
  backLabel = "Voltar",
  children,
  right,
}: {
  back: () => void;
  backLabel?: string;
  children?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <View
      style={{ ...row, marginHorizontal: 8, justifyContent: "space-between" }}
    >
      <IconButton label={backLabel} icon={ArrowLeft} onPress={back} />
      <View style={fill}>
        {typeof children === "string" ? (
          <Text weight="semibold" style={{ textAlign: "center" }}>
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
      <View style={{ minWidth: 48, alignItems: "center" }}>{right}</View>
    </View>
  );
}
export function Card({
  children,
  tone = "surface",
  callout = false,
  style,
  ...rest
}: Omit<ViewProps, "style"> & {
  children: ReactNode;
  tone?: Color;
  /** Highlighted info (tips, projections): raised surface + red edge. */
  callout?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: callout ? c.raised : c[tone],
          borderRadius: 14,
          borderWidth: tone === "surface" && !callout ? 1 : 0,
          borderColor: c.border,
          ...(callout
            ? { borderLeftWidth: 3, borderLeftColor: c.primary }
            : {}),
          padding: 14,
          gap: 8,
        },
        style,
      ]}
    >
      {separated(children)}
    </View>
  );
}
export function Option({
  title,
  description,
  icon,
  selected,
  onPress,
  check = false,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  selected: boolean;
  onPress: () => void;
  check?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={check ? "checkbox" : "radio"}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => ({
        ...row,
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: selected ? c.primary : c.border,
        backgroundColor: selected ? c.raised : c.surface,
        minHeight: 54,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      {icon && (
        <View
          style={{
            backgroundColor: c.background,
            width: 42,
            height: 42,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon glyph={icon} tone={selected ? "accent" : "text"} />
        </View>
      )}
      <View style={fill}>
        <Text size={15} weight="semibold">
          {title}
        </Text>
        {description && (
          <Text size={13} tone="muted">
            {description}
          </Text>
        )}
      </View>
      <View
        style={{
          width: 21,
          height: 21,
          borderRadius: check ? 5 : 12,
          borderWidth: selected && !check ? 6 : 2,
          borderColor: selected ? c.primary : c.border,
          backgroundColor: selected && check ? c.primary : "transparent",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {selected && check && <Icon glyph={Check} tone="onPrimary" size={15} />}
      </View>
    </Pressable>
  );
}
export function Chip({
  label,
  selected,
  onPress,
  circle = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  circle?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        minWidth: 42,
        paddingHorizontal: circle ? 0 : 10,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: circle ? 30 : 9,
        borderColor: selected ? c.primary : c.border,
        borderWidth: selected ? 1.5 : 1,
        flexGrow: 1,
        // Selected chips get the accent tint so the choice reads at a glance.
        backgroundColor: selected
          ? circle
            ? c.primary
            : c.dangerSurface
          : c.surface,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        size={13}
        weight="semibold"
        tone={circle && selected ? "onPrimary" : selected ? "accent" : "text"}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  unit,
  style,
  ...props
}: TextInputProps & { label: string; unit?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 5, flexShrink: 1 }}>
      <Text size={13} tone="muted">
        {label}
      </Text>
      <View
        style={{
          ...row,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
          paddingHorizontal: 14,
        }}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          selectionColor={c.accent}
          {...props}
          style={[
            {
              flex: 1,
              minHeight: 52,
              color: c.text,
              fontFamily: fonts.semibold,
              fontSize: 17,
              paddingVertical: 9,
            },
            style,
          ]}
        />
        {unit && (
          <Text tone="muted" size={13}>
            {unit}
          </Text>
        )}
      </View>
    </View>
  );
}
export function ProgressSegments({
  step,
  total,
}: {
  step: number;
  total: number;
}) {
  const c = useColors();
  return (
    <View
      style={{ ...row, gap: 4 }}
      accessibilityLabel={`Etapa ${step} de ${total}`}
      accessible
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            backgroundColor: i < step ? c.primary : c.border,
            height: 4,
            borderRadius: 4,
          }}
        />
      ))}
    </View>
  );
}
export function NumberWithUnit({
  value,
  unit,
  size = 50,
}: {
  value: string | number;
  unit: string;
  size?: number;
}) {
  return (
    <View style={{ ...row, alignItems: "baseline", flexWrap: "wrap" }}>
      <Display
        accessibilityRole="text"
        size={size}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Display>
      <Text tone="muted">{unit}</Text>
    </View>
  );
}
export function Ring({
  progress,
  children,
  size = 160,
  tone = "ice",
}: {
  progress: number;
  children?: ReactNode;
  size?: number;
  tone?: Color;
}) {
  const c = useColors();
  const r = size / 2 - 6;
  const length = 2 * Math.PI * r;
  const animated = useAnimatedProgress(progress);
  return (
    <View
      style={{
        width: size,
        height: size,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Svg
        width={size}
        height={size}
        style={{ position: "absolute" }}
        aria-hidden
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={9}
          stroke={c.border}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={9}
          stroke={c[tone]}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={[length, length]}
          strokeDashoffset={animated.interpolate({
            inputRange: [0, 1],
            outputRange: [length, 0],
          })}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children}
    </View>
  );
}
export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const c = useColors();
  return (
    <View style={{ ...row, minHeight: 48, justifyContent: "space-between" }}>
      <Text style={fill}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: c.border, true: c.success }}
      />
    </View>
  );
}
export function ListLink({
  title,
  subtitle,
  onPress,
  glyph,
  divider = true,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  glyph?: LucideIcon;
  /** Line under the row; turn off for the last row of a card. */
  divider?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        ...row,
        minHeight: 50,
        borderBottomWidth: divider ? 1 : 0,
        borderColor: c.border,
        opacity: pressed ? 0.6 : 1,
        paddingVertical: 8,
      })}
    >
      {glyph && <Icon glyph={glyph} tone="muted" />}
      <View style={fill}>
        <Text weight="semibold">{title}</Text>
        {subtitle && (
          <Text size={12} tone="muted">
            {subtitle}
          </Text>
        )}
      </View>
      <Icon glyph={ChevronRight} size={17} tone="muted" />
    </Pressable>
  );
}
export function Placeholder({
  label,
  height = 160,
}: {
  label: string;
  height?: number;
}) {
  return (
    <Card
      tone="raised"
      style={{
        minHeight: height,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Label>{label}</Label>
    </Card>
  );
}
export function Bars({
  values,
  relative = false,
  height = 104,
}: {
  values: number[];
  /** Scale from just below the lowest value, so small gains show. */
  relative?: boolean;
  height?: number;
}) {
  const c = useColors();
  const max = Math.max(1, ...values);
  const floor = relative ? Math.min(...values) * 0.85 : 0;
  return (
    <View style={{ ...row, alignItems: "flex-end", height }}>
      {values.map((v, i) => (
        <View
          accessibilityLabel={`${v}`}
          accessible
          key={`${i}-${v}`}
          style={{
            flex: 1,
            height: Math.max(
              3,
              ((v - floor) / Math.max(1, max - floor)) * (height - 4),
            ),
            borderTopLeftRadius: 4,
            borderTopRightRadius: 4,
            backgroundColor: i === values.length - 1 ? c.primary : c.border,
          }}
        />
      ))}
    </View>
  );
}
export function Avatar({ name }: { name: string }) {
  const c = useColors();
  return (
    <View
      style={{
        width: 46,
        height: 46,
        borderRadius: 23,
        backgroundColor: c.iceSurface,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text tone="ice" weight="semibold">
        {name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0])
          .join("")
          .toUpperCase()}
      </Text>
    </View>
  );
}
export function Sheet({
  title,
  close,
  children,
  footer,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Screen header={<Header back={close}>{title}</Header>} footer={footer}>
      {children}
    </Screen>
  );
}

/**
 * Simple line chart (oldest → newest) with min/max guides and the first/last
 * labels underneath. Values are already in display units.
 */
export function LineChart({
  points,
  height = 140,
  tone = "primary",
  unit = "",
  label,
}: {
  points: readonly { label: string; value: number }[];
  height?: number;
  tone?: Color;
  unit?: string;
  label: string;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 10;
  // Room on the left for the min/max labels.
  const left = max === min ? pad : 52;
  const x = (index: number) =>
    points.length > 1
      ? left + (index * (width - left - pad)) / (points.length - 1)
      : width / 2;
  const y = (value: number) =>
    max === min
      ? height / 2
      : pad + ((max - value) * (height - pad * 2)) / span;
  const number = (value: number) =>
    `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })}${unit ? ` ${unit}` : ""}`;
  const first = points[0];
  const last = points.at(-1);
  return (
    <View
      accessible
      accessibilityLabel={
        first && last
          ? `${label}: ${number(first.value)} → ${number(last.value)}`
          : label
      }
      style={{ gap: 6 }}
    >
      <View
        style={{ height }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0 && points.length > 0 && (
          <Svg width={width} height={height}>
            {[pad, height - pad].map((line) => (
              <Line
                key={line}
                x1={left}
                x2={width}
                y1={line}
                y2={line}
                stroke={c.border}
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            ))}
            {points.length > 1 && (
              <Polyline
                points={points
                  .map((point, index) => `${x(index)},${y(point.value)}`)
                  .join(" ")}
                fill="none"
                stroke={c[tone]}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {points.map((point, index) => (
              <Circle
                key={`${point.label}-${index}`}
                cx={x(index)}
                cy={y(point.value)}
                r={index === points.length - 1 ? 5 : 3.5}
                fill={index === points.length - 1 ? c[tone] : c.background}
                stroke={c[tone]}
                strokeWidth={2}
              />
            ))}
          </Svg>
        )}
        {max !== min && (
          <>
            <Text
              size={10}
              tone="muted"
              style={{ position: "absolute", left: 0, top: pad - 7 }}
            >
              {number(max)}
            </Text>
            <Text
              size={10}
              tone="muted"
              style={{ position: "absolute", left: 0, bottom: pad - 7 }}
            >
              {number(min)}
            </Text>
          </>
        )}
      </View>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Text size={11} tone="muted">
          {first?.label ?? ""}
        </Text>
        <Text size={11} tone="muted">
          {points.length > 1 ? (last?.label ?? "") : ""}
        </Text>
      </View>
    </View>
  );
}

/** Shortcut card with an icon on top; use `flex: 1` siblings in a row. */
export function ActionTile({
  label,
  glyph,
  onPress,
  height = 96,
  tone = "accent",
}: {
  label: string;
  glyph: LucideIcon;
  onPress: () => void;
  height?: number;
  tone?: Color;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height,
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.surface,
        justifyContent: "space-between",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon glyph={glyph} tone={tone} />
      <Text weight="semibold" size={14} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Loading state: spinner + short text. `block` centers it in the screen for
 * full-page loads; the inline form sits inside cards and lists.
 */
/**
 * Shimmer placeholder: a soft light band sweeps over the shape while data
 * loads, so the layout stays in place instead of going blank.
 */
export function Skeleton({
  width = "100%",
  height = 14,
  radius = 8,
}: {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
}) {
  const c = useColors();
  const sweep = useRef(new Animated.Value(0)).current;
  const [size, setSize] = useState(0);
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1300,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);
  const band = Math.max(60, size * 0.45);
  const translateX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-band, size + band],
  });
  return (
    <View
      onLayout={(event) => setSize(event.nativeEvent.layout.width)}
      style={{
        width,
        height,
        borderRadius: radius,
        backgroundColor: c.raised,
        overflow: "hidden",
      }}
    >
      {/* Three stacked bands fake a soft gradient edge. */}
      {[1, 0.6, 0.3].map((ratio) => (
        <Animated.View
          key={ratio}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: (band * (1 - ratio)) / 2,
            width: band * ratio,
            backgroundColor: c.border,
            opacity: 0.35,
            transform: [{ translateX }],
          }}
        />
      ))}
    </View>
  );
}
/** Card-shaped shimmer: a title line and two text lines. */
export function SkeletonCard({
  lines = 2,
  label,
}: {
  lines?: number;
  /** Read by VoiceOver when the card stands alone ("Carregando…"). */
  label?: string;
}) {
  return (
    <Card
      {...(label
        ? {
            accessible: true,
            accessibilityLabel: label,
            accessibilityLiveRegion: "polite" as const,
          }
        : {})}
    >
      <Skeleton width="45%" height={16} />
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} width={index % 2 ? "70%" : "90%"} height={12} />
      ))}
    </Card>
  );
}
/** Shapes of the screens that load, so the shimmer matches the real UI. */
export type LoadingShape =
  | "lines"
  | "cards"
  | "list"
  | "options"
  | "grid"
  | "diet"
  | "review"
  | "recap"
  | "summary";
const Bone = ({ w = "100%", h = 12 }: { w?: `${number}%`; h?: number }) => (
  <Skeleton width={w} height={h} />
);
/** Row like ListLink: title over subtitle, chevron space on the right. */
const RowSkeleton = () => (
  <View style={{ ...row, minHeight: 50 }}>
    <View style={{ flex: 1, gap: 6 }}>
      <Bone w="55%" h={14} />
      <Bone w="35%" />
    </View>
    <Skeleton width={12} height={12} radius={6} />
  </View>
);
function ShapeSkeleton({
  shape,
  count,
}: {
  shape: LoadingShape;
  count: number;
}) {
  const repeat = (render: (index: number) => ReactNode) =>
    Array.from({ length: count }, (_, index) => (
      <Fragment key={index}>{render(index)}</Fragment>
    ));
  switch (shape) {
    case "cards":
      return (
        <View style={{ gap: 12 }}>
          {repeat(() => (
            <Card>
              <RowSkeleton />
            </Card>
          ))}
        </View>
      );
    case "list":
      return (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {repeat(() => (
            <RowSkeleton />
          ))}
        </Card>
      );
    case "options":
      // Option boxes (plans, checklist items).
      return (
        <View style={{ gap: 10 }}>
          {repeat(() => (
            <Skeleton height={64} radius={14} />
          ))}
        </View>
      );
    case "grid":
      // Two columns: name and count over a bar (muscles of the week).
      return (
        <View style={{ ...row, flexWrap: "wrap", rowGap: 14, columnGap: 18 }}>
          {repeat(() => (
            <View style={{ width: "46%", gap: 8 }}>
              <View style={{ ...row, justifyContent: "space-between" }}>
                <Bone w="45%" h={14} />
                <Bone w="20%" h={14} />
              </View>
              <Skeleton height={8} radius={4} />
            </View>
          ))}
        </View>
      );
    case "diet":
      // Goal card (ring + macro bars), water card, log card with 3 tiles.
      return (
        <View style={{ gap: 16 }}>
          <Card style={{ ...row, gap: 18 }}>
            <Skeleton width={110} height={110} radius={55} />
            <View style={{ flex: 1, gap: 14 }}>
              {[0, 1, 2].map((index) => (
                <View key={index} style={{ gap: 6 }}>
                  <View style={{ ...row, justifyContent: "space-between" }}>
                    <Bone w="40%" />
                    <Bone w="25%" />
                  </View>
                  <Skeleton height={6} radius={3} />
                </View>
              ))}
            </View>
          </Card>
          <Card>
            <Bone w="30%" h={14} />
            <Skeleton height={8} radius={4} />
            <View style={{ ...row, gap: 8 }}>
              {[0, 1, 2].map((index) => (
                <View key={index} style={{ flex: 1 }}>
                  <Skeleton height={48} radius={12} />
                </View>
              ))}
            </View>
          </Card>
          <Card>
            <Bone w="40%" h={14} />
            <View style={{ ...row, gap: 8 }}>
              {[0, 1, 2].map((index) => (
                <View key={index} style={{ flex: 1 }}>
                  <Skeleton height={76} radius={12} />
                </View>
              ))}
            </View>
          </Card>
        </View>
      );
    case "summary":
      // Home "Alimentação de hoje": ring and three compact macro bars.
      return (
        <Card style={{ ...row, gap: 14 }}>
          <Skeleton width={92} height={92} radius={46} />
          <View style={{ flex: 1, gap: 10 }}>
            <Bone w="55%" />
            {[0, 1, 2].map((index) => (
              <View key={index} style={{ gap: 5 }}>
                <View style={{ ...row, justifyContent: "space-between" }}>
                  <Bone w="35%" />
                  <Bone w="25%" />
                </View>
                <Skeleton height={5} radius={3} />
              </View>
            ))}
          </View>
        </Card>
      );
    case "review":
      // Date label, big title, trend card with bars, two stat cards.
      return (
        <View style={{ gap: 16 }}>
          <Bone w="35%" />
          <Skeleton width="80%" height={36} radius={6} />
          <Card>
            <View style={{ ...row, justifyContent: "space-between" }}>
              <Bone w="35%" />
              <Bone w="25%" />
            </View>
            <View style={{ ...row, alignItems: "flex-end", gap: 8 }}>
              {[40, 64, 52, 72, 58, 80].map((height, index) => (
                <View key={index} style={{ flex: 1 }}>
                  <Skeleton height={height} radius={6} />
                </View>
              ))}
            </View>
          </Card>
          <View style={{ ...row, gap: 10 }}>
            {[0, 1].map((index) => (
              <Card key={index} style={{ flex: 1 }}>
                <Bone w="60%" />
                <Skeleton width="50%" height={26} radius={6} />
                <Bone w="70%" />
              </Card>
            ))}
          </View>
        </View>
      );
    case "recap":
      // Title and three stat tiles.
      return (
        <View style={{ gap: 16 }}>
          <Skeleton width="70%" height={36} radius={6} />
          <View style={{ ...row, gap: 10 }}>
            {[0, 1, 2].map((index) => (
              <Card key={index} style={{ flex: 1 }}>
                <Bone w="60%" />
                <Skeleton width="70%" height={26} radius={6} />
              </Card>
            ))}
          </View>
          <Card>
            <Bone w="90%" />
            <Bone w="60%" />
          </Card>
        </View>
      );
    default:
      return (
        <View style={{ gap: 8 }}>
          <Bone w="80%" />
          <Bone w="55%" />
        </View>
      );
  }
}
/**
 * Data loading: shimmer in the shape of what will appear (`shape`), so the
 * placeholder doesn't promise a different layout. `block` = old three cards.
 */
export function Loading({
  label,
  block = false,
  shape,
  count = 3,
}: {
  label: string;
  block?: boolean;
  shape?: LoadingShape;
  count?: number;
}) {
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={label}
      style={{ paddingVertical: 2 }}
    >
      <ShapeSkeleton
        shape={shape ?? (block ? "cards" : "lines")}
        count={count}
      />
    </View>
  );
}
export type SelectOption<T extends string> = {
  value: T;
  label: string;
  description?: string;
};
/**
 * One choice among many: a field with the current value that opens a
 * bottom sheet with the options (instead of a wall of chips).
 */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder,
}: {
  label: string;
  value: T | undefined;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const current = options.find((item) => item.value === value);
  return (
    <View style={{ gap: 5 }}>
      <Text size={13} tone="muted">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder ?? ""}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          ...row,
          minHeight: 52,
          paddingHorizontal: 14,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <View style={fill}>
          <Text weight="semibold" tone={current ? "text" : "muted"}>
            {current?.label ?? placeholder ?? ""}
          </Text>
          {current?.description && (
            <Text size={12} tone="muted" numberOfLines={1}>
              {current.description}
            </Text>
          )}
        </View>
        <Icon glyph={ChevronDown} tone="muted" size={18} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityLabel={label}
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }}
        />
        <SafeAreaView
          edges={["bottom"]}
          style={{
            backgroundColor: c.surface,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            maxHeight: "70%",
            width: "100%",
            maxWidth: 540,
            alignSelf: "center",
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: c.border,
              marginTop: 8,
            }}
          />
          <Text
            weight="semibold"
            style={{ paddingHorizontal: 20, paddingVertical: 14 }}
          >
            {label}
          </Text>
          <ScrollView contentContainerStyle={{ paddingBottom: 12 }}>
            {options.map((item) => {
              const selected = item.value === value;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="radio"
                  aria-checked={selected}
                  onPress={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => ({
                    ...row,
                    minHeight: 52,
                    paddingHorizontal: 20,
                    paddingVertical: 10,
                    borderTopWidth: 1,
                    borderTopColor: c.border,
                    backgroundColor: pressed ? c.raised : "transparent",
                  })}
                >
                  <View style={fill}>
                    <Text
                      weight={selected ? "semibold" : "regular"}
                      tone={selected ? "accent" : "text"}
                    >
                      {item.label}
                    </Text>
                    {item.description && (
                      <Text size={12} tone="muted">
                        {item.description}
                      </Text>
                    )}
                  </View>
                  {selected && <Icon glyph={Check} tone="accent" size={18} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
/** Small round icon action (undo, delete…) for rows and card headers. */
export function IconAction({
  label,
  icon,
  onPress,
  disabled = false,
  tone = "muted",
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
  tone?: "muted" | "accent";
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: tone === "accent" ? c.dangerSurface : c.raised,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Icon glyph={icon} size={18} tone={tone} />
    </Pressable>
  );
}
/** Compact pill action (icon + label) for secondary actions in headers. */
export function PillButton({
  label,
  icon,
  onPress,
  tone = "accent",
  accessibilityLabel,
}: {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  tone?: "accent" | "text";
  accessibilityLabel?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        ...row,
        gap: 6,
        minHeight: 36,
        paddingHorizontal: 14,
        borderRadius: 999,
        backgroundColor: tone === "accent" ? c.dangerSurface : c.raised,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {icon && <Icon glyph={icon} size={16} tone={tone} />}
      <Text size={14} weight="semibold" tone={tone}>
        {label}
      </Text>
    </Pressable>
  );
}
/** Thin horizontal progress bar. */
export function ProgressBar({
  progress,
  tone = "primary",
  height = 6,
}: {
  progress: number;
  tone?: Color;
  height?: number;
}) {
  const c = useColors();
  const animated = useAnimatedProgress(progress);
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: c.border,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          height: "100%",
          width: animated.interpolate({
            inputRange: [0, 1],
            outputRange: ["0%", "100%"],
          }),
          borderRadius: height / 2,
          backgroundColor: c[tone],
        }}
      />
    </View>
  );
}

/**
 * Floating action button in the bottom-right corner of a screen (render it
 * after the Screen, inside a flex: 1 wrapper). Icon + short label.
 */
export function Fab({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        position: "absolute",
        right: 20,
        bottom: 16,
        ...row,
        gap: 8,
        height: 52,
        paddingHorizontal: 18,
        borderRadius: 26,
        backgroundColor: c.primary,
        shadowColor: "#000",
        shadowOpacity: 0.35,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon glyph={icon} tone="onPrimary" size={20} />
      <Text weight="semibold" tone="onPrimary">
        {label}
      </Text>
    </Pressable>
  );
}

/** Round "+" in the accent color, for adding an item to a row. */
export function AddButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.primary,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon glyph={Plus} tone="onPrimary" size={22} />
    </Pressable>
  );
}

/**
 * Stacked weekly bars: each bar splits into parts (bottom first), e.g. easy
 * and interval cardio minutes. `label` describes each bar for screen readers.
 */
export function StackedBars({
  bars,
  tones,
  label,
  height = 104,
}: {
  bars: readonly (readonly number[])[];
  tones: readonly Color[];
  label: (index: number) => string;
  height?: number;
}) {
  const c = useColors();
  const max = Math.max(
    1,
    ...bars.map((parts) => parts.reduce((a, b) => a + b, 0)),
  );
  return (
    <View style={{ ...row, alignItems: "flex-end", height, gap: 6 }}>
      {bars.map((parts, i) => {
        const total = parts.reduce((a, b) => a + b, 0);
        return (
          <View
            key={`${i}-${total}`}
            accessible
            accessibilityLabel={label(i)}
            style={{
              flex: 1,
              height: Math.max(3, (total / max) * (height - 4)),
              borderTopLeftRadius: 4,
              borderTopRightRadius: 4,
              overflow: "hidden",
              backgroundColor: c.border,
              flexDirection: "column-reverse",
            }}
          >
            {total > 0 &&
              parts.map((part, index) => (
                <View
                  key={tones[index] ?? index}
                  style={{
                    height: `${(part / total) * 100}%`,
                    backgroundColor: c[tones[index] ?? "border"],
                  }}
                />
              ))}
          </View>
        );
      })}
    </View>
  );
}

/**
 * Supporting text (privacy notes, sources, disclaimers): small, muted and
 * led by an icon, so it informs without competing with the content.
 */
export function Note({
  children,
  icon = Info,
}: {
  children: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}>
      <View style={{ paddingTop: 2 }}>
        <Icon glyph={icon} tone="muted" size={13} />
      </View>
      <Text size={12} tone="muted" style={{ flex: 1, lineHeight: 17 }}>
        {children}
      </Text>
    </View>
  );
}
/** Native yes/no dialog (window.confirm on web). Resolves true on confirm. */
export function confirmDialog({
  title,
  message,
  confirm,
  cancel,
}: {
  title: string;
  message: string;
  confirm: string;
  cancel: string;
}): Promise<boolean> {
  if (Platform.OS === "web")
    return Promise.resolve(
      globalThis.confirm?.(`${title}\n\n${message}`) ?? false,
    );
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: cancel, style: "cancel", onPress: () => resolve(false) },
        { text: confirm, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

const confettiColors = [
  "primary",
  "accent",
  "success",
  "warning",
  "text",
] as const;
/**
 * Short confetti burst over the screen (workout done, record). Decorative:
 * no touches, hidden from screen readers, skipped with Reduce Motion.
 */
export function Celebration({ pieces = 28 }: { pieces?: number }) {
  const c = useColors();
  const fall = useRef(new Animated.Value(0)).current;
  const [height, setHeight] = useState(800);
  const [width, setWidth] = useState(390);
  const seeds = useRef(
    Array.from({ length: pieces }, (_, index) => ({
      x: Math.random(),
      drift: (Math.random() - 0.5) * 80,
      delay: Math.random() * 0.25,
      spin: (Math.random() > 0.5 ? 1 : -1) * (180 + Math.random() * 360),
      size: 6 + Math.random() * 6,
      color: confettiColors[index % confettiColors.length] ?? "primary",
    })),
  ).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(fall, {
      toValue: 1,
      duration: 1800,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [fall]);
  if (reduceMotion) return null;
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => {
        setHeight(event.nativeEvent.layout.height);
        setWidth(event.nativeEvent.layout.width);
      }}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        overflow: "hidden",
      }}
    >
      {seeds.map((seed, index) => {
        const start = seed.delay;
        const progress = fall.interpolate({
          inputRange: [0, start, 1],
          outputRange: [0, 0, 1],
        });
        return (
          <Animated.View
            key={index}
            style={{
              position: "absolute",
              top: -20,
              left: seed.x * width,
              width: seed.size,
              height: seed.size * 1.6,
              borderRadius: 2,
              backgroundColor: c[seed.color],
              opacity: progress.interpolate({
                inputRange: [0, 0.75, 1],
                outputRange: [1, 1, 0],
              }),
              transform: [
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, height * 0.85],
                  }),
                },
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, seed.drift],
                  }),
                },
                {
                  rotate: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", `${seed.spin}deg`],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

/**
 * Empty state: an icon in a soft red circle, a short title, one line of
 * help and, when useful, the next action.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  const c = useColors();
  return (
    <View style={{ alignItems: "center", gap: 8, paddingVertical: 20 }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: c.dangerSurface,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 4,
        }}
      >
        <Icon glyph={icon} tone="accent" size={28} />
      </View>
      <Text weight="semibold" size={16} style={{ textAlign: "center" }}>
        {title}
      </Text>
      {body ? (
        <Text
          size={13}
          tone="muted"
          style={{ textAlign: "center", maxWidth: 300 }}
        >
          {body}
        </Text>
      ) : null}
      {action && onAction ? (
        <View style={{ marginTop: 8, alignSelf: "stretch" }}>
          <Button label={action} variant="outline" onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Something failed to load: one look everywhere (icon, message and
 * "Tentar de novo"). `compact` fits inside a card.
 */
export function ErrorState({
  message,
  retry,
  onRetry,
  compact = false,
}: {
  message: string;
  retry: string;
  onRetry: () => void;
  compact?: boolean;
}) {
  const c = useColors();
  return (
    <View
      accessibilityRole="alert"
      style={{
        alignItems: compact ? "stretch" : "center",
        gap: compact ? 8 : 10,
        paddingVertical: compact ? 4 : 20,
      }}
    >
      <View
        style={{
          flexDirection: compact ? "row" : "column",
          alignItems: "center",
          gap: 10,
        }}
      >
        <View
          style={{
            width: compact ? 32 : 56,
            height: compact ? 32 : 56,
            borderRadius: compact ? 16 : 28,
            backgroundColor: c.raised,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon glyph={CloudOff} tone="warning" size={compact ? 16 : 24} />
        </View>
        <Text
          size={compact ? 13 : 15}
          style={compact ? { flex: 1 } : { textAlign: "center", maxWidth: 300 }}
        >
          {message}
        </Text>
      </View>
      <Button label={retry} variant="outline" onPress={onRetry} />
    </View>
  );
}
