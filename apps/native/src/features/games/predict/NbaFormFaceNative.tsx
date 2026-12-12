/** 得点の調子。まっすぐな斜め矢印。好調は右上、不調は右下。 */
import Svg, { Path } from "react-native-svg";

export default function NbaFormFaceNative({
  tone,
  size = 22,
}: {
  tone: "hot" | "cold";
  size?: number;
}) {
  const hot = tone === "hot";
  const color = hot ? "#00F5FF" : "#9AA8B5";
  const shaft = hot ? "M10 38 L40.4 15.2" : "M10 10 L40.4 32.8";
  const head = hot
    ? "M50 8 L44.6 20.8 L36.2 9.6 Z"
    : "M50 40 L44.6 27.2 L36.2 38.4 Z";
  return (
    <Svg width={size} height={size} viewBox="0 0 58 48">
      <Path
        d={shaft}
        stroke={color}
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
      />
      <Path d={head} fill={color} />
    </Svg>
  );
}
