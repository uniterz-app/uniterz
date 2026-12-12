import type { ReactNode } from "react";
import type { StyleProp, TextStyle } from "react-native";
import { Text } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

/** 説明の中身。親の Text に載せる */
export function playerFormLegendBody(ja: boolean, iconSize = 12): ReactNode {
  return (
    <>
      <PlayerFormIconNative form="hot" size={iconSize} />
      {ja ? " は最近好調、" : " recently hot, "}
      <PlayerFormIconNative form="cold" size={iconSize} />
      {ja ? " は最近不調の選手です。" : " recently cold."}
    </>
  );
}

/** 説明文。炎・氷は名前横と同じアイコン */
export function PlayerFormLegendNative({
  ja,
  style,
  iconSize = 12,
  numberOfLines,
}: {
  ja: boolean;
  style?: StyleProp<TextStyle>;
  iconSize?: number;
  numberOfLines?: number;
}): ReactNode {
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {playerFormLegendBody(ja, iconSize)}
    </Text>
  );
}

export function PlayerFormIconNative({
  form,
  size = 13,
}: {
  form: "hot" | "cold" | null | undefined;
  size?: number;
}) {
  if (form !== "hot" && form !== "cold") return null;
  return (
    <MaterialCommunityIcons
      name={form === "hot" ? "fire" : "snowflake"}
      size={size}
      color={form === "hot" ? "#FF7A2F" : "#9AE6FF"}
    />
  );
}
