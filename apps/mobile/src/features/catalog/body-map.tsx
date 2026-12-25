import { mapView, muscleMap, type Region } from "@rigor/domain/muscle-map";
import Svg, { Ellipse, G, Path, Rect } from "react-native-svg";
import { useColors } from "../../ui";

type Fill = (region: Region | null) => string;
/** One half of the body (viewer's left); mirrored for the other half. */
function FrontHalf({ fill }: { fill: Fill }) {
  return (
    <>
      <Ellipse cx={30} cy={38} rx={8} ry={8} fill={fill("shoulders")} />
      <Path
        d="M49 34 L49 52 C43 55 36 53 34 47 C34 40 38 35 49 34 Z"
        fill={fill("chest")}
      />
      <Ellipse cx={24.5} cy={56} rx={5} ry={10} fill={fill("biceps")} />
      <Ellipse cx={21.5} cy={78} rx={4.5} ry={11} fill={fill("forearms")} />
      <Ellipse cx={20.5} cy={94} rx={3.2} ry={4.5} fill={fill(null)} />
      <Path d="M36 56 L39.5 56 L39.5 84 L37 80 Z" fill={fill(null)} />
      <Path
        d="M38 96 C33 108 34 124 38 134 L48 134 C49 121 49 106 49 97 Z"
        fill={fill("quads")}
      />
      <Ellipse cx={43} cy={138} rx={4.5} ry={3.5} fill={fill(null)} />
      <Path
        d="M38.5 143 C36.5 156 38 170 40 180 L46 180 C47 166 47.5 154 47 143 Z"
        fill={fill("calves")}
      />
      <Ellipse cx={43} cy={186} rx={5} ry={3} fill={fill(null)} />
    </>
  );
}
function BackHalf({ fill }: { fill: Fill }) {
  return (
    <>
      <Ellipse cx={30} cy={38} rx={8} ry={8} fill={fill("shoulders")} />
      <Path
        d="M36.5 42 C34.5 52 37 63 44 70 L49 70 L49 47 Z"
        fill={fill("lats")}
      />
      <Ellipse cx={24.5} cy={56} rx={5} ry={10} fill={fill("triceps")} />
      <Ellipse cx={21.5} cy={78} rx={4.5} ry={11} fill={fill("forearms")} />
      <Ellipse cx={20.5} cy={94} rx={3.2} ry={4.5} fill={fill(null)} />
      <Path
        d="M49.5 87 L49.5 105 C43 107 37 103 37 95 C37 89 43 87 49.5 87 Z"
        fill={fill("glutes")}
      />
      <Path
        d="M38 108 C35.5 119 37 128 39 135 L48 135 C48.5 125 49 116 49 108 Z"
        fill={fill("hamstrings")}
      />
      <Path
        d="M38 141 C35.5 150 37 165 40.5 180 L46 180 C48 166 48.5 152 47 141 Z"
        fill={fill("calves")}
      />
      <Ellipse cx={43} cy={186} rx={5} ry={3} fill={fill(null)} />
    </>
  );
}
/**
 * Front or back body silhouette with the exercise's main muscles in the
 * accent color and the helper muscles in a softer tone.
 */
export function BodyMap({
  exercise,
  view = mapView(exercise),
  width = 96,
}: {
  exercise: { muscle: string; pattern: string };
  view?: "front" | "back";
  width?: number;
}) {
  const c = useColors();
  const { primary, secondary } = muscleMap(exercise);
  const fill: Fill = (region) =>
    region && primary.includes(region)
      ? c.primary
      : region && secondary.includes(region)
        ? "#8A3337"
        : c.border;
  const Half = view === "front" ? FrontHalf : BackHalf;
  return (
    <Svg
      width={width}
      height={(width * 192) / 100}
      viewBox="0 0 100 192"
      accessible={false}
    >
      <Ellipse cx={50} cy={14} rx={9} ry={11} fill={fill(null)} />
      <Rect x={45} y={23} width={10} height={8} rx={3} fill={fill(null)} />
      {view === "front" ? (
        <>
          <Rect
            x={41}
            y={55}
            width={18}
            height={30}
            rx={5}
            fill={fill("abs")}
          />
          <Path d="M38 86 L62 86 L60 95 L40 95 Z" fill={fill(null)} />
        </>
      ) : (
        <>
          <Path d="M42 26 L58 26 L64 35 L50 47 L36 35 Z" fill={fill("traps")} />
          <Rect
            x={43}
            y={71}
            width={14}
            height={14}
            rx={4}
            fill={fill("lowerBack")}
          />
        </>
      )}
      <Half fill={fill} />
      <G transform="translate(100 0) scale(-1 1)">
        <Half fill={fill} />
      </G>
    </Svg>
  );
}
