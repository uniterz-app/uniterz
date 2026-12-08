/**
 * トレードマシンの奥行き。
 * 共通メッシュは潰して暗板にし、中央に静的な 3D 脳（アニメなし）。
 * カード側でぼかす前提なので、全面の暗幕は弱め。
 */
import { Image, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const BRAIN = require("../../../../../assets/tradeMachine/brain-3d.jpg");

export default function TradeMachineBackdropNative() {
  const { width, height } = useWindowDimensions();
  const brainSize = Math.min(width * 1.05, height * 0.62, 520);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.stage} />
      <View style={styles.brainWrap}>
        <Image
          source={BRAIN}
          style={{
            width: brainSize,
            height: brainSize,
            opacity: 0.34,
          }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      </View>
      {/* 上からのシアン光（ごく弱く） */}
      <LinearGradient
        colors={[
          "rgba(0,245,255,0.05)",
          "rgba(0,245,255,0.012)",
          "transparent",
        ]}
        locations={[0, 0.22, 0.48]}
        style={StyleSheet.absoluteFill}
      />
      {/* 上下だけ落としてカードのぼかしに任せる */}
      <LinearGradient
        colors={[
          "rgba(0,0,0,0.4)",
          "transparent",
          "transparent",
          "rgba(0,0,0,0.55)",
        ]}
        locations={[0, 0.18, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["rgba(0,0,0,0.28)", "transparent", "rgba(0,0,0,0.28)"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(8, 9, 12, 0.96)",
  },
  brainWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: "8%",
  },
});
