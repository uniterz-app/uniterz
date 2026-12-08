/**
 * トレードマシンのチーム色。
 * 横レール = primary、中身 = secondary の2色。ベタ一面の単色塗りはしない。
 */
import { Platform, type ViewStyle } from "react-native";
import {
  contrastingInkOnHex,
  getTeamJerseyPrimaryColor,
  getTeamJerseySecondaryColor,
  getTeamRosterMarkColor,
  teamColorRgba,
} from "../../../../../../../lib/team-colors";

export function tradeMachineJersey(teamId: string): string {
  return getTeamJerseyPrimaryColor("nba", teamId);
}

/** 略称・数字用。黒地で沈むチームは secondary / 可読色へ。 */
export function tradeMachineMark(teamId: string): string {
  return getTeamRosterMarkColor("nba", teamId);
}

export function tradeMachineSecondary(teamId: string): string {
  return getTeamJerseySecondaryColor("nba", teamId);
}

export function tradeMachineInk(hex: string): string {
  return contrastingInkOnHex(hex);
}

function channelLum(hex: string): number | null {
  const raw = hex.replace("#", "").trim();
  if (raw.length !== 6) return null;
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  if (![r, g, b].every((n) => Number.isFinite(n))) return null;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** 暗いジャージを黒地の数字用に少しだけ持ち上げる（色相は崩しすぎない）。 */
export function tradeMachineReadOnDark(hex: string): string {
  const lum = channelLum(hex);
  if (lum == null || lum >= 0.38) return hex;
  const raw = hex.replace("#", "");
  const mix = 0.32;
  const lift = (c: number) => Math.round(c + (255 - c) * mix);
  const h = (n: number) => n.toString(16).padStart(2, "0");
  return `#${h(lift(Number.parseInt(raw.slice(0, 2), 16)))}${h(lift(Number.parseInt(raw.slice(2, 4), 16)))}${h(lift(Number.parseInt(raw.slice(4, 6), 16)))}`;
}

/** 横の太い線 = ジャージ primary（ほぼ黒なら mark）。 */
export function tradeMachineRail(teamId: string): string {
  const jersey = tradeMachineJersey(teamId);
  const lum = channelLum(jersey);
  if (lum != null && lum < 0.06) return tradeMachineMark(teamId);
  return jersey;
}

/**
 * 中身の塗り = secondary。
 * 白・銀は薄く、濃い色はしっかり見せる。
 */
export function tradeMachineFillRgba(
  teamId: string,
  opts?: { muted?: boolean }
): string {
  const secondary = tradeMachineSecondary(teamId);
  const lum = channelLum(secondary) ?? 0.2;
  const muted = opts?.muted === true;
  if (lum >= 0.72) return teamColorRgba(secondary, muted ? 0.1 : 0.16);
  if (lum >= 0.45) return teamColorRgba(secondary, muted ? 0.22 : 0.38);
  return teamColorRgba(secondary, muted ? 0.4 : 0.72);
}

/**
 * 一枚板・選択タブと同系のアクセント（ほぼ黒は mark）。
 * secondary 白だと全チームが同じ灰色板になるので使わない。
 */
export function tradeMachinePlateAccent(teamId: string): string {
  return tradeMachineReadOnDark(tradeMachineRail(teamId));
}

/** 選択チーム色の板塗り。チーム切替で色がはっきり分かれる濃度。 */
export function tradeMachinePlateFillRgba(teamId: string): string {
  const accent = tradeMachinePlateAccent(teamId);
  const lum = channelLum(accent) ?? 0.2;
  if (lum >= 0.72) return teamColorRgba(accent, 0.22);
  if (lum >= 0.45) return teamColorRgba(accent, 0.36);
  return teamColorRgba(accent, 0.48);
}

/**
 * 枠まわりの軽い色つきシャドウ（Cup 試合カードと同系統）。
 * textShadow は RN で四角い箱影になるので使わない。
 * 白・銀に近い色は箱影が目立つのでグロー自体を付けない。
 */
export function tradeMachineGlowStyle(
  hex: string,
  strength: "soft" | "mid" = "soft"
): ViewStyle {
  const lum = channelLum(hex);
  if (lum != null && lum >= 0.72) return {};
  const soft = strength === "soft";
  return (
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: hex,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: soft ? 0.22 : 0.34,
        shadowRadius: soft ? 6 : 10,
      },
      android: {
        elevation: soft ? 2 : 4,
      },
      default: {
        shadowColor: hex,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: soft ? 0.2 : 0.3,
        shadowRadius: soft ? 6 : 10,
      },
    }) ?? {}
  );
}
