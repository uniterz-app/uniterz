import { useSyncExternalStore } from "react";
import { Canvas, Fill, ImageShader, useImage } from "@shopify/react-native-skia";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import {
  APP_MESH_BG_FALLBACK,
  APP_MESH_BG_TILE_HEIGHT_PX,
  APP_MESH_BG_TILE_WIDTH_PX,
} from "../../../../../lib/app/appMeshBackground";
import { NBA_CUP_MESH_BG_FALLBACK } from "../../../../../lib/nba/cupMeshBackground";
import {
  PRO_LEAGUE_MESH_BG_FALLBACK,
  PRO_LEAGUE_MESH_BG_TILE_HEIGHT_PX,
  PRO_LEAGUE_MESH_BG_TILE_WIDTH_PX,
} from "../../../../../lib/rankings/proLeagueMeshBackground";
import {
  getAppPageAtmosphere,
  subscribeAppPageAtmosphere,
  type AppPageAtmosphere,
} from "../../../../../lib/ui/appPageAtmosphere";
import { isLightAppTheme } from "../../theme/themeColorRuntime";

type Props = {
  /** 互換のため残す */
  lite?: boolean;
};

const RING = (
  isLightAppTheme()
    ? require("../../../assets/bg/app-mesh-light.png")
    : require("../../../assets/bg/app-mesh.png")
) as number;
const PRO_MESH = (
  isLightAppTheme()
    ? require("../../../assets/bg/pro-league-mesh-light.png")
    : require("../../../assets/bg/pro-league-mesh.png")
) as number;

/** 白地ではドット格子が文字の邪魔になるので薄く敷く */
const LIGHT_MESH_OPACITY = isLightAppTheme() ? 0.35 : 1;

function meshSource(atmosphere: AppPageAtmosphere): number {
  if (atmosphere === "pro-league") return PRO_MESH;
  // nba-cup も通常メッシュ（粒子帯は HUD とミスマッチ）
  return RING;
}

function meshFallback(atmosphere: AppPageAtmosphere): string {
  if (atmosphere === "pro-league") return PRO_LEAGUE_MESH_BG_FALLBACK;
  if (atmosphere === "nba-cup") return NBA_CUP_MESH_BG_FALLBACK;
  return APP_MESH_BG_FALLBACK;
}

/**
 * Web `MobileStaticPageBackground` 相当。
 * PRO LEAGUE 中は穴あきメタル。
 * NBA Cup は同じメッシュの上に NBA 青→白→赤の縦グラデ。
 */
export default function GamesPageBackgroundNative(_props: Props) {
  const { width, height } = useWindowDimensions();
  const atmosphere = useSyncExternalStore(
    subscribeAppPageAtmosphere,
    getAppPageAtmosphere,
    () => "default" as const
  );
  const pro = atmosphere === "pro-league";
  const cup = atmosphere === "nba-cup";
  const source = meshSource(atmosphere);
  const image = useImage(source);
  const fallback = meshFallback(atmosphere);

  if (width <= 0 || height <= 0) {
    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          { backgroundColor: fallback },
        ]}
      />
    );
  }

  return (
    <View
      pointerEvents="none"
      style={[styles.root, { backgroundColor: fallback }]}
      collapsable={false}
    >
      {image ? (
        <Canvas
          style={{ width, height, opacity: LIGHT_MESH_OPACITY }}
          pointerEvents="none"
        >
          <Fill>
            <ImageShader
              image={image}
              tx="repeat"
              ty="repeat"
              fit="fill"
              x={0}
              y={0}
              width={
                pro
                  ? PRO_LEAGUE_MESH_BG_TILE_WIDTH_PX
                  : APP_MESH_BG_TILE_WIDTH_PX
              }
              height={
                pro
                  ? PRO_LEAGUE_MESH_BG_TILE_HEIGHT_PX
                  : APP_MESH_BG_TILE_HEIGHT_PX
              }
            />
          </Fill>
        </Canvas>
      ) : null}
      {cup ? (
        <LinearGradient
          colors={[
            "rgba(23,64,139,0.52)",
            "rgba(23,64,139,0.18)",
            "rgba(255,255,255,0.08)",
            "rgba(200,16,46,0.18)",
            "rgba(200,16,46,0.5)",
          ]}
          locations={[0, 0.28, 0.5, 0.72, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        />
      ) : null}
      {pro ? (
        <LinearGradient
          colors={[
            "rgba(0,0,0,0.28)",
            "transparent",
            "transparent",
            "rgba(0,0,0,0.38)",
          ]}
          locations={[0, 0.16, 0.78, 1]}
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
});
