/**
 * クイズ背面 — 上から見たバスケコート（SVG で左右対称）。
 */
import { memo, useState } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

const FLOOR = "#080c10";
/** UI のシアン枠と被らないよう、コート線はくすんだ白 */
const LINE = "rgba(220, 228, 235, 0.2)";
const LINE_SOFT = "rgba(220, 228, 235, 0.12)";

/** NBA コート比 94×50 ft → 縦持ちで長辺を縦に。中心軸は常に cx */
function CourtSvg({ w, h }: { w: number; h: number }) {
  const padX = w * 0.07;
  const padY = h * 0.06;
  const cw = w - padX * 2;
  const ch = h - padY * 2;
  const ox = padX;
  const oy = padY;
  const cx = ox + cw / 2;
  const cy = oy + ch / 2;

  const keyW = cw * (16 / 50);
  const keyH = ch * (19 / 94);
  const paintLeft = cx - keyW / 2;
  const ftR = (cw * (6 / 50)) / 2;
  const centerR = (cw * (12 / 50)) / 2;
  const threeR = Math.min(cw * 0.48, ch * 0.28);
  const rimYTop = oy + ch * (4 / 94);
  const rimYBot = oy + ch - ch * (4 / 94);
  const stroke = Math.max(1.2, Math.min(cw, ch) * 0.004);

  const threeTop = `M ${cx - threeR} ${rimYTop} A ${threeR} ${threeR} 0 0 0 ${cx + threeR} ${rimYTop}`;
  const threeBot = `M ${cx - threeR} ${rimYBot} A ${threeR} ${threeR} 0 0 1 ${cx + threeR} ${rimYBot}`;

  return (
    <Svg width={w} height={h}>
      <Rect x={0} y={0} width={w} height={h} fill={FLOOR} />
      <Rect
        x={ox}
        y={oy}
        width={cw}
        height={ch}
        fill="none"
        stroke={LINE}
        strokeWidth={stroke}
      />
      <Line
        x1={ox}
        y1={cy}
        x2={ox + cw}
        y2={cy}
        stroke={LINE}
        strokeWidth={stroke}
      />
      <Circle
        cx={cx}
        cy={cy}
        r={centerR}
        fill="none"
        stroke={LINE}
        strokeWidth={stroke}
      />
      <Rect
        x={paintLeft}
        y={oy}
        width={keyW}
        height={keyH}
        fill="none"
        stroke={LINE}
        strokeWidth={stroke}
      />
      <Rect
        x={paintLeft}
        y={oy + ch - keyH}
        width={keyW}
        height={keyH}
        fill="none"
        stroke={LINE}
        strokeWidth={stroke}
      />
      <Path
        d={`M ${cx - ftR} ${oy + keyH} A ${ftR} ${ftR} 0 0 0 ${cx + ftR} ${oy + keyH}`}
        fill="none"
        stroke={LINE_SOFT}
        strokeWidth={stroke}
      />
      <Path
        d={`M ${cx - ftR} ${oy + ch - keyH} A ${ftR} ${ftR} 0 0 1 ${cx + ftR} ${oy + ch - keyH}`}
        fill="none"
        stroke={LINE_SOFT}
        strokeWidth={stroke}
      />
      <Path d={threeTop} fill="none" stroke={LINE_SOFT} strokeWidth={stroke} />
      <Path d={threeBot} fill="none" stroke={LINE_SOFT} strokeWidth={stroke} />
      <Line
        x1={cx - keyW * 0.12}
        y1={rimYTop}
        x2={cx + keyW * 0.12}
        y2={rimYTop}
        stroke={LINE}
        strokeWidth={stroke * 1.4}
      />
      <Line
        x1={cx - keyW * 0.12}
        y1={rimYBot}
        x2={cx + keyW * 0.12}
        y2={rimYBot}
        stroke={LINE}
        strokeWidth={stroke * 1.4}
      />
    </Svg>
  );
}

function NbaQuizCourtBgNative() {
  const [size, setSize] = useState({ w: 0, h: 0 });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) {
      setSize({ w: width, h: height });
    }
  };

  return (
    <View style={styles.root} pointerEvents="none" onLayout={onLayout}>
      {size.w > 0 && size.h > 0 ? (
        <CourtSvg w={size.w} h={size.h} />
      ) : null}
      <View style={styles.scrim} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: FLOOR,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 8, 12, 0.22)",
  },
});

export default memo(NbaQuizCourtBgNative);
